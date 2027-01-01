import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AuditLogService } from '../audit/audit-log.service';
import { AuthService, normalizeGhanaPhone } from '../auth/auth.service';
import { DatabaseService } from '../database/database.service';
import { StorageService } from '../storage/storage.service';

export type VendorCategory =
  | 'food'
  | 'provisions'
  | 'pharmacy'
  | 'printing'
  | 'laundry'
  | 'stationery'
  | 'toiletries'
  | 'other_approved';

export type VendorStatus =
  | 'invited'
  | 'in_review'
  | 'approved'
  | 'more_evidence_required'
  | 'rejected'
  | 'paused'
  | 'suspended';

export interface VendorStaffMember {
  userId: string;
  phoneE164: string;
  fullName: string;
  role: 'owner' | 'manager' | 'staff';
  canPostJobs: boolean;
  viewEarnings: boolean;
  manageStaff: boolean;
  invitedAtUtc: string;
  revokedAtUtc: string | null;
}

export interface VendorRecord {
  id: string;
  campusId: string;
  name: string;
  slug: string;
  category: VendorCategory;
  pickupPlaceId: string | null;
  pickupLandmark: string;
  orderPhoneE164: string;
  whatsappPhoneE164: string | null;
  productMomoE164: string;
  productMomoName: string;
  openingHours: string;
  status: VendorStatus;
  allowsMedicine: boolean;
  pharmacyLicenceNumber: string | null;
  superintendentPharmacist: string | null;
  pharmacyLicenceExpiresAtUtc: string | null;
  sealedPackagingAgreedAtUtc: string;
  reviewerId: string | null;
  decisionReason: string | null;
  documents: Array<{
    id: string;
    documentType: 'shop_photo' | 'food_hygiene_certificate' | 'pharmacy_licence' | 'business_registration';
    objectKey: string;
    mimeType: string;
    sizeBytes: number;
  }>;
  staff: VendorStaffMember[];
  createdAtUtc: string;
  updatedAtUtc: string;
}

@Injectable()
export class VendorService implements OnModuleInit {
  private readonly vendorsById = new Map<string, VendorRecord>();
  private readonly vendorIdByUserId = new Map<string, string>();

  constructor(
    private readonly authService: AuthService,
    private readonly storageService: StorageService,
    private readonly auditLogService: AuditLogService,
    @Optional() private readonly databaseService?: DatabaseService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.databaseService?.isConfigured()) return;
    const saved = await this.databaseService.loadStateNamespace<VendorRecord>('vendors');
    for (const { payload } of saved) {
      this.vendorsById.set(payload.id, payload);
      for (const s of payload.staff) {
        if (s.revokedAtUtc === null) {
          this.vendorIdByUserId.set(s.userId, payload.id);
        }
      }
    }
  }

  private persistVendor(vendor: VendorRecord): void {
    if (!this.databaseService?.isConfigured()) return;
    void this.databaseService.upsertState('vendors', vendor.id, vendor).catch(() => {});
  }

  onboardVendor(
    ownerUserId: string,
    input: {
      campusId: string;
      name: string;
      category: VendorCategory;
      pickupPlaceId?: string;
      pickupLandmark: string;
      orderPhone: string;
      whatsappPhone?: string;
      productMomoPhone: string;
      productMomoName: string;
      openingHours: string;
      sealedPackagingAgreed: boolean;
      pharmacyLicenceNumber?: string;
      superintendentPharmacist?: string;
      pharmacyLicenceExpiresAtUtc?: string;
    },
  ): VendorRecord {
    if (!input.sealedPackagingAgreed) {
      throw new BadRequestException('Vendor must accept sealed-packaging and prohibited-item rules.');
    }
    if (input.category === 'pharmacy') {
      if (
        !input.pharmacyLicenceNumber ||
        !input.superintendentPharmacist ||
        !input.pharmacyLicenceExpiresAtUtc
      ) {
        throw new BadRequestException(
          'Pharmacy vendors must provide premises licence number, superintendent pharmacist, and expiry date (VER-09).',
        );
      }
      if (new Date(input.pharmacyLicenceExpiresAtUtc).getTime() <= Date.now()) {
        throw new BadRequestException('Pharmacy premises licence is expired.');
      }
    }

    const owner = this.authService.findUserById(ownerUserId);
    if (!owner) throw new NotFoundException('Owner user not found.');

    const now = new Date().toISOString();
    const id = randomUUID();
    const slug = `${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${id.slice(0, 6)}`;
    const vendor: VendorRecord = {
      id,
      campusId: input.campusId,
      name: input.name.trim(),
      slug,
      category: input.category,
      pickupPlaceId: input.pickupPlaceId ?? null,
      pickupLandmark: input.pickupLandmark.trim(),
      orderPhoneE164: normalizeGhanaPhone(input.orderPhone),
      whatsappPhoneE164: input.whatsappPhone ? normalizeGhanaPhone(input.whatsappPhone) : null,
      productMomoE164: normalizeGhanaPhone(input.productMomoPhone),
      productMomoName: input.productMomoName.trim(),
      openingHours: input.openingHours.trim(),
      status: 'in_review',
      allowsMedicine: input.category === 'pharmacy',
      pharmacyLicenceNumber: input.pharmacyLicenceNumber?.trim() ?? null,
      superintendentPharmacist: input.superintendentPharmacist?.trim() ?? null,
      pharmacyLicenceExpiresAtUtc: input.pharmacyLicenceExpiresAtUtc ?? null,
      sealedPackagingAgreedAtUtc: now,
      reviewerId: null,
      decisionReason: null,
      documents: [],
      staff: [
        {
          userId: owner.id,
          phoneE164: owner.phoneE164,
          fullName: owner.fullName,
          role: 'owner',
          canPostJobs: true,
          viewEarnings: true,
          manageStaff: true,
          invitedAtUtc: now,
          revokedAtUtc: null,
        },
      ],
      createdAtUtc: now,
      updatedAtUtc: now,
    };

    this.vendorsById.set(vendor.id, vendor);
    this.vendorIdByUserId.set(owner.id, vendor.id);
    this.authService.grantRole(owner.id, 'vendor_owner');
    this.persistVendor(vendor);

    this.auditLogService.record({
      actorId: owner.id,
      actorRole: 'vendor_owner',
      action: 'vendor.onboarded',
      targetType: 'vendor',
      targetId: vendor.id,
      reason: 'Vendor submitted onboarding application',
      beforeJson: null,
      afterJson: { name: vendor.name, category: vendor.category, status: vendor.status },
    });

    return vendor;
  }

  uploadVendorDocument(
    userId: string,
    input: {
      documentType: 'shop_photo' | 'food_hygiene_certificate' | 'pharmacy_licence' | 'business_registration';
      mimeType: string;
      contentBase64: string;
    },
  ) {
    const vendor = this.getVendorForUser(userId);
    const stored = this.storageService.putPrivateObject({
      folder: 'vendor-verification',
      ownerId: vendor.id,
      documentType: input.documentType,
      mimeType: input.mimeType,
      contentBase64: input.contentBase64,
    });
    const doc = {
      id: randomUUID(),
      documentType: input.documentType,
      objectKey: stored.objectKey,
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
    };
    vendor.documents = vendor.documents.filter((d) => d.documentType !== input.documentType);
    vendor.documents.push(doc);
    vendor.updatedAtUtc = new Date().toISOString();
    this.persistVendor(vendor);
    return doc;
  }

  getVendorForUser(userId: string): VendorRecord {
    const vendorId = this.vendorIdByUserId.get(userId);
    if (!vendorId) {
      throw new NotFoundException('No vendor profile linked to this account.');
    }
    return this.vendorsById.get(vendorId)!;
  }

  inviteStaff(
    ownerUserId: string,
    input: {
      phone: string;
      fullName: string;
      role: 'manager' | 'staff';
      canPostJobs: boolean;
      viewEarnings: boolean;
    },
  ): VendorStaffMember {
    const vendor = this.getVendorForUser(ownerUserId);
    const ownerEntry = vendor.staff.find((s) => s.userId === ownerUserId && s.revokedAtUtc === null);
    if (!ownerEntry || !ownerEntry.manageStaff) {
      throw new ForbiddenException('Only vendor owners/managers with manageStaff may invite staff.');
    }

    const phoneE164 = normalizeGhanaPhone(input.phone);
    const staffAuth = this.authService.issueStaffTokenForRole({
      phoneE164,
      fullName: input.fullName.trim(),
      roles: ['vendor_staff'],
    });

    const member: VendorStaffMember = {
      userId: staffAuth.user.id,
      phoneE164,
      fullName: input.fullName.trim(),
      role: input.role,
      canPostJobs: input.canPostJobs,
      viewEarnings: input.viewEarnings,
      manageStaff: false,
      invitedAtUtc: new Date().toISOString(),
      revokedAtUtc: null,
    };

    vendor.staff = vendor.staff.filter((s) => s.userId !== staffAuth.user.id);
    vendor.staff.push(member);
    this.vendorIdByUserId.set(staffAuth.user.id, vendor.id);
    this.persistVendor(vendor);

    this.auditLogService.record({
      actorId: ownerUserId,
      actorRole: 'vendor_owner',
      action: 'vendor_staff.invited',
      targetType: 'vendor',
      targetId: vendor.id,
      reason: `Invited ${input.role} ${input.fullName}`,
      beforeJson: null,
      afterJson: { staffUserId: staffAuth.user.id, role: input.role },
    });

    return member;
  }

  revokeStaff(ownerUserId: string, staffUserId: string): { revoked: boolean } {
    const vendor = this.getVendorForUser(ownerUserId);
    const ownerEntry = vendor.staff.find((s) => s.userId === ownerUserId && s.revokedAtUtc === null);
    if (!ownerEntry || !ownerEntry.manageStaff) {
      throw new ForbiddenException('Only vendor owners/managers with manageStaff may revoke staff.');
    }
    const target = vendor.staff.find((s) => s.userId === staffUserId);
    if (!target) throw new NotFoundException('Staff member not found.');

    target.revokedAtUtc = new Date().toISOString();
    this.authService.revokeRole(staffUserId, 'vendor_staff');
    this.persistVendor(vendor);

    this.auditLogService.record({
      actorId: ownerUserId,
      actorRole: 'vendor_owner',
      action: 'vendor_staff.revoked',
      targetType: 'vendor',
      targetId: vendor.id,
      reason: 'Vendor owner deactivated staff access',
      beforeJson: { staffUserId },
      afterJson: { revokedAtUtc: target.revokedAtUtc },
    });

    return { revoked: true };
  }

  assertCanPostJob(userId: string): VendorRecord {
    const vendor = this.getVendorForUser(userId);
    if (vendor.status !== 'approved') {
      throw new ForbiddenException('Vendor must be approved before posting delivery jobs.');
    }
    if (
      vendor.allowsMedicine &&
      vendor.pharmacyLicenceExpiresAtUtc &&
      new Date(vendor.pharmacyLicenceExpiresAtUtc).getTime() <= Date.now()
    ) {
      throw new ForbiddenException('Pharmacy licence expired; pharmacy job creation disabled (VER-09).');
    }
    const member = vendor.staff.find((s) => s.userId === userId && s.revokedAtUtc === null);
    if (!member || !member.canPostJobs) {
      throw new ForbiddenException('User is not an active vendor staff member with job-posting permission.');
    }
    return vendor;
  }

  listQueue(status?: VendorStatus): VendorRecord[] {
    const all = Array.from(this.vendorsById.values());
    if (!status) return all;
    return all.filter((v) => v.status === status);
  }

  getVendorWithSignedDocumentLinks(
    vendorId: string,
    reviewerId: string,
    reviewerRole: string,
    ttlSeconds = 300,
  ) {
    const vendor = this.vendorsById.get(vendorId);
    if (!vendor) throw new NotFoundException('Vendor not found.');
    const documents = vendor.documents.map((doc) => {
      const signed = this.storageService.createSignedReadToken(doc.objectKey, ttlSeconds);
      return {
        ...doc,
        signedPath: `/api/v1/storage/signed/${signed.token}`,
        expiresAtUtc: signed.expiresAtUtc,
      };
    });
    this.auditLogService.record({
      actorId: reviewerId,
      actorRole: reviewerRole,
      action: 'vendor_documents.signed_links_issued',
      targetType: 'vendor',
      targetId: vendorId,
      reason: 'Reviewer opened vendor verification evidence',
      beforeJson: null,
      afterJson: { documentCount: documents.length, ttlSeconds },
    });
    return { ...vendor, documents };
  }

  decideVendor(
    vendorId: string,
    reviewerId: string,
    reviewerRole: string,
    decision: 'approved' | 'rejected' | 'more_evidence_required',
    reason: string,
  ): VendorRecord {
    const vendor = this.vendorsById.get(vendorId);
    if (!vendor) throw new NotFoundException('Vendor not found.');
    if (!reason || reason.trim().length < 3) {
      throw new BadRequestException('A clear decision reason is required.');
    }
    const previousStatus = vendor.status;
    vendor.status = decision;
    vendor.reviewerId = reviewerId;
    vendor.decisionReason = reason.trim();
    vendor.updatedAtUtc = new Date().toISOString();
    this.persistVendor(vendor);

    this.auditLogService.record({
      actorId: reviewerId,
      actorRole: reviewerRole,
      action: `vendor.${decision}`,
      targetType: 'vendor',
      targetId: vendorId,
      reason: vendor.decisionReason,
      beforeJson: { status: previousStatus },
      afterJson: { status: vendor.status },
    });

    return vendor;
  }
}
