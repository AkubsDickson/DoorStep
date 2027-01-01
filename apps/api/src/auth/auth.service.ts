import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  OnModuleInit,
  Optional,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { DatabaseService } from '../database/database.service';
import { SmsService } from '../notifications/sms.service';

export type DoorstepRole =
  | 'recipient'
  | 'stepper'
  | 'vendor_owner'
  | 'vendor_staff'
  | 'support'
  | 'verification_reviewer'
  | 'finance'
  | 'operations_manager'
  | 'super_admin';

export interface UserRecord {
  id: string;
  phoneE164: string;
  email: string | null;
  fullName: string;
  preferredName: string | null;
  campusId: string | null;
  hallOrHostel: string | null;
  block: string | null;
  usualPublicMeetingPoint: string | null;
  roles: Set<DoorstepRole>;
  status: 'active' | 'restricted' | 'suspended';
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface AuthenticatedPrincipal {
  userId: string;
  phoneE164: string;
  roles: DoorstepRole[];
}

export interface RequestWithPrincipal extends Request {
  principal?: AuthenticatedPrincipal;
}

interface OtpChallenge {
  phoneE164: string;
  otpHash: string;
  expiresAtMs: number;
  attemptsRemaining: number;
}

interface RefreshTokenRecord {
  tokenHash: string;
  userId: string;
  expiresAtMs: number;
  revokedAtMs: number | null;
}

export const ROLES_KEY = 'doorstep_roles';
export const Roles = (...roles: DoorstepRole[]) => SetMetadata(ROLES_KEY, roles);

export function normalizeGhanaPhone(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  if (/^\+233[2-5]\d{8}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^0[2-5]\d{8}$/.test(cleaned)) {
    return `+233${cleaned.slice(1)}`;
  }
  throw new BadRequestException('Invalid Ghana mobile number. Use 0XXXXXXXXX or +233XXXXXXXXX.');
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly usersById = new Map<string, UserRecord>();
  private readonly userIdByPhone = new Map<string, string>();
  private readonly otpChallenges = new Map<string, OtpChallenge>();
  private readonly refreshTokens = new Map<string, RefreshTokenRecord>();
  private readonly devicesByUser = new Map<string, Array<{ id: string; platform: string; pushToken?: string; appVersion?: string }>>();

  private readonly accessSecret: string;
  private readonly otpSalt: string;

  constructor(
    @Optional() private readonly smsService?: SmsService,
    @Optional() private readonly databaseService?: DatabaseService,
  ) {
    this.accessSecret = process.env.JWT_ACCESS_SECRET || randomBytes(32).toString('hex');
    this.otpSalt = process.env.JWT_REFRESH_SECRET || randomBytes(16).toString('hex');
  }

  async onModuleInit(): Promise<void> {
    if (!this.databaseService?.isConfigured()) return;
    const savedUsers = await this.databaseService.loadStateNamespace<
      Omit<UserRecord, 'roles'> & { roles: DoorstepRole[] }
    >('auth_users');
    for (const { payload } of savedUsers) {
      const rec: UserRecord = { ...payload, roles: new Set(payload.roles) };
      this.usersById.set(rec.id, rec);
      this.userIdByPhone.set(rec.phoneE164, rec.id);
    }
    try {
      const tokens = await this.databaseService.query<{
        token_hash: string;
        user_id: string;
        expires_at: Date;
        revoked_at: Date | null;
      }>('SELECT token_hash, user_id, expires_at, revoked_at FROM refresh_tokens WHERE revoked_at IS NULL');
      for (const r of tokens.rows) {
        this.refreshTokens.set(r.token_hash, {
          tokenHash: r.token_hash,
          userId: r.user_id,
          expiresAtMs: new Date(r.expires_at).getTime(),
          revokedAtMs: r.revoked_at ? new Date(r.revoked_at).getTime() : null,
        });
      }
    } catch {
      // Ignore before migration
    }
  }

  private persistUser(user: UserRecord): void {
    if (!this.databaseService?.isConfigured()) return;
    void this.databaseService
      .upsertState('auth_users', user.id, { ...user, roles: Array.from(user.roles) })
      .catch(() => {});
  }

  private hashValue(value: string): string {
    return createHash('sha256').update(`${this.otpSalt}:${value}`).digest('hex');
  }

  requestOtp(rawPhone: string): { phoneE164: string; expiresInSeconds: number; devPreviewOtp?: string } {
    const phoneE164 = normalizeGhanaPhone(rawPhone);
    const otp = String(randomInt(100000, 1000000));
    const otpHash = this.hashValue(otp);
    const expiresAtMs = Date.now() + 5 * 60 * 1000;

    this.otpChallenges.set(phoneE164, {
      phoneE164,
      otpHash,
      expiresAtMs,
      attemptsRemaining: 5,
    });

    if (this.databaseService?.isConfigured()) {
      void this.databaseService
        .query(
          `INSERT INTO otp_challenges (phone_e164, otp_hash, attempts_remaining, expires_at)
           VALUES ($1, $2, 5, $3)
           ON CONFLICT (phone_e164) DO UPDATE SET
             otp_hash = EXCLUDED.otp_hash,
             attempts_remaining = 5,
             expires_at = EXCLUDED.expires_at`,
          [phoneE164, otpHash, new Date(expiresAtMs).toISOString()],
        )
        .catch(() => {});
    }

    if (this.smsService) {
      void this.smsService.sendSms(
        phoneE164,
        `Your Doorstep login code is ${otp}. Expires in 5 minutes. Never share this code.`,
      );
    }

    const appEnv = process.env.APP_ENV?.trim();
    const isStagingOrProd = appEnv === 'staging' || appEnv === 'production';
    const allowPreview =
      !isStagingOrProd && (process.env.NODE_ENV === 'test' || appEnv === 'local' || !appEnv);

    return {
      phoneE164,
      expiresInSeconds: 300,
      ...(allowPreview ? { devPreviewOtp: otp } : {}),
    };
  }

  verifyOtp(rawPhone: string, otpCode: string, fullName?: string): {
    accessToken: string;
    refreshToken: string;
    user: {
      id: string;
      phoneE164: string;
      fullName: string;
      roles: DoorstepRole[];
      campusId: string | null;
    };
  } {
    const phoneE164 = normalizeGhanaPhone(rawPhone);
    const challenge = this.otpChallenges.get(phoneE164);
    if (!challenge) {
      throw new UnauthorizedException('No active OTP challenge for this phone number.');
    }
    if (Date.now() > challenge.expiresAtMs) {
      this.otpChallenges.delete(phoneE164);
      throw new UnauthorizedException('OTP has expired. Request a new code.');
    }
    if (challenge.attemptsRemaining <= 0) {
      this.otpChallenges.delete(phoneE164);
      throw new UnauthorizedException('Too many invalid OTP attempts.');
    }

    const expectedBuf = Buffer.from(challenge.otpHash, 'hex');
    const actualBuf = Buffer.from(this.hashValue(otpCode), 'hex');
    if (expectedBuf.length !== actualBuf.length || !timingSafeEqual(expectedBuf, actualBuf)) {
      challenge.attemptsRemaining -= 1;
      throw new UnauthorizedException('Invalid OTP code.');
    }

    this.otpChallenges.delete(phoneE164);
    let user = this.findUserByPhone(phoneE164);
    if (!user) {
      const now = new Date().toISOString();
      user = {
        id: randomUUID(),
        phoneE164,
        email: null,
        fullName: fullName?.trim() || 'Student User',
        preferredName: null,
        campusId: 'ug-legon',
        hallOrHostel: null,
        block: null,
        usualPublicMeetingPoint: null,
        roles: new Set<DoorstepRole>(['recipient']),
        status: 'active',
        createdAtUtc: now,
        updatedAtUtc: now,
      };
      this.usersById.set(user.id, user);
      this.userIdByPhone.set(phoneE164, user.id);
      this.persistUser(user);
    }

    return this.issueTokens(user);
  }

  /**
   * Used for staff/admin or seeded test accounts without exposing OTPs.
   */
  issueStaffTokenForRole(input: {
    phoneE164: string;
    fullName: string;
    roles: DoorstepRole[];
  }): { accessToken: string; user: UserRecord } {
    let user = this.findUserByPhone(input.phoneE164);
    const now = new Date().toISOString();
    if (!user) {
      user = {
        id: randomUUID(),
        phoneE164: input.phoneE164,
        email: null,
        fullName: input.fullName,
        preferredName: null,
        campusId: 'ug-legon',
        hallOrHostel: null,
        block: null,
        usualPublicMeetingPoint: null,
        roles: new Set<DoorstepRole>(input.roles),
        status: 'active',
        createdAtUtc: now,
        updatedAtUtc: now,
      };
      this.usersById.set(user.id, user);
      this.userIdByPhone.set(user.phoneE164, user.id);
    } else {
      for (const r of input.roles) {
        user.roles.add(r);
      }
    }
    this.persistUser(user);
    const { accessToken } = this.issueTokens(user);
    return { accessToken, user };
  }

  grantRole(userId: string, role: DoorstepRole): void {
    const user = this.usersById.get(userId);
    if (!user) throw new BadRequestException('User not found.');
    user.roles.add(role);
    user.updatedAtUtc = new Date().toISOString();
    this.persistUser(user);
  }

  revokeRole(userId: string, role: DoorstepRole): void {
    const user = this.usersById.get(userId);
    if (!user) throw new BadRequestException('User not found.');
    user.roles.delete(role);
    user.updatedAtUtc = new Date().toISOString();
    this.persistUser(user);
  }

  findUserById(userId: string): UserRecord | undefined {
    return this.usersById.get(userId);
  }

  findUserByPhone(phoneE164: string): UserRecord | undefined {
    const id = this.userIdByPhone.get(phoneE164);
    return id ? this.usersById.get(id) : undefined;
  }

  updateProfile(
    userId: string,
    patch: {
      fullName?: string;
      preferredName?: string;
      campusId?: string;
      hallOrHostel?: string;
      block?: string;
      usualPublicMeetingPoint?: string;
    },
  ): UserRecord {
    const user = this.usersById.get(userId);
    if (!user) throw new UnauthorizedException('User not found.');
    if (patch.fullName !== undefined) user.fullName = patch.fullName.trim();
    if (patch.preferredName !== undefined) user.preferredName = patch.preferredName.trim();
    if (patch.campusId !== undefined) user.campusId = patch.campusId;
    if (patch.hallOrHostel !== undefined) user.hallOrHostel = patch.hallOrHostel.trim();
    if (patch.block !== undefined) user.block = patch.block.trim();
    if (patch.usualPublicMeetingPoint !== undefined) {
      user.usualPublicMeetingPoint = patch.usualPublicMeetingPoint.trim();
    }
    user.updatedAtUtc = new Date().toISOString();
    this.persistUser(user);
    return user;
  }

  registerDevice(userId: string, platform: string, pushToken?: string, appVersion?: string) {
    const list = this.devicesByUser.get(userId) ?? [];
    const device = { id: randomUUID(), platform, pushToken, appVersion };
    list.push(device);
    this.devicesByUser.set(userId, list);
    return device;
  }

  refreshSession(refreshToken: string) {
    const hash = this.hashValue(refreshToken);
    const rec = this.refreshTokens.get(hash);
    if (!rec || rec.revokedAtMs !== null || Date.now() > rec.expiresAtMs) {
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }
    rec.revokedAtMs = Date.now();
    const user = this.usersById.get(rec.userId);
    if (!user) throw new UnauthorizedException('User not found.');
    return this.issueTokens(user);
  }

  logout(refreshToken: string): { loggedOut: boolean } {
    const hash = this.hashValue(refreshToken);
    const rec = this.refreshTokens.get(hash);
    if (rec) {
      rec.revokedAtMs = Date.now();
    }
    return { loggedOut: true };
  }

  verifyAccessToken(token: string): AuthenticatedPrincipal {
    const parts = token.split('.');
    if (parts.length !== 2) {
      throw new UnauthorizedException('Malformed access token.');
    }
    const [payloadB64, sigB64] = parts;
    const expectedSig = createHmac('sha256', this.accessSecret).update(payloadB64).digest('base64url');
    const a = Buffer.from(sigB64);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Invalid access token signature.');
    }
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sub: string;
      phone: string;
      exp: number;
    };
    if (Date.now() > parsed.exp) {
      throw new UnauthorizedException('Access token expired.');
    }
    const user = this.usersById.get(parsed.sub);
    if (!user || user.status === 'suspended') {
      throw new UnauthorizedException('User account unavailable.');
    }
    return {
      userId: user.id,
      phoneE164: user.phoneE164,
      roles: Array.from(user.roles),
    };
  }

  private issueTokens(user: UserRecord) {
    const payload = Buffer.from(
      JSON.stringify({
        sub: user.id,
        phone: user.phoneE164,
        exp: Date.now() + 60 * 60 * 1000,
      }),
    ).toString('base64url');
    const sig = createHmac('sha256', this.accessSecret).update(payload).digest('base64url');
    const accessToken = `${payload}.${sig}`;

    const refreshToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashValue(refreshToken);
    const expiresAtMs = Date.now() + 30 * 24 * 60 * 60 * 1000;
    this.refreshTokens.set(tokenHash, {
      tokenHash,
      userId: user.id,
      expiresAtMs,
      revokedAtMs: null,
    });
    if (this.databaseService?.isConfigured()) {
      void this.databaseService
        .query(
          `INSERT INTO refresh_tokens (token_hash, user_id, expires_at)
           VALUES ($1, $2, $3) ON CONFLICT (token_hash) DO NOTHING`,
          [tokenHash, user.id, new Date(expiresAtMs).toISOString()],
        )
        .catch(() => {});
    }

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        phoneE164: user.phoneE164,
        fullName: user.fullName,
        roles: Array.from(user.roles),
        campusId: user.campusId,
      },
    };
  }
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing Bearer authorization header.');
    }
    const token = authHeader.slice('Bearer '.length).trim();
    req.principal = this.authService.verifyAccessToken(token);
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<DoorstepRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }
    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.principal;
    if (!principal) {
      throw new UnauthorizedException('Authentication required.');
    }
    const hasRole = requiredRoles.some((role) => principal.roles.includes(role));
    if (!hasRole) {
      throw new ForbiddenException(
        `Insufficient permissions. Required one of: ${requiredRoles.join(', ')}`,
      );
    }
    return true;
  }
}
