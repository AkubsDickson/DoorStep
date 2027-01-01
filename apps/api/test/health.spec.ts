import { describe, expect, it } from 'vitest';
import { HealthService } from '../src/health/health.service';
import { AdminAuthController } from '../src/admin-auth/admin-auth.controller';
import { AdminAuthService } from '../src/admin-auth/admin-auth.service';
import { generateBase32Secret, generateTotpCode, hashPassword } from '../src/admin-auth/totp';
import { AuthService } from '../src/auth/auth.service';
import { AuditLogService } from '../src/audit/audit-log.service';
import { inspectEnvironment, getMissingRequiredEnvVars } from '@doorstep/config';
import { LOCKED_MONEY_FIXTURES } from '@doorstep/test-fixtures';
import { formatPesewasToGhs } from '@doorstep/design-tokens';

describe('Phase 0 API & Locked Rules', () => {
  it('returns ok health status without exposing secret values', () => {
    const service = new HealthService();
    const health = service.getHealth();

    expect(health.status).toBe('ok');
    expect(health.service).toBe('doorstep-api');
    expect(health.phase).toBe('phase-0-foundations');
    expect(JSON.stringify(health)).not.toContain('SECRET');
  });

  it('requires critical env vars in staging/production', () => {
    const missing = getMissingRequiredEnvVars({ APP_ENV: 'staging' });
    expect(missing).toContain('DATABASE_URL');
    expect(missing).toContain('REDIS_URL');
    expect(missing).toContain('JWT_ACCESS_SECRET');
    expect(getMissingRequiredEnvVars({ APP_ENV: 'local' })).toEqual([]);
  });

  it('inspects environment configuration safely', () => {
    const summary = inspectEnvironment({
      APP_ENV: 'staging',
      DATABASE_URL: 'postgres://redacted',
    });
    expect(summary.appEnv).toBe('staging');
    expect(summary.databaseConfigured).toBe(true);
    expect(summary.redisConfigured).toBe(false);
  });

  it('authenticates admin with real scrypt password and RFC 6238 TOTP MFA', async () => {
    const authService = new AuthService();
    const auditLogService = new AuditLogService();
    const adminAuthService = new AdminAuthService(authService, auditLogService);
    const secret = generateBase32Secret();
    await adminAuthService.upsertAdminUser({
      email: 'ops@doorstep.local',
      fullName: 'Ops Admin',
      passwordHash: hashPassword('StrongPass123!'),
      totpSecret: secret,
      roles: ['super_admin'],
      active: true,
    });

    const controller = new AdminAuthController(adminAuthService);
    const step1 = await controller.login({
      email: 'ops@doorstep.local',
      password: 'StrongPass123!',
    });
    expect(step1.status).toBe('mfa_required');
    expect(step1.mfaMethod).toBe('totp');

    const step2 = await controller.verifyMfa({
      challengeId: step1.challengeId,
      totpCode: generateTotpCode(secret),
    });
    expect(step2.authenticated).toBe(true);
    expect(step2.accessToken).toBeTruthy();
  });

  it('reconciles locked money examples in integer pesewas', () => {
    const { intraBlockExample, averageDeliveryExample } = LOCKED_MONEY_FIXTURES;
    expect(intraBlockExample.deliveryFeePesewas + intraBlockExample.serviceFeePesewas).toBe(
      intraBlockExample.recipientTotalPesewas,
    );
    expect(intraBlockExample.stepperEarningPesewas + intraBlockExample.doorstepDeliverySharePesewas).toBe(
      intraBlockExample.deliveryFeePesewas,
    );
    expect(formatPesewasToGhs(averageDeliveryExample.stepperEarningPesewas)).toBe('GH₵5.70');
    expect(formatPesewasToGhs(averageDeliveryExample.doorstepGrossPesewas)).toBe('GH₵1.30');
  });
});
