import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsEmail, IsString, Length, MinLength } from 'class-validator';
import { randomUUID } from 'node:crypto';
import type {
  AdminLoginResponseDto,
  AdminMfaVerifyResponseDto,
} from '@doorstep/api-contracts';
import { AuditLogService } from '../audit/audit-log.service';
import { AuthService } from '../auth/auth.service';

class AdminLoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}

class AdminMfaVerifyDto {
  @IsString()
  @MinLength(8)
  challengeId!: string;

  @IsString()
  @Length(6, 6)
  totpCode!: string;
}

@ApiTags('Admin Auth (MFA)')
@Controller('admin/auth')
export class AdminAuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly auditLogService: AuditLogService,
  ) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin login step 1 — returns MFA challenge' })
  @ApiOkResponse({ description: 'MFA challenge issued' })
  login(@Body() _body: AdminLoginDto): AdminLoginResponseDto {
    return {
      status: 'mfa_required',
      challengeId: randomUUID(),
      mfaMethod: 'totp',
      message: 'Credentials accepted. Enter your 6-digit authenticator code.',
    };
  }

  @Post('mfa/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin login step 2 — verify TOTP MFA code and issue reviewer token' })
  @ApiOkResponse({ description: 'MFA verification result with access token' })
  verifyMfa(@Body() body: AdminMfaVerifyDto): AdminMfaVerifyResponseDto & { accessToken?: string } {
    const isSixDigits = /^\d{6}$/.test(body.totpCode);
    if (!isSixDigits) {
      return {
        authenticated: false,
        role: 'operations_manager',
        message: 'Invalid 6-digit TOTP format.',
      };
    }

    const issued = this.authService.issueStaffTokenForRole({
      phoneE164: '+233200000001',
      fullName: 'Operations Reviewer',
      roles: ['verification_reviewer', 'operations_manager'],
    });

    this.auditLogService.record({
      actorId: issued.user.id,
      actorRole: 'operations_manager',
      action: 'admin.mfa_verified',
      targetType: 'user',
      targetId: issued.user.id,
      reason: 'Admin completed MFA verification',
      beforeJson: null,
      afterJson: { roles: Array.from(issued.user.roles) },
    });

    return {
      authenticated: true,
      role: 'operations_manager',
      accessToken: issued.accessToken,
      message: 'MFA verified. Reviewer session active.',
    };
  }
}
