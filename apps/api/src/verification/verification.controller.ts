import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsString, MinLength } from 'class-validator';
import { AuditLogService } from '../audit/audit-log.service';
import {
  JwtAuthGuard,
  Roles,
  RolesGuard,
  type RequestWithPrincipal,
} from '../auth/auth.service';
import { StorageService } from '../storage/storage.service';
import { VerificationService } from './verification.service';

class SubmitStepperVerificationDto {
  @IsString()
  @MinLength(2)
  legalName!: string;

  @IsString()
  dateOfBirth!: string;

  @IsString()
  campusId!: string;

  @IsString()
  hallOrHostel!: string;

  @IsString()
  block!: string;

  @IsString()
  programme!: string;

  @IsString()
  level!: string;

  @IsString()
  @MinLength(4)
  studentIdNumber!: string;

  @IsIn(['walking', 'bicycle'])
  transportMode!: 'walking' | 'bicycle';

  @IsString()
  payoutMomoPhone!: string;

  @IsString()
  @MinLength(2)
  payoutMomoName!: string;

  @IsBoolean()
  codeOfConductAccepted!: boolean;
}

class UploadStepperDocumentDto {
  @IsIn(['student_id_front', 'student_id_back', 'selfie'])
  documentType!: 'student_id_front' | 'student_id_back' | 'selfie';

  @IsString()
  mimeType!: string;

  @IsString()
  contentBase64!: string;
}

@ApiTags('Stepper Verification & Private Storage')
@Controller()
export class VerificationController {
  constructor(
    private readonly verificationService: VerificationService,
    private readonly storageService: StorageService,
    private readonly auditLogService: AuditLogService,
  ) {}

  @Post('verification/stepper')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit Stepper verification application' })
  submit(@Req() req: RequestWithPrincipal, @Body() body: SubmitStepperVerificationDto) {
    return this.verificationService.submitStepperVerification(req.principal!.userId, body);
  }

  @Post('verification/stepper/documents')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Upload private Stepper verification document (ID front/back/selfie)' })
  uploadDocument(@Req() req: RequestWithPrincipal, @Body() body: UploadStepperDocumentDto) {
    return this.verificationService.uploadStepperDocument(req.principal!.userId, body);
  }

  @Get('verification/me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current Stepper verification status' })
  getMyStatus(@Req() req: RequestWithPrincipal) {
    return this.verificationService.getMyVerification(req.principal!.userId);
  }

  @Get('storage/signed/:token')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('verification_reviewer', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Access private verification document via short-lived signed token (reviewer only)' })
  readSignedDocument(@Req() req: RequestWithPrincipal, @Param('token') token: string) {
    const obj = this.storageService.readWithSignedToken(token);
    this.auditLogService.record({
      actorId: req.principal!.userId,
      actorRole: req.principal!.roles.join(','),
      action: 'private_document.viewed',
      targetType: 'storage_object',
      targetId: obj.objectKey,
      reason: 'Reviewer accessed private verification document via signed URL',
      beforeJson: null,
      afterJson: { mimeType: obj.mimeType, sizeBytes: obj.sizeBytes },
    });
    return obj;
  }

  /**
   * Server-enforced permission gate for Phase 1 verification:
   * Unapproved Steppers cannot access job functions.
   */
  @Get('stepper/jobs/available')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('stepper')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Phase 1 permission gate: blocked unless Stepper verification is approved' })
  getAvailableJobsGate(@Req() req: RequestWithPrincipal) {
    if (!this.verificationService.isApprovedStepper(req.principal!.userId)) {
      throw new ForbiddenException('Stepper verification must be approved before accessing jobs.');
    }
    return {
      eligible: true,
      jobs: [],
      message: 'Approved Stepper gate passed. Matching and job offers activate in Phase 4.',
    };
  }
}
