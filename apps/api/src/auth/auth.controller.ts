import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, Length } from 'class-validator';
import { AuthService, JwtAuthGuard, type RequestWithPrincipal } from './auth.service';

class RequestOtpDto {
  @IsString()
  phone!: string;
}

class VerifyOtpDto {
  @IsString()
  phone!: string;

  @IsString()
  @Length(6, 6)
  otp!: string;

  @IsOptional()
  @IsString()
  fullName?: string;
}

class RefreshDto {
  @IsString()
  refreshToken!: string;
}

class UpdateMeDto {
  @IsOptional()
  @IsString()
  fullName?: string;

  @IsOptional()
  @IsString()
  preferredName?: string;

  @IsOptional()
  @IsString()
  campusId?: string;

  @IsOptional()
  @IsString()
  hallOrHostel?: string;

  @IsOptional()
  @IsString()
  block?: string;

  @IsOptional()
  @IsString()
  usualPublicMeetingPoint?: string;
}

class RegisterDeviceDto {
  @IsString()
  platform!: string;

  @IsOptional()
  @IsString()
  pushToken?: string;

  @IsOptional()
  @IsString()
  appVersion?: string;
}

@ApiTags('Auth & Profile')
@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('auth/phone/request-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request phone OTP for student or vendor login' })
  requestOtp(@Body() body: RequestOtpDto) {
    return this.authService.requestOtp(body.phone);
  }

  @Post('auth/phone/verify-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify phone OTP and issue access/refresh tokens' })
  verifyOtp(@Body() body: VerifyOtpDto) {
    return this.authService.verifyOtp(body.phone, body.otp, body.fullName);
  }

  @Post('auth/refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token' })
  refresh(@Body() body: RefreshDto) {
    return this.authService.refreshSession(body.refreshToken);
  }

  @Post('auth/logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke refresh token' })
  logout(@Body() body: RefreshDto) {
    return this.authService.logout(body.refreshToken);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current student/user profile' })
  getMe(@Req() req: RequestWithPrincipal) {
    const user = this.authService.findUserById(req.principal!.userId);
    return {
      ...user,
      roles: user ? Array.from(user.roles) : [],
    };
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update student profile (name, hall/hostel, block, public meetpoint)' })
  updateMe(@Req() req: RequestWithPrincipal, @Body() body: UpdateMeDto) {
    const user = this.authService.updateProfile(req.principal!.userId, body);
    return {
      ...user,
      roles: Array.from(user.roles),
    };
  }

  @Post('me/devices')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Register push device' })
  registerDevice(@Req() req: RequestWithPrincipal, @Body() body: RegisterDeviceDto) {
    return this.authService.registerDevice(
      req.principal!.userId,
      body.platform,
      body.pushToken,
      body.appVersion,
    );
  }
}
