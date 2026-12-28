import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';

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
export class AuthService {
  private readonly usersById = new Map<string, UserRecord>();
  private readonly userIdByPhone = new Map<string, string>();
  private readonly otpChallenges = new Map<string, OtpChallenge>();
  private readonly refreshTokens = new Map<string, RefreshTokenRecord>();
  private readonly devicesByUser = new Map<string, Array<{ id: string; platform: string; pushToken?: string; appVersion?: string }>>();

  private readonly accessSecret: string;
  private readonly otpSalt: string;

  constructor() {
    this.accessSecret = process.env.JWT_ACCESS_SECRET || randomBytes(32).toString('hex');
    this.otpSalt = process.env.JWT_REFRESH_SECRET || randomBytes(16).toString('hex');
  }

  private hashValue(value: string): string {
    return createHash('sha256').update(`${this.otpSalt}:${value}`).digest('hex');
  }

  requestOtp(rawPhone: string): { phoneE164: string; expiresInSeconds: number; devPreviewOtp?: string } {
    const phoneE164 = normalizeGhanaPhone(rawPhone);
    const otp = String(randomInt(100000, 1000000));
    this.otpChallenges.set(phoneE164, {
      phoneE164,
      otpHash: this.hashValue(otp),
      expiresAtMs: Date.now() + 5 * 60 * 1000,
      attemptsRemaining: 5,
    });

    const isLocalOrTest =
      process.env.NODE_ENV === 'test' ||
      process.env.APP_ENV === 'local' ||
      !process.env.APP_ENV;

    return {
      phoneE164,
      expiresInSeconds: 300,
      ...(isLocalOrTest ? { devPreviewOtp: otp } : {}),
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
    const { accessToken } = this.issueTokens(user);
    return { accessToken, user };
  }

  grantRole(userId: string, role: DoorstepRole): void {
    const user = this.usersById.get(userId);
    if (!user) throw new BadRequestException('User not found.');
    user.roles.add(role);
    user.updatedAtUtc = new Date().toISOString();
  }

  revokeRole(userId: string, role: DoorstepRole): void {
    const user = this.usersById.get(userId);
    if (!user) throw new BadRequestException('User not found.');
    user.roles.delete(role);
    user.updatedAtUtc = new Date().toISOString();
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
    this.refreshTokens.set(this.hashValue(refreshToken), {
      tokenHash: this.hashValue(refreshToken),
      userId: user.id,
      expiresAtMs: Date.now() + 30 * 24 * 60 * 60 * 1000,
      revokedAtMs: null,
    });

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
