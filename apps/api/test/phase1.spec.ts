import { BadRequestException, ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { AdminController } from '../src/admin/admin.controller';
import { AuditLogService } from '../src/audit/audit-log.service';
import { AuthService, RolesGuard } from '../src/auth/auth.service';
import { CampusService } from '../src/campus/campus.service';
import { StorageService } from '../src/storage/storage.service';
import { VendorService } from '../src/vendors/vendor.service';
import { VerificationController } from '../src/verification/verification.controller';
import { VerificationService } from '../src/verification/verification.service';

function createPhase1Context() {
  const auditLogService = new AuditLogService();
  const authService = new AuthService();
  const campusService = new CampusService();
  campusService.seedUgLegonPilot();
  const storageService = new StorageService();
  const verificationService = new VerificationService(authService, storageService, auditLogService);
  const vendorService = new VendorService(authService, storageService, auditLogService);
  const verificationController = new VerificationController(
    verificationService,
    storageService,
    auditLogService,
  );
  const adminController = new AdminController(verificationService, vendorService, auditLogService);
  const rolesGuard = new RolesGuard(new Reflector());

  return {
    auditLogService,
    authService,
    campusService,
    storageService,
    verificationService,
    vendorService,
    verificationController,
    adminController,
    rolesGuard,
  };
}

describe('Phase 1 — Campus Seed, Identity, Verification & Permissions', () => {
  it('seeds UG Legon pilot places idempotently without inventing coordinates', () => {
    const { campusService } = createPhase1Context();

    const first = campusService.seedUgLegonPilot();
    const second = campusService.seedUgLegonPilot();
    expect(second).toEqual(first);

    const places = campusService.listPlaces('ug-legon');
    const names = places.map((p) => p.name);
    expect(names).toContain('Pentagon (Pent) — Block B');
    expect(names).toContain('Evandy Hostel');
    expect(names).toContain('Bani Hostel');
    expect(names).toContain('TF (James Topp Nelson Yankah Hall)');
    expect(names).toContain('Night Market');
    expect(names).toContain('Bush Canteen');

    for (const place of places) {
      expect(place.needsFieldVerification).toBe(true);
      expect(place.latitude).toBeNull();
      expect(place.longitude).toBeNull();
    }
  });

  it('handles phone OTP login, token rotation, logout, and student profile updates', () => {
    const { authService } = createPhase1Context();

    const otpChallenge = authService.requestOtp('0241234567');
    expect(otpChallenge.phoneE164).toBe('+233241234567');
    expect(otpChallenge.devPreviewOtp).toHaveLength(6);

    const session = authService.verifyOtp('0241234567', otpChallenge.devPreviewOtp!, 'Kwame Mensah');
    expect(session.user.roles).toEqual(['recipient']);

    const updated = authService.updateProfile(session.user.id, {
      hallOrHostel: 'Pentagon (Pent)',
      block: 'Block B',
      usualPublicMeetingPoint: 'Pent Block B entrance',
    });
    expect(updated.usualPublicMeetingPoint).toBe('Pent Block B entrance');

    const rotated = authService.refreshSession(session.refreshToken);
    expect(rotated.refreshToken).not.toBe(session.refreshToken);
    expect(() => authService.refreshSession(session.refreshToken)).toThrow(UnauthorizedException);

    authService.logout(rotated.refreshToken);
    expect(() => authService.refreshSession(rotated.refreshToken)).toThrow(UnauthorizedException);
  });

  it('enforces 18+ age, duplicate student ID hash, and expiring private signed URLs', () => {
    const { authService, verificationService, storageService } = createPhase1Context();

    const otp1 = authService.requestOtp('0540001111');
    const s1 = authService.verifyOtp('0540001111', otp1.devPreviewOtp!, 'Ama Student');

    expect(() =>
      verificationService.submitStepperVerification(s1.user.id, {
        legalName: 'Ama Student',
        dateOfBirth: '2012-01-01',
        campusId: 'ug-legon',
        hallOrHostel: 'Pent',
        block: 'Block B',
        programme: 'BSc CS',
        level: '200',
        studentIdNumber: '10990011',
        transportMode: 'walking',
        payoutMomoPhone: '0540001111',
        payoutMomoName: 'Ama Student',
        codeOfConductAccepted: true,
      }),
    ).toThrow(BadRequestException);

    const vCase = verificationService.submitStepperVerification(s1.user.id, {
      legalName: 'Ama Student',
      dateOfBirth: '2004-05-10',
      campusId: 'ug-legon',
      hallOrHostel: 'Pent',
      block: 'Block B',
      programme: 'BSc CS',
      level: '200',
      studentIdNumber: '10990011',
      transportMode: 'walking',
      payoutMomoPhone: '0540001111',
      payoutMomoName: 'Ama Student',
      codeOfConductAccepted: true,
    });
    expect(vCase.status).toBe('submitted');

    const doc = verificationService.uploadStepperDocument(s1.user.id, {
      documentType: 'student_id_front',
      mimeType: 'image/jpeg',
      contentBase64: Buffer.from('fake-id-bytes').toString('base64'),
    });
    expect(doc.objectKey).toContain('private/stepper-verification/');

    const signed = storageService.createSignedReadToken(doc.objectKey, 10);
    expect(storageService.readWithSignedToken(signed.token).sha256).toBe(doc.sha256);
    expect(() => storageService.readWithSignedToken(signed.token, Date.now() + 20_000)).toThrow(
      ForbiddenException,
    );

    const otp2 = authService.requestOtp('0540002222');
    const s2 = authService.verifyOtp('0540002222', otp2.devPreviewOtp!, 'Duplicate User');
    expect(() =>
      verificationService.submitStepperVerification(s2.user.id, {
        legalName: 'Duplicate User',
        dateOfBirth: '2003-01-01',
        campusId: 'ug-legon',
        hallOrHostel: 'Evandy',
        block: 'A',
        programme: 'BA',
        level: '300',
        studentIdNumber: '10990011',
        transportMode: 'bicycle',
        payoutMomoPhone: '0540002222',
        payoutMomoName: 'Duplicate User',
        codeOfConductAccepted: true,
      }),
    ).toThrow(ConflictException);
  });

  it('blocks unapproved Steppers/vendors, enforces reviewer roles, and writes audit logs', () => {
    const {
      authService,
      verificationService,
      verificationController,
      vendorService,
      adminController,
      rolesGuard,
    } = createPhase1Context();

    const otp = authService.requestOtp('0201112233');
    const student = authService.verifyOtp('0201112233', otp.devPreviewOtp!, 'Kojo Stepper');

    // Unapproved Stepper is blocked
    expect(() =>
      verificationController.getAvailableJobsGate({
        principal: { userId: student.user.id, phoneE164: student.user.phoneE164, roles: ['recipient'] },
      } as never),
    ).toThrow(ForbiddenException);

    const vCase = verificationService.submitStepperVerification(student.user.id, {
      legalName: 'Kojo Stepper',
      dateOfBirth: '2003-08-15',
      campusId: 'ug-legon',
      hallOrHostel: 'Bani',
      block: 'C',
      programme: 'BSc Admin',
      level: '300',
      studentIdNumber: '10887766',
      transportMode: 'walking',
      payoutMomoPhone: '0201112233',
      payoutMomoName: 'Kojo Stepper',
      codeOfConductAccepted: true,
    });

    const reviewer = authService.issueStaffTokenForRole({
      phoneE164: '+233209998888',
      fullName: 'Reviewer One',
      roles: ['verification_reviewer'],
    });

    const approvedCase = adminController.approveStepper(
      {
        principal: {
          userId: reviewer.user.id,
          phoneE164: reviewer.user.phoneE164,
          roles: ['verification_reviewer'],
        },
      } as never,
      vCase.id,
      { reason: 'ID and selfie verified clearly' },
    );
    expect(approvedCase.status).toBe('approved');
    expect(verificationService.isApprovedStepper(student.user.id)).toBe(true);

    // Vendor onboarding + pharmacy licence check + staff scoping
    const vOtp = authService.requestOtp('0541585700');
    const vendorOwner = authService.verifyOtp('0541585700', vOtp.devPreviewOtp!, 'Freshspoon Owner');

    const vendor = vendorService.onboardVendor(vendorOwner.user.id, {
      campusId: 'ug-legon',
      name: 'Freshspoon Ghana',
      category: 'food',
      pickupPlaceId: 'ug-pent-block-b',
      pickupLandmark: 'Pent Block B',
      orderPhone: '0541585700',
      productMomoPhone: '0541585700',
      productMomoName: 'Freshspoon Ghana',
      openingHours: '08:00-22:00',
      sealedPackagingAgreed: true,
    });

    // Unapproved vendor blocked from posting jobs
    expect(() => vendorService.assertCanPostJob(vendorOwner.user.id)).toThrow(ForbiddenException);

    // Approve vendor
    adminController.approveVendor(
      {
        principal: {
          userId: reviewer.user.id,
          phoneE164: reviewer.user.phoneE164,
          roles: ['verification_reviewer'],
        },
      } as never,
      vendor.id,
      { reason: 'Anchor vendor verified' },
    );

    expect(vendorService.assertCanPostJob(vendorOwner.user.id).status).toBe('approved');

    // Invite & revoke staff
    const staff = vendorService.inviteStaff(vendorOwner.user.id, {
      phone: '0551234567',
      fullName: 'Counter Staff',
      role: 'staff',
      canPostJobs: true,
      viewEarnings: false,
    });
    expect(vendorService.assertCanPostJob(staff.userId).id).toBe(vendor.id);

    vendorService.revokeStaff(vendorOwner.user.id, staff.userId);
    expect(() => vendorService.assertCanPostJob(staff.userId)).toThrow(ForbiddenException);

    // Audit logs recorded all decisions
    const logs = adminController.listAuditLogs();
    const actions = logs.map((l) => l.action);
    expect(actions).toContain('stepper_verification.approved');
    expect(actions).toContain('vendor.approved');
    expect(actions).toContain('vendor_staff.invited');
    expect(actions).toContain('vendor_staff.revoked');

    // Support role cannot pass verification_reviewer RolesGuard
    expect(() =>
      rolesGuard.canActivate({
        getHandler: () => AdminController.prototype.approveStepper,
        getClass: () => AdminController,
        switchToHttp: () => ({
          getRequest: () => ({
            principal: { userId: 'sup-1', phoneE164: '+233200000002', roles: ['support'] },
          }),
        }),
      } as never),
    ).toThrow(ForbiddenException);
  });
});
