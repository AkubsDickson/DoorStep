import {
  HttpException,
  HttpStatus,
  Injectable,
  OnModuleInit,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type {
  AdminLoginResponseDto,
  AdminMfaVerifyResponseDto,
} from '@doorstep/api-contracts';
import { AuditLogService } from '../audit/audit-log.service';
import { AuthService, type DoorstepRole } from '../auth/auth.service';
import { DatabaseService } from '../database/database.service';
import { verifyPassword, verifyTotpCode } from './totp';

export interface AdminUserRecord {
  id: string;
  email: string;
  fullName: string;
  passwordHash: string;
  totpSecret: string;
  roles: DoorstepRole[];
  active: boolean;
}

interface AdminMfaChallenge {
  challengeId: string;
  adminUserId: string;
  attemptsRemaining: number;
  expiresAtMs: number;
  consumedAtMs: number | null;
}

interface RateLimitBucket {
  count: number;
  windowStartMs: number;
}

const CHALLENGE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_TOTP_ATTEMPTS = 5;
const LOGIN_RATE_LIMIT_MAX = 5;
const LOGIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

@Injectable()
export class AdminAuthService implements OnModuleInit {
  private readonly adminsByEmail = new Map<string, AdminUserRecord>();
  private readonly adminsById = new Map<string, AdminUserRecord>();
  private readonly challenges = new Map<string, AdminMfaChallenge>();
  private readonly loginRateLimits = new Map<string, RateLimitBucket>();

  constructor(
    private readonly authService: AuthService,
    private readonly auditLogService: AuditLogService,
    @Optional() private readonly databaseService?: DatabaseService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.bootstrapFromEnv();
  }

  /**
   * Bootstraps the initial super_admin from environment variables (names only in .env.example).
   * Persists to PostgreSQL `admin_users` when DATABASE_URL is configured.
   */
  async bootstrapFromEnv(): Promise<void> {
    const email = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
    const passwordHash = process.env.ADMIN_BOOTSTRAP_PASSWORD_HASH?.trim();
    const totpSecret = process.env.ADMIN_BOOTSTRAP_TOTP_SECRET?.trim();

    if (email && passwordHash && totpSecret) {
      await this.upsertAdminUser({
        email,
        fullName: 'Doorstep Super Admin',
        passwordHash,
        totpSecret,
        roles: ['super_admin', 'operations_manager', 'verification_reviewer', 'finance'],
        active: true,
      });
    }

    if (this.databaseService?.isConfigured()) {
      try {
        const res = await this.databaseService.query<{
          id: string;
          email: string;
          full_name: string;
          password_hash: string;
          totp_secret: string;
          roles: DoorstepRole[];
          active: boolean;
        }>('SELECT id, email, full_name, password_hash, totp_secret, roles, active FROM admin_users');
        for (const row of res.rows) {
          const rec: AdminUserRecord = {
            id: row.id,
            email: row.email.toLowerCase(),
            fullName: row.full_name,
            passwordHash: row.password_hash,
            totpSecret: row.totp_secret,
            roles: row.roles,
            active: row.active,
          };
          this.adminsByEmail.set(rec.email, rec);
          this.adminsById.set(rec.id, rec);
        }
      } catch {
        // Table may not exist yet before first migration
      }
    }
  }

  async upsertAdminUser(input: Omit<AdminUserRecord, 'id'>): Promise<AdminUserRecord> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = this.adminsByEmail.get(normalizedEmail);
    const id = existing?.id ?? randomUUID();
    const record: AdminUserRecord = {
      id,
      email: normalizedEmail,
      fullName: input.fullName,
      passwordHash: input.passwordHash,
      totpSecret: input.totpSecret,
      roles: input.roles,
      active: input.active,
    };

    if (this.databaseService?.isConfigured()) {
      const res = await this.databaseService.query<{ id: string }>(
        `INSERT INTO admin_users (id, email, full_name, password_hash, totp_secret, roles, active, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6::text[], $7, NOW())
         ON CONFLICT (email)
         DO UPDATE SET
           full_name = EXCLUDED.full_name,
           password_hash = EXCLUDED.password_hash,
           totp_secret = EXCLUDED.totp_secret,
           roles = EXCLUDED.roles,
           active = EXCLUDED.active,
           updated_at = NOW()
         RETURNING id`,
        [
          record.id,
          record.email,
          record.fullName,
          record.passwordHash,
          record.totpSecret,
          record.roles,
          record.active,
        ],
      );
      record.id = res.rows[0].id;
    }

    this.adminsByEmail.set(record.email, record);
    this.adminsById.set(record.id, record);
    return record;
  }

  private assertNotRateLimited(emailKey: string, nowMs: number): void {
    const bucket = this.loginRateLimits.get(emailKey);
    if (!bucket) return;
    if (nowMs - bucket.windowStartMs > LOGIN_RATE_LIMIT_WINDOW_MS) {
      this.loginRateLimits.delete(emailKey);
      return;
    }
    if (bucket.count >= LOGIN_RATE_LIMIT_MAX) {
      throw new HttpException(
        'Too many failed admin login attempts. Try again in 15 minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private recordFailedAttempt(emailKey: string, nowMs: number): void {
    const bucket = this.loginRateLimits.get(emailKey);
    if (!bucket || nowMs - bucket.windowStartMs > LOGIN_RATE_LIMIT_WINDOW_MS) {
      this.loginRateLimits.set(emailKey, { count: 1, windowStartMs: nowMs });
    } else {
      bucket.count += 1;
    }
  }

  async login(emailRaw: string, password: string, nowMs = Date.now()): Promise<AdminLoginResponseDto> {
    const email = emailRaw.trim().toLowerCase();
    this.assertNotRateLimited(email, nowMs);

    const admin = this.adminsByEmail.get(email);
    if (!admin || !admin.active || !verifyPassword(password, admin.passwordHash)) {
      this.recordFailedAttempt(email, nowMs);
      this.auditLogService.record({
        actorId: admin?.id ?? 'unknown',
        actorRole: 'anonymous',
        action: 'admin.login_failed',
        targetType: 'admin_user',
        targetId: email,
        reason: 'Invalid email, password, or inactive admin account',
        beforeJson: null,
        afterJson: null,
      });
      throw new UnauthorizedException('Invalid admin email or password.');
    }

    this.loginRateLimits.delete(email);
    const challengeId = randomUUID();
    const expiresAtMs = nowMs + CHALLENGE_TTL_MS;
    const challenge: AdminMfaChallenge = {
      challengeId,
      adminUserId: admin.id,
      attemptsRemaining: MAX_TOTP_ATTEMPTS,
      expiresAtMs,
      consumedAtMs: null,
    };
    this.challenges.set(challengeId, challenge);

    if (this.databaseService?.isConfigured()) {
      await this.databaseService.query(
        `INSERT INTO admin_mfa_challenges (challenge_id, admin_user_id, attempts_remaining, expires_at)
         VALUES ($1, $2, $3, $4)`,
        [challengeId, admin.id, MAX_TOTP_ATTEMPTS, new Date(expiresAtMs).toISOString()],
      );
    }

    return {
      status: 'mfa_required',
      challengeId,
      mfaMethod: 'totp',
      message: 'Credentials verified. Enter your 6-digit authenticator code (expires in 5 minutes).',
    };
  }

  async verifyMfa(
    challengeId: string,
    totpCode: string,
    nowMs = Date.now(),
  ): Promise<AdminMfaVerifyResponseDto & { accessToken?: string }> {
    let challenge = this.challenges.get(challengeId);

    if (!challenge && this.databaseService?.isConfigured()) {
      const res = await this.databaseService.query<{
        challenge_id: string;
        admin_user_id: string;
        attempts_remaining: number;
        expires_at: Date;
        consumed_at: Date | null;
      }>(
        'SELECT challenge_id, admin_user_id, attempts_remaining, expires_at, consumed_at FROM admin_mfa_challenges WHERE challenge_id = $1',
        [challengeId],
      );
      if (res.rows[0]) {
        const r = res.rows[0];
        challenge = {
          challengeId: r.challenge_id,
          adminUserId: r.admin_user_id,
          attemptsRemaining: r.attempts_remaining,
          expiresAtMs: new Date(r.expires_at).getTime(),
          consumedAtMs: r.consumed_at ? new Date(r.consumed_at).getTime() : null,
        };
        this.challenges.set(challengeId, challenge);
      }
    }

    if (!challenge || challenge.consumedAtMs !== null) {
      throw new UnauthorizedException('Invalid or already used MFA challenge.');
    }
    if (nowMs > challenge.expiresAtMs) {
      this.challenges.delete(challengeId);
      throw new UnauthorizedException('MFA challenge has expired (5-minute limit). Sign in again.');
    }
    if (challenge.attemptsRemaining <= 0) {
      throw new HttpException(
        'Too many invalid TOTP attempts for this challenge. Sign in again.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const admin = this.adminsById.get(challenge.adminUserId);
    if (!admin || !admin.active) {
      throw new UnauthorizedException('Admin account unavailable.');
    }

    if (!verifyTotpCode(admin.totpSecret, totpCode, nowMs, 1)) {
      challenge.attemptsRemaining -= 1;
      if (this.databaseService?.isConfigured()) {
        await this.databaseService.query(
          'UPDATE admin_mfa_challenges SET attempts_remaining = $1 WHERE challenge_id = $2',
          [challenge.attemptsRemaining, challengeId],
        );
      }
      throw new UnauthorizedException(
        `Invalid 6-digit authenticator code. Attempts remaining: ${challenge.attemptsRemaining}`,
      );
    }

    challenge.consumedAtMs = nowMs;
    if (this.databaseService?.isConfigured()) {
      await this.databaseService.query(
        'UPDATE admin_mfa_challenges SET consumed_at = NOW() WHERE challenge_id = $1',
        [challengeId],
      );
    }

    const issued = this.authService.issueStaffTokenForRole({
      phoneE164: `+2332000${admin.id.replace(/[^0-9]/g, '').slice(0, 5).padEnd(5, '1')}`,
      fullName: admin.fullName,
      roles: admin.roles,
    });

    const primaryRole = (admin.roles[0] ?? 'operations_manager') as AdminMfaVerifyResponseDto['role'];

    this.auditLogService.record({
      actorId: admin.id,
      actorRole: admin.roles.join(','),
      action: 'admin.mfa_verified',
      targetType: 'admin_user',
      targetId: admin.id,
      reason: 'Admin completed password + RFC 6238 TOTP MFA sign-in',
      beforeJson: null,
      afterJson: { roles: admin.roles },
    });

    return {
      authenticated: true,
      role: primaryRole,
      accessToken: issued.accessToken,
      message: 'MFA verified. Admin session active.',
    };
  }
}
