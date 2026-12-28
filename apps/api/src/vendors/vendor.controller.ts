import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import {
  JwtAuthGuard,
  Roles,
  RolesGuard,
  type RequestWithPrincipal,
} from '../auth/auth.service';
import { VendorService, type VendorCategory } from './vendor.service';

class OnboardVendorDto {
  @IsString()
  campusId!: string;

  @IsString()
  @MinLength(2)
  name!: string;

  @IsIn(['food', 'provisions', 'pharmacy', 'printing', 'laundry', 'stationery', 'toiletries', 'other_approved'])
  category!: VendorCategory;

  @IsOptional()
  @IsString()
  pickupPlaceId?: string;

  @IsString()
  pickupLandmark!: string;

  @IsString()
  orderPhone!: string;

  @IsOptional()
  @IsString()
  whatsappPhone?: string;

  @IsString()
  productMomoPhone!: string;

  @IsString()
  productMomoName!: string;

  @IsString()
  openingHours!: string;

  @IsBoolean()
  sealedPackagingAgreed!: boolean;

  @IsOptional()
  @IsString()
  pharmacyLicenceNumber?: string;

  @IsOptional()
  @IsString()
  superintendentPharmacist?: string;

  @IsOptional()
  @IsString()
  pharmacyLicenceExpiresAtUtc?: string;
}

class UploadVendorDocumentDto {
  @IsIn(['shop_photo', 'food_hygiene_certificate', 'pharmacy_licence', 'business_registration'])
  documentType!: 'shop_photo' | 'food_hygiene_certificate' | 'pharmacy_licence' | 'business_registration';

  @IsString()
  mimeType!: string;

  @IsString()
  contentBase64!: string;
}

class InviteStaffDto {
  @IsString()
  phone!: string;

  @IsString()
  @MinLength(2)
  fullName!: string;

  @IsIn(['manager', 'staff'])
  role!: 'manager' | 'staff';

  @IsBoolean()
  canPostJobs!: boolean;

  @IsBoolean()
  viewEarnings!: boolean;
}

@ApiTags('Vendors & Staff')
@Controller()
export class VendorController {
  constructor(private readonly vendorService: VendorService) {}

  @Post('vendors/onboard')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit vendor onboarding application' })
  onboard(@Req() req: RequestWithPrincipal, @Body() body: OnboardVendorDto) {
    return this.vendorService.onboardVendor(req.principal!.userId, body);
  }

  @Post('vendors/me/documents')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor_owner')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Upload private vendor document (shop photo, hygiene, pharmacy licence)' })
  uploadDocument(@Req() req: RequestWithPrincipal, @Body() body: UploadVendorDocumentDto) {
    return this.vendorService.uploadVendorDocument(req.principal!.userId, body);
  }

  @Get('vendors/me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor_owner', 'vendor_staff')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current vendor profile and staff' })
  getMyVendor(@Req() req: RequestWithPrincipal) {
    return this.vendorService.getVendorForUser(req.principal!.userId);
  }

  @Post('vendors/me/staff/invite')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor_owner')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Invite vendor staff member' })
  inviteStaff(@Req() req: RequestWithPrincipal, @Body() body: InviteStaffDto) {
    return this.vendorService.inviteStaff(req.principal!.userId, body);
  }

  @Delete('vendors/me/staff/:userId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor_owner')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke vendor staff member access' })
  revokeStaff(@Req() req: RequestWithPrincipal, @Param('userId') userId: string) {
    return this.vendorService.revokeStaff(req.principal!.userId, userId);
  }
}
