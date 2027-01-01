import { HttpException, UnauthorizedException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminAuthService } from '../src/admin-auth/admin-auth.service';
import {
  buildOtpAuthUri,
  generateBase32Secret,
  generateTotpCode,
  hashPassword,
  verifyPassword,
} from '../src/admin-auth/totp';
import { AuditLogService } from '../src/audit/audit-log.service';
import { AuthService } from '../src/auth/auth.service';
import { CampusService } from '../src/campus/campus.service';
import { DatabaseService } from '../src/database/database.service';
import { JobsService } from '../src/jobs/jobs.service';
import { SmsService } from '../src/notifications/sms.service';
import { PricingService } from '../src/pricing/pricing.service';
import { StorageService } from '../src/storage/storage.service';
import { VendorService } from '../src/vendors/vendor.service';

describe('Production Hardening — Admin MFA, Real SMS & PostgreSQL Persistence', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('enforces real scrypt password, RFC 6238 TOTP, 5-min expiry, replay protection, and rate limiting', async () => {
    const authService = new AuthService();
    const auditLogService = new AuditLogService();
    const adminAuth = new AdminAuthService(authService, auditLogService);

    const secret = generateBase32Secret();
    const hash = hashPassword('DoorstepSuperSecret!2027');
    expect(verifyPassword('DoorstepSuperSecret!2027', hash)).toBe(true);
    expect(verifyPassword('WrongPassword', hash)).toBe(false);
    expect(buildOtpAuthUri('admin@doorstep.gh', secret)).toContain('otpauth://totp/');

    await adminAuth.upsertAdminUser({
      email: 'admin@doorstep.gh',
      fullName: 'Dickson Admin',
      passwordHash: hash,
      totpSecret: secret,
      roles: ['super_admin', 'operations_manager'],
      active: true,
    });

    // Wrong password rejected; 5 failed attempts trigger 429 rate limit
    for (let i = 0; i < 5; i += 1) {
      await expect(adminAuth.login('admin@doorstep.gh', 'WrongPassword')).rejects.toThrow(
        UnauthorizedException,
      );
    }
    await expect(adminAuth.login('admin@doorstep.gh', 'DoorstepSuperSecret!2027')).rejects.toThrow(
      HttpException,
    );

    // After 15-minute window, valid login issues 5-min MFA challenge
    const nowMs = Date.now() + 16 * 60 * 1000;
    const step1 = await adminAuth.login('admin@doorstep.gh', 'DoorstepSuperSecret!2027', nowMs);
    expect(step1.status).toBe('mfa_required');

    // Wrong TOTP code rejected
    await expect(adminAuth.verifyMfa(step1.challengeId, '000000', nowMs)).rejects.toThrow(
      UnauthorizedException,
    );

    // Expired challenge (> 5 min) rejected
    const validCode = generateTotpCode(secret, nowMs + 6 * 60 * 1000);
    await expect(
      adminAuth.verifyMfa(step1.challengeId, validCode, nowMs + 6 * 60 * 1000),
    ).rejects.toThrow(UnauthorizedException);

    // Fresh login + valid TOTP succeeds once, then replay is rejected
    const fresh = await adminAuth.login('admin@doorstep.gh', 'DoorstepSuperSecret!2027', nowMs);
    const verified = await adminAuth.verifyMfa(
      fresh.challengeId,
      generateTotpCode(secret, nowMs),
      nowMs,
    );
    expect(verified.authenticated).toBe(true);
    expect(verified.accessToken).toBeTruthy();

    await expect(
      adminAuth.verifyMfa(fresh.challengeId, generateTotpCode(secret, nowMs), nowMs),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('sends OTP & recipient tracking link via SmsService (Arkesel) and hides devPreviewOtp in staging/prod', async () => {
    process.env.SMS_PROVIDER = 'arkesel';
    process.env.SMS_PROVIDER_API_KEY = 'arkesel_unit_test_key_12345';
    process.env.SMS_SENDER_ID = 'Doorstep';
    process.env.APP_ENV = 'staging';

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      statusText: 'OK',
      json: async () => ({ status: 'success', data: [{ id: 'ark_msg_1' }] }),
    } as Response);

    const smsService = new SmsService();
    expect(smsService.getProviderName()).toBe('arkesel');

    const authService = new AuthService(smsService);
    const otpRes = authService.requestOtp('0241234567');
    expect(otpRes.phoneE164).toBe('+233241234567');
    // Critical security check: devPreviewOtp MUST NOT be returned in staging/production
    expect(otpRes.devPreviewOtp).toBeUndefined();

    // Wait one microtask for async SMS dispatch
    await new Promise((r) => setTimeout(r, 10));
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('https://sms.arkesel.com/api/v2/sms/send');
    const body = JSON.parse(String(init?.body));
    expect(body.sender).toBe('Doorstep');
    expect(body.recipients).toEqual(['233241234567']);

    // Verify JobsService dispatches recipient tracking link SMS
    const auditLogService = new AuditLogService();
    const campusService = new CampusService();
    campusService.seedUgLegonPilot();
    const storageService = new StorageService();
    const vendorService = new VendorService(authService, storageService, auditLogService);
    const pricingService = new PricingService(campusService);
    const jobsService = new JobsService(
      vendorService,
      campusService,
      pricingService,
      auditLogService,
      smsService,
    );

    const owner = authService.issueStaffTokenForRole({
      phoneE164: '+233541585700',
      fullName: 'Freshspoon Owner',
      roles: ['recipient'],
    });
    const vendor = vendorService.onboardVendor(owner.user.id, {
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
    vendorService.decideVendor(vendor.id, 'rev-1', 'verification_reviewer', 'approved', 'Approved');

    jobsService.createVendorJob(owner.user.id, {
      idempotencyKey: 'sms-job-001',
      recipientFirstName: 'Ama',
      recipientPhone: '0247778899',
      dropoffPlaceId: 'ug-pent-block-b',
      category: 'food',
      itemDescription: '1 parfait',
      sizeBand: 'small',
      valueBandGhs: '0_50',
      readyInMinutes: 0,
      recipientOrderedConfirmed: true,
      productPaidDirectConfirmed: true,
      packageSealedConfirmed: true,
      notProhibitedConfirmed: true,
    });

    await new Promise((r) => setTimeout(r, 10));
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(smsService.getSentCount()).toBe(2);
  });

  it('requires DATABASE_URL in staging/production and persists UG pilot seed with ON CONFLICT DO UPDATE', async () => {
    process.env.APP_ENV = 'staging';
    delete process.env.DATABASE_URL;
    expect(() => new DatabaseService()).toThrow('DATABASE_URL is required');

    // Mock configured DatabaseService to verify idempotent ON CONFLICT DO UPDATE SQL calls
    const queries: string[] = [];
    const mockDb = {
      isConfigured: () => true,
      query: vi.fn(async (sql: string) => {
        queries.push(sql);
        if (sql.includes('SELECT id FROM zone_prices')) {
          return { rows: [] };
        }
        return { rows: [{ id: '00000000-0000-0000-0000-000000000001' }] };
      }),
    } as unknown as DatabaseService;

    const campusService = new CampusService(mockDb);
    await campusService.onModuleInit();

    expect(queries.some((q) => q.includes('INSERT INTO campuses') && q.includes('ON CONFLICT (code) DO UPDATE'))).toBe(true);
    expect(queries.some((q) => q.includes('INSERT INTO zones') && q.includes('ON CONFLICT (campus_id, code) DO UPDATE'))).toBe(true);
    expect(queries.some((q) => q.includes('INSERT INTO places') && q.includes('ON CONFLICT (campus_id, code) DO UPDATE'))).toBe(true);
    expect(queries.some((q) => q.includes('INSERT INTO zone_prices'))).toBe(true);
  });
});
