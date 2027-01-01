import { BadRequestException, ConflictException, Injectable, NotFoundException, OnModuleInit, Optional } from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AuditLogService } from '../audit/audit-log.service';
import { AuthService, normalizeGhanaPhone } from '../auth/auth.service';
import { DatabaseService } from '../database/database.service';
import { StorageService } from '../storage/storage.service';

export type VerificationStatus =
  | 'draft'
  | 'submitted'
  | 'in_review'
  | 'approved'
  | 'more_evidence_required'
  | 'rejected'
  | 'expired'
  | 'revoked';

export interface VerificationDocumentRecord {
  id: string;
  caseId: string;
  documentType: 'student_id_front' | 'student_id_back' | 'selfie';
  objectKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  retainUntilUtc: string;
  createdAtUtc: string;
}

export interface StepperVerificationCase {
  id: string;
  userId: string;
  campusId: string;
  legalName: string;
  dateOfBirth: string;
  hallOrHostel: string;
  block: string;
  programme: string;
  level: string;
  studentIdNumberHash: string;
  transportMode: 'walking' | 'bicycle';
  payoutMomoE164: string;
  payoutMomoName: string;
  codeOfConductAcceptedAtUtc: string;
  status: VerificationStatus;
  trustTier: 'Probationary' | 'Verified' | 'Trusted' | 'Restricted' | 'Suspended';
  maxItemValuePesewas: number;
  reviewerId: string | null;
  decisionReason: string | null;
  submittedAtUtc: string;
  decidedAtUtc: string | null;
  expiresAtUtc: string | null;
  documents: VerificationDocumentRecord[];
}

@Injectable()
export class VerificationService implements OnModuleInit {
  private readonly casesById = new Map<string, StepperVerificationCase>();
  private readonly caseIdByUserId = new Map<string, string>();
  private readonly idHashIndex = new Map<string, string>(); // hash -> userId
  private readonly hashSalt: string;

  constructor(
    private readonly authService: AuthService,
    private readonly storageService: StorageService,
    private readonly auditLogService: AuditLogService,
    @Optional() private readonly databaseService?: DatabaseService,
  ) {
    this.hashSalt = process.env.JWT_REFRESH_SECRET || randomBytes(16).toString('hex');
  }

  async onModuleInit(): Promise<void> {
    if (!this.databaseService?.isConfigured()) return;
    const saved = await this.databaseService.loadStateNamespace<StepperVerificationCase>('verification_cases');
    for (const { payload } of saved) {
      this.casesById.set(payload.id, payload);
      this.caseIdByUserId.set(payload.userId, payload.id);
      this.idHashIndex.set(payload.studentIdNumberHash, payload.userId);
    }
  }

  private persistCase(record: StepperVerificationCase): void {
    if (!this.databaseService?.isConfigured()) return;
    void this.databaseService.upsertState('verification_cases', record.id, record).catch(() => {});
  }

  private hashStudentId(studentIdNumber: string): string {
    return createHash('sha256')
      .update(`${this.hashSalt}:${studentIdNumber.trim().toUpperCase()}`)
      .digest('hex');
  }

  private assertAdult18Plus(dateOfBirthIso: string): void {
    const dob = new Date(dateOfBirthIso);
    if (Number.isNaN(dob.getTime())) {
      throw new BadRequestException('Invalid date of birth.');
    }
    const now = new Date();
    let age = now.getUTCFullYear() - dob.getUTCFullYear();
    const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
    if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())) {
      age -= 1;
    }
    if (age < 18) {
      throw new BadRequestException('Steppers must be at least 18 years old (VER-02).');
    }
  }

  submitStepperVerification(
    userId: string,
    input: {
      legalName: string;
      dateOfBirth: string;
      campusId: string;
      hallOrHostel: string;
      block: string;
      programme: string;
      level: string;
      studentIdNumber: string;
      transportMode: 'walking' | 'bicycle';
      payoutMomoPhone: string;
      payoutMomoName: string;
      codeOfConductAccepted: boolean;
    },
  ): StepperVerificationCase {
    if (!input.codeOfConductAccepted) {
      throw new BadRequestException('Code of conduct must be accepted.');
    }
    this.assertAdult18Plus(input.dateOfBirth);

    const payoutMomoE164 = normalizeGhanaPhone(input.payoutMomoPhone);
    const idHash = this.hashStudentId(input.studentIdNumber);
    const existingOwner = this.idHashIndex.get(idHash);
    if (existingOwner && existingOwner !== userId) {
      throw new ConflictException('Duplicate student ID detected.');
    }
    this.idHashIndex.set(idHash, userId);

    const existingCaseId = this.caseIdByUserId.get(userId);
    const now = new Date().toISOString();
    const record: StepperVerificationCase = {
      id: existingCaseId ?? randomUUID(),
      userId,
      campusId: input.campusId,
      legalName: input.legalName.trim(),
      dateOfBirth: input.dateOfBirth,
      hallOrHostel: input.hallOrHostel.trim(),
      block: input.block.trim(),
      programme: input.programme.trim(),
      level: input.level.trim(),
      studentIdNumberHash: idHash,
      transportMode: input.transportMode,
      payoutMomoE164,
      payoutMomoName: input.payoutMomoName.trim(),
      codeOfConductAcceptedAtUtc: now,
      status: 'submitted',
      trustTier: 'Probationary',
      maxItemValuePesewas: 10000, // GH₵100 for new Steppers
      reviewerId: null,
      decisionReason: null,
      submittedAtUtc: now,
      decidedAtUtc: null,
      expiresAtUtc: null,
      documents: existingCaseId ? (this.casesById.get(existingCaseId)?.documents ?? []) : [],
    };

    this.casesById.set(record.id, record);
    this.caseIdByUserId.set(userId, record.id);
    this.persistCase(record);

    this.auditLogService.record({
      actorId: userId,
      actorRole: 'recipient',
      action: 'stepper_verification.submitted',
      targetType: 'verification_case',
      targetId: record.id,
      reason: 'Student submitted Stepper verification application',
      beforeJson: null,
      afterJson: { status: record.status, campusId: record.campusId },
    });

    return record;
  }

  uploadStepperDocument(
    userId: string,
    input: {
      documentType: 'student_id_front' | 'student_id_back' | 'selfie';
      mimeType: string;
      contentBase64: string;
    },
  ): VerificationDocumentRecord {
    const caseId = this.caseIdByUserId.get(userId);
    if (!caseId) {
      throw new BadRequestException('Submit Stepper verification details before uploading documents.');
    }
    const vCase = this.casesById.get(caseId)!;
    const stored = this.storageService.putPrivateObject({
      folder: 'stepper-verification',
      ownerId: userId,
      documentType: input.documentType,
      mimeType: input.mimeType,
      contentBase64: input.contentBase64,
    });

    const doc: VerificationDocumentRecord = {
      id: randomUUID(),
      caseId,
      documentType: input.documentType,
      objectKey: stored.objectKey,
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      sha256: stored.sha256,
      retainUntilUtc: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      createdAtUtc: stored.createdAtUtc,
    };

    vCase.documents = vCase.documents.filter((d) => d.documentType !== input.documentType);
    vCase.documents.push(doc);
    this.persistCase(vCase);
    return doc;
  }

  getMyVerification(userId: string): StepperVerificationCase | { status: 'not_started' } {
    const caseId = this.caseIdByUserId.get(userId);
    if (!caseId) return { status: 'not_started' };
    return this.casesById.get(caseId)!;
  }

  isApprovedStepper(userId: string): boolean {
    const caseId = this.caseIdByUserId.get(userId);
    if (!caseId) return false;
    const vCase = this.casesById.get(caseId);
    return Boolean(vCase && vCase.status === 'approved');
  }

  getStepperCaseByUserId(userId: string): StepperVerificationCase | undefined {
    const caseId = this.caseIdByUserId.get(userId);
    return caseId ? this.casesById.get(caseId) : undefined;
  }

  setTrustTier(
    userId: string,
    tier: 'Probationary' | 'Verified' | 'Trusted' | 'Restricted' | 'Suspended',
  ): StepperVerificationCase {
    const vCase = this.getStepperCaseByUserId(userId);
    if (!vCase) throw new NotFoundException('Stepper verification case not found.');
    vCase.trustTier = tier;
    const caps: Record<typeof tier, number> = {
      Probationary: 10000, // GH₵100
      Verified: 20000, // GH₵200
      Trusted: 30000, // GH₵300
      Restricted: 5000, // GH₵50
      Suspended: 0,
    };
    vCase.maxItemValuePesewas = caps[tier];
    this.persistCase(vCase);
    return vCase;
  }

  listQueue(status?: VerificationStatus): StepperVerificationCase[] {
    const all = Array.from(this.casesById.values());
    if (!status) return all;
    return all.filter((c) => c.status === status);
  }

  getCaseWithSignedDocumentLinks(
    caseId: string,
    reviewerId: string,
    reviewerRole: string,
    ttlSeconds = 300,
  ) {
    const vCase = this.casesById.get(caseId);
    if (!vCase) throw new NotFoundException('Verification case not found.');

    const documents = vCase.documents.map((doc) => {
      const signed = this.storageService.createSignedReadToken(doc.objectKey, ttlSeconds);
      return {
        id: doc.id,
        documentType: doc.documentType,
        mimeType: doc.mimeType,
        sizeBytes: doc.sizeBytes,
        signedPath: `/api/v1/storage/signed/${signed.token}`,
        expiresAtUtc: signed.expiresAtUtc,
      };
    });

    this.auditLogService.record({
      actorId: reviewerId,
      actorRole: reviewerRole,
      action: 'verification_documents.signed_links_issued',
      targetType: 'verification_case',
      targetId: caseId,
      reason: 'Reviewer opened verification case evidence',
      beforeJson: null,
      afterJson: { documentCount: documents.length, ttlSeconds },
    });

    return { ...vCase, documents };
  }

  decideCase(
    caseId: string,
    reviewerId: string,
    reviewerRole: string,
    decision: 'approved' | 'rejected' | 'more_evidence_required',
    reason: string,
  ): StepperVerificationCase {
    const vCase = this.casesById.get(caseId);
    if (!vCase) throw new NotFoundException('Verification case not found.');
    if (!reason || reason.trim().length < 3) {
      throw new BadRequestException('A clear decision reason is required.');
    }

    const previousStatus = vCase.status;
    vCase.status = decision;
    vCase.reviewerId = reviewerId;
    vCase.decisionReason = reason.trim();
    vCase.decidedAtUtc = new Date().toISOString();

    if (decision === 'approved') {
      vCase.expiresAtUtc = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
      this.authService.grantRole(vCase.userId, 'stepper');
    } else {
      this.authService.revokeRole(vCase.userId, 'stepper');
    }

    this.auditLogService.record({
      actorId: reviewerId,
      actorRole: reviewerRole,
      action: `stepper_verification.${decision}`,
      targetType: 'verification_case',
      targetId: caseId,
      reason: vCase.decisionReason,
      beforeJson: { status: previousStatus },
      afterJson: { status: vCase.status, expiresAtUtc: vCase.expiresAtUtc },
    });

    this.persistCase(vCase);
    return vCase;
  }
}
