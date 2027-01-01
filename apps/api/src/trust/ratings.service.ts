import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AuditLogService } from '../audit/audit-log.service';
import { AuthService } from '../auth/auth.service';
import { DatabaseService } from '../database/database.service';
import { JobsService } from '../jobs/jobs.service';
import { VerificationService } from '../verification/verification.service';

export interface RatingRecord {
  id: string;
  jobId: string;
  raterUserId: string;
  targetType: 'stepper' | 'vendor' | 'recipient';
  targetId: string;
  stars: number;
  tags: string[];
  comment: string | null;
  testimonialConsent: boolean;
  testimonialStatus:
    | 'not_consented'
    | 'pending_moderation'
    | 'approved'
    | 'rejected'
    | 'withdrawn';
  testimonialConsentedAtUtc: string | null;
  testimonialWithdrawnAtUtc: string | null;
  createdAtUtc: string;
}

@Injectable()
export class RatingsService implements OnModuleInit {
  private readonly ratingsById = new Map<string, RatingRecord>();
  private readonly uniqueKeyIndex = new Set<string>(); // jobId:raterUserId:targetType

  constructor(
    private readonly jobsService: JobsService,
    private readonly authService: AuthService,
    private readonly verificationService: VerificationService,
    private readonly auditLogService: AuditLogService,
    @Optional() private readonly databaseService?: DatabaseService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.databaseService?.isConfigured()) return;
    for (const { payload } of await this.databaseService.loadStateNamespace<RatingRecord>('ratings')) {
      this.ratingsById.set(payload.id, payload);
      this.uniqueKeyIndex.add(`${payload.jobId}:${payload.raterUserId}:${payload.targetType}`);
    }
  }

  private persistRating(record: RatingRecord): void {
    if (!this.databaseService?.isConfigured()) return;
    void this.databaseService.upsertState('ratings', record.id, record).catch(() => {});
  }

  submitRating(
    jobId: string,
    raterUserId: string,
    input: {
      targetType: 'stepper' | 'vendor' | 'recipient';
      stars: number;
      tags?: string[];
      comment?: string;
      /** Separate explicit opt-in; defaults to false. A rating is NEVER consent. */
      testimonialConsent?: boolean;
    },
  ): RatingRecord {
    const job = this.jobsService.getJobEntityById(jobId);
    if (!job) throw new NotFoundException('Job not found.');
    if (job.status !== 'DELIVERED' && job.status !== 'COMPLETED') {
      throw new BadRequestException('Ratings are only allowed for DELIVERED or COMPLETED jobs.');
    }
    if (!Number.isInteger(input.stars) || input.stars < 1 || input.stars > 5) {
      throw new BadRequestException('Stars must be an integer between 1 and 5.');
    }
    if (input.comment && input.comment.trim().length > 280) {
      throw new BadRequestException('Review comment must be 280 characters or fewer (FR-35).');
    }

    const dedupeKey = `${jobId}:${raterUserId}:${input.targetType}`;
    if (this.uniqueKeyIndex.has(dedupeKey)) {
      throw new ConflictException(
        'Rating already submitted for this job and party. Ratings cannot be duplicated or edited silently.',
      );
    }

    const targetId =
      input.targetType === 'stepper'
        ? (job.assignedStepperId ?? '')
        : input.targetType === 'vendor'
          ? job.vendorId
          : job.id;
    if (!targetId) {
      throw new BadRequestException('Target party not found on job.');
    }

    const consent = Boolean(input.testimonialConsent);
    const now = new Date().toISOString();
    const record: RatingRecord = {
      id: randomUUID(),
      jobId,
      raterUserId,
      targetType: input.targetType,
      targetId,
      stars: input.stars,
      tags: input.tags ?? [],
      comment: input.comment?.trim() || null,
      testimonialConsent: consent,
      testimonialStatus: consent ? 'pending_moderation' : 'not_consented',
      testimonialConsentedAtUtc: consent ? now : null,
      testimonialWithdrawnAtUtc: null,
      createdAtUtc: now,
    };

    this.uniqueKeyIndex.add(dedupeKey);
    this.ratingsById.set(record.id, record);
    this.persistRating(record);
    return record;
  }

  moderateTestimonial(
    ratingId: string,
    adminId: string,
    adminRole: string,
    decision: 'approved' | 'rejected',
    reason: string,
  ): RatingRecord {
    const rating = this.ratingsById.get(ratingId);
    if (!rating) throw new NotFoundException('Rating not found.');
    if (decision === 'approved' && !rating.testimonialConsent) {
      throw new ForbiddenException(
        'Cannot publish a testimonial without explicit recorded user consent (FR-35).',
      );
    }
    if (rating.testimonialStatus === 'withdrawn') {
      throw new ForbiddenException('User withdrew testimonial consent; cannot publish.');
    }

    const prev = rating.testimonialStatus;
    rating.testimonialStatus = decision;
    this.persistRating(rating);

    this.auditLogService.record({
      actorId: adminId,
      actorRole: adminRole,
      action: `testimonial.${decision}`,
      targetType: 'rating',
      targetId: rating.id,
      reason,
      beforeJson: { testimonialStatus: prev },
      afterJson: { testimonialStatus: decision },
    });

    return rating;
  }

  withdrawTestimonialConsent(ratingId: string, raterUserId: string): RatingRecord {
    const rating = this.ratingsById.get(ratingId);
    if (!rating) throw new NotFoundException('Rating not found.');
    if (rating.raterUserId !== raterUserId) {
      throw new ForbiddenException('Only the original author can withdraw testimonial consent.');
    }
    rating.testimonialConsent = false;
    rating.testimonialStatus = 'withdrawn';
    rating.testimonialWithdrawnAtUtc = new Date().toISOString();
    this.persistRating(rating);
    return rating;
  }

  /**
   * Privacy-safe public Stepper profile (FR-36).
   * Never exposes full phone number, room number, student ID, or earnings.
   */
  getPublicStepperProfile(stepperUserId: string) {
    const user = this.authService.findUserById(stepperUserId);
    const vCase = this.verificationService.getStepperCaseByUserId(stepperUserId);
    if (!user || !vCase) throw new NotFoundException('Stepper profile not found.');

    const stepperRatings = Array.from(this.ratingsById.values()).filter(
      (r) => r.targetType === 'stepper' && r.targetId === stepperUserId,
    );
    const avgRating =
      stepperRatings.length > 0
        ? Number(
            (
              stepperRatings.reduce((sum, r) => sum + r.stars, 0) / stepperRatings.length
            ).toFixed(2),
          )
        : null;

    const consentedTestimonials = stepperRatings
      .filter((r) => r.testimonialConsent && r.testimonialStatus === 'approved' && r.comment)
      .slice(0, 5)
      .map((r) => ({
        id: r.id,
        stars: r.stars,
        quote: r.comment,
        createdAtUtc: r.createdAtUtc,
      }));

    const firstName = user.fullName.split(' ')[0];

    return {
      firstName,
      campusId: vCase.campusId,
      residenceCluster: vCase.hallOrHostel,
      trustTier: vCase.trustTier,
      badges: vCase.status === 'approved' ? ['Verified Student'] : [],
      completedDeliveriesCount: stepperRatings.length,
      averageRating: avgRating,
      onTimeRatePercent: 100,
      testimonials: consentedTestimonials,
    };
  }
}
