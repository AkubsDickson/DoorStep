import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsEmail, IsString, Length, MinLength } from 'class-validator';
import type {
  AdminLoginResponseDto,
  AdminMfaVerifyResponseDto,
} from '@doorstep/api-contracts';
import { AdminAuthService } from './admin-auth.service';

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
  constructor(private readonly adminAuthService: AdminAuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin login step 1 — verifies scrypt password hash and issues 5-min MFA challenge' })
  @ApiOkResponse({ description: 'MFA challenge issued' })
  login(@Body() body: AdminLoginDto): Promise<AdminLoginResponseDto> {
    return this.adminAuthService.login(body.email, body.password);
  }

  @Post('mfa/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin login step 2 — verifies RFC 6238 TOTP code and issues admin JWT' })
  @ApiOkResponse({ description: 'MFA verification result with access token' })
  verifyMfa(
    @Body() body: AdminMfaVerifyDto,
  ): Promise<AdminMfaVerifyResponseDto & { accessToken?: string }> {
    return this.adminAuthService.verifyMfa(body.challengeId, body.totpCode);
  }
}
