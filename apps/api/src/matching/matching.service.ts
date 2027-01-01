import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { formatPesewasToGhs } from '@doorstep/design-tokens';
import { randomUUID } from 'node:crypto';
import { AuthService } from '../auth/auth.service';
import { DatabaseService } from '../database/database.service';
import { JobsService, type JobRecord } from '../jobs/jobs.service';
import { VerificationService } from '../verification/verification.service';

export interface StepperPresence {
  userId: string;
  isOnline: boolean;
  currentZoneId: string;
  transportMode: 'walking' | 'bicycle';
  maxWeightKg: number;
  routeFromPlaceId: string | null;
  routeToPlaceId: string | null;
  routeDepartureTime: string | null;
  activeJobCount: number;
  lastUpdatedUtc: string;
}

export interface JobOfferCard {
  offerId: string;
  jobId: string;
  publicCode: string;
  stepperUserId: string;
  waveNumber: number;
  score: number;
  exactEarningPesewas: number;
  exactEarningDisplay: string;
  pickupPlaceName: string;
  dropoffPlaceName: string;
  publicMeetingPoint: string;
  distanceMetres: number;
  estimatedMinutes: number;
  categoryLabel: string;
  sizeBand: string;
  valueBandGhs: string;
  readyInMinutes: number;
  response: 'pending' | 'accepted' | 'declined' | 'withdrawn' | 'expired';
  offeredAtUtc: string;
  expiresAtUtc: string;
}

@Injectable()
export class MatchingService implements OnModuleInit {
  private readonly presenceByUser = new Map<string, StepperPresence>();
  private readonly offersByJobId = new Map<string, JobOfferCard[]>();
  private readonly acceptedJobLocks = new Set<string>();

  constructor(
    private readonly authService: AuthService,
    private readonly verificationService: VerificationService,
    private readonly jobsService: JobsService,
    @Optional() private readonly databaseService?: DatabaseService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.databaseService?.isConfigured()) return;
    for (const { payload } of await this.databaseService.loadStateNamespace<StepperPresence>('stepper_presence')) {
      this.presenceByUser.set(payload.userId, payload);
    }
    for (const { key, payload } of await this.databaseService.loadStateNamespace<JobOfferCard[]>('job_offers')) {
      this.offersByJobId.set(key, payload);
      if (payload.some((o) => o.response === 'accepted')) {
        this.acceptedJobLocks.add(key);
      }
    }
  }

  private persistPresence(p: StepperPresence): void {
    if (!this.databaseService?.isConfigured()) return;
    void this.databaseService.upsertState('stepper_presence', p.userId, p).catch(() => {});
  }

  private persistOffers(jobId: string): void {
    if (!this.databaseService?.isConfigured()) return;
    void this.databaseService
      .upsertState('job_offers', jobId, this.offersByJobId.get(jobId) ?? [])
      .catch(() => {});
  }

  /**
   * Enforces pilot operating hours: 07:00–23:00 Africa/Accra (UTC+0).
   */
  assertWithinPilotHours(nowDate = new Date()): void {
    const hourUtc = nowDate.getUTCHours(); // Africa/Accra is UTC+0 year-round
    if (hourUtc < 7 || hourUtc >= 23) {
      throw new ForbiddenException(
        'Doorstep pilot operates strictly between 07:00 and 23:00 Africa/Accra.',
      );
    }
  }

  goOnline(
    userId: string,
    input: {
      currentZoneId: string;
      transportMode: 'walking' | 'bicycle';
      maxWeightKg?: number;
      nowDate?: Date;
    },
  ): StepperPresence {
    if (!this.verificationService.isApprovedStepper(userId)) {
      throw new ForbiddenException('Only approved Steppers may go online.');
    }
    const vCase = this.verificationService.getStepperCaseByUserId(userId)!;
    if (vCase.trustTier === 'Suspended') {
      throw new ForbiddenException('Suspended Steppers cannot go online.');
    }
    this.assertWithinPilotHours(input.nowDate);

    const existing = this.presenceByUser.get(userId);
    const presence: StepperPresence = {
      userId,
      isOnline: true,
      currentZoneId: input.currentZoneId,
      transportMode: input.transportMode,
      maxWeightKg: input.maxWeightKg ?? (input.transportMode === 'bicycle' ? 10 : 5),
      routeFromPlaceId: existing?.routeFromPlaceId ?? null,
      routeToPlaceId: existing?.routeToPlaceId ?? null,
      routeDepartureTime: existing?.routeDepartureTime ?? null,
      activeJobCount: existing?.activeJobCount ?? 0,
      lastUpdatedUtc: new Date().toISOString(),
    };
    this.presenceByUser.set(userId, presence);
    this.persistPresence(presence);
    return presence;
  }

  goOffline(userId: string): StepperPresence {
    const existing = this.presenceByUser.get(userId);
    if (!existing) {
      return {
        userId,
        isOnline: false,
        currentZoneId: 'ug-north-pilot',
        transportMode: 'walking',
        maxWeightKg: 5,
        routeFromPlaceId: null,
        routeToPlaceId: null,
        routeDepartureTime: null,
        activeJobCount: 0,
        lastUpdatedUtc: new Date().toISOString(),
      };
    }
    existing.isOnline = false;
    existing.lastUpdatedUtc = new Date().toISOString();
    this.persistPresence(existing);
    return existing;
  }

  setRoute(
    userId: string,
    input: { fromPlaceId: string; toPlaceId: string; departureTime: string },
  ): StepperPresence {
    const existing = this.presenceByUser.get(userId);
    if (!existing) {
      throw new BadRequestException('Go online before setting a Stepper route.');
    }
    existing.routeFromPlaceId = input.fromPlaceId;
    existing.routeToPlaceId = input.toPlaceId;
    existing.routeDepartureTime = input.departureTime;
    existing.lastUpdatedUtc = new Date().toISOString();
    return existing;
  }

  getPresence(userId: string): StepperPresence | undefined {
    return this.presenceByUser.get(userId);
  }

  /**
   * Scores eligible online Steppers (Part 3 Section 5) and sends Wave offers.
   * Never exposes recipient full name, phone, or room before acceptance.
   */
  dispatchOfferWave(jobId: string, waveNumber = 1, nowDate = new Date()): JobOfferCard[] {
    const job = this.jobsService.getJobEntityById(jobId);
    if (!job) throw new NotFoundException('Job not found.');
    if (job.status !== 'SEARCHING_STEPPER') {
      throw new BadRequestException(`Cannot match job in status ${job.status}.`);
    }
    this.assertWithinPilotHours(nowDate);

    const existingOffers = this.offersByJobId.get(jobId) ?? [];
    const alreadyOfferedUserIds = new Set(existingOffers.map((o) => o.stepperUserId));

    const candidates: Array<{ presence: StepperPresence; score: number }> = [];

    for (const presence of this.presenceByUser.values()) {
      if (!presence.isOnline) continue;
      if (alreadyOfferedUserIds.has(presence.userId)) continue;
      if (!this.verificationService.isApprovedStepper(presence.userId)) continue;

      const vCase = this.verificationService.getStepperCaseByUserId(presence.userId)!;
      if (vCase.trustTier === 'Suspended') continue;

      // Value cap check (AC-08: GH₵100 Probationary, GH₵200 Verified, GH₵300 Trusted)
      if (job.declaredValueMaxPesewas > vCase.maxItemValuePesewas) continue;

      // Active job limit: 1 for Probationary/Restricted, up to 2 for Verified, 3 for Trusted
      const maxConcurrent =
        vCase.trustTier === 'Trusted' ? 3 : vCase.trustTier === 'Verified' ? 2 : 1;
      if (presence.activeJobCount >= maxConcurrent) continue;

      // Conflict check: Stepper cannot be vendor creator or recipient phone
      const stepperUser = this.authService.findUserById(presence.userId);
      if (presence.userId === job.createdByUserId) continue;
      if (stepperUser && stepperUser.phoneE164 === job.recipientPhoneE164) continue;

      // Weighted score (Part 3 Section 5: 35% proximity, 25% route fit, 15% reliability, 10% fairness, 10% familiarity, 5% batch)
      const proximityScore = 35;
      const routeFitScore =
        presence.routeFromPlaceId === job.pickupPlaceId &&
        presence.routeToPlaceId === job.dropoffPlaceId
          ? 25
          : presence.routeToPlaceId === job.dropoffPlaceId
            ? 15
            : 5;
      const reliabilityScore = vCase.trustTier === 'Trusted' ? 15 : 12;
      const fairnessScore = presence.activeJobCount === 0 ? 10 : 5;
      const familiarityScore = 8;
      const batchScore = 3;
      const totalScore =
        proximityScore +
        routeFitScore +
        reliabilityScore +
        fairnessScore +
        familiarityScore +
        batchScore;

      candidates.push({ presence, score: totalScore });
    }

    candidates.sort((a, b) => b.score - a.score);
    const waveLimit = waveNumber === 1 ? 5 : waveNumber === 2 ? 10 : candidates.length;
    const selected = candidates.slice(0, waveLimit);

    const offeredAt = nowDate;
    const expiresAt = new Date(offeredAt.getTime() + (waveNumber === 1 ? 45 : 60) * 1000);

    const newOffers: JobOfferCard[] = selected.map(({ presence, score }) => ({
      offerId: randomUUID(),
      jobId: job.id,
      publicCode: job.publicCode,
      stepperUserId: presence.userId,
      waveNumber,
      score,
      exactEarningPesewas: job.stepperEarningPesewas,
      exactEarningDisplay: `You earn ${formatPesewasToGhs(job.stepperEarningPesewas)}`,
      pickupPlaceName: job.pickupPlaceName,
      dropoffPlaceName: job.dropoffPlaceName,
      publicMeetingPoint: job.dropoffMeetingPoint,
      distanceMetres: job.pricingSnapshot.distanceMetres,
      estimatedMinutes: job.pricingSnapshot.estimatedMinutes,
      categoryLabel: job.containsMedicine ? 'Sealed pharmacy item' : job.category,
      sizeBand: job.sizeBand,
      valueBandGhs: job.valueBandGhs,
      readyInMinutes: job.readyInMinutes,
      response: 'pending',
      offeredAtUtc: offeredAt.toISOString(),
      expiresAtUtc: expiresAt.toISOString(),
    }));

    this.offersByJobId.set(jobId, [...existingOffers, ...newOffers]);
    this.persistOffers(jobId);
    return newOffers;
  }

  getPendingOffersForStepper(stepperUserId: string): JobOfferCard[] {
    const result: JobOfferCard[] = [];
    for (const offers of this.offersByJobId.values()) {
      for (const offer of offers) {
        if (offer.stepperUserId === stepperUserId && offer.response === 'pending') {
          result.push(offer);
        }
      }
    }
    return result;
  }

  /**
   * Atomic first-accept-wins lock (AC-04).
   * Two Steppers can never both win the same job.
   */
  acceptOffer(stepperUserId: string, jobId: string): { job: JobRecord; offer: JobOfferCard } {
    if (this.acceptedJobLocks.has(jobId)) {
      throw new ConflictException('Job already taken by another Stepper.');
    }

    const offers = this.offersByJobId.get(jobId) ?? [];
    const myOffer = offers.find(
      (o) => o.stepperUserId === stepperUserId && o.response === 'pending',
    );
    if (!myOffer) {
      throw new ConflictException('Offer is no longer available (taken, expired, or declined).');
    }

    // Acquire atomic lock
    this.acceptedJobLocks.add(jobId);
    myOffer.response = 'accepted';
    for (const other of offers) {
      if (other.offerId !== myOffer.offerId && other.response === 'pending') {
        other.response = 'withdrawn';
      }
    }

    const presence = this.presenceByUser.get(stepperUserId);
    if (presence) {
      presence.activeJobCount += 1;
      this.persistPresence(presence);
    }
    this.persistOffers(jobId);

    const job = this.jobsService.transitionJobState({
      jobId,
      toStatus: 'STEPPER_ASSIGNED',
      actorId: stepperUserId,
      actorRole: 'stepper',
      reason: 'Stepper accepted job offer (first-accept-wins)',
      assignedStepperId: stepperUserId,
    });

    return { job, offer: myOffer };
  }

  /**
   * Penalty-free decline; automatically attempts next offer wave if all pending offers are declined.
   */
  declineOffer(stepperUserId: string, jobId: string, nowDate = new Date()) {
    const offers = this.offersByJobId.get(jobId) ?? [];
    const myOffer = offers.find(
      (o) => o.stepperUserId === stepperUserId && o.response === 'pending',
    );
    if (!myOffer) {
      throw new NotFoundException('Pending offer not found for Stepper.');
    }
    myOffer.response = 'declined';

    const anyPendingLeft = offers.some((o) => o.response === 'pending');
    let nextWaveOffers: JobOfferCard[] = [];
    if (!anyPendingLeft && !this.acceptedJobLocks.has(jobId)) {
      const nextWave = myOffer.waveNumber + 1;
      nextWaveOffers = this.dispatchOfferWave(jobId, nextWave, nowDate);
    }

    return {
      declined: true,
      penaltyApplied: false,
      reMatchedCount: nextWaveOffers.length,
    };
  }

  releaseActiveJobForStepper(stepperUserId: string): void {
    const presence = this.presenceByUser.get(stepperUserId);
    if (presence && presence.activeJobCount > 0) {
      presence.activeJobCount -= 1;
    }
  }

  expireNoStepper(jobId: string): JobRecord {
    const offers = this.offersByJobId.get(jobId) ?? [];
    for (const offer of offers) {
      if (offer.response === 'pending') {
        offer.response = 'expired';
      }
    }
    return this.jobsService.transitionJobState({
      jobId,
      toStatus: 'EXPIRED_NO_STEPPER',
      actorId: 'system:matching',
      actorRole: 'system',
      reason: 'No Stepper accepted within 16 minutes; automatic full refund eligible (FR-23)',
    });
  }
}
