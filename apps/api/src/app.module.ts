import { Module } from '@nestjs/common';
import { AdminController } from './admin/admin.controller';
import { AdminAuthController } from './admin-auth/admin-auth.controller';
import { AdminAuthService } from './admin-auth/admin-auth.service';
import { AuditLogService } from './audit/audit-log.service';
import { AuthController } from './auth/auth.controller';
import { AuthService, JwtAuthGuard, RolesGuard } from './auth/auth.service';
import { CampusController } from './campus/campus.controller';
import { CampusService } from './campus/campus.service';
import { DatabaseService } from './database/database.service';
import { DeliveryController } from './delivery/delivery.controller';
import { DeliveryService } from './delivery/delivery.service';
import { HealthController } from './health/health.controller';
import { HealthService } from './health/health.service';
import { JobsController } from './jobs/jobs.controller';
import { JobsService } from './jobs/jobs.service';
import { MatchingService } from './matching/matching.service';
import { SmsService } from './notifications/sms.service';
import { OpsController } from './ops/ops.controller';
import { OpsService } from './ops/ops.service';
import { LedgerService } from './payments/ledger.service';
import { HubtelPaymentProvider, PaystackPaymentProvider } from './payments/payment-provider';
import { PaymentsController } from './payments/payments.controller';
import { PaymentsService } from './payments/payments.service';
import { PayoutsService } from './payouts/payouts.service';
import { PilotController } from './pilot/pilot.controller';
import { PilotService } from './pilot/pilot.service';
import { PricingController } from './pricing/pricing.controller';
import { PricingService } from './pricing/pricing.service';
import { StorageService } from './storage/storage.service';
import { DisputesTrustService } from './trust/disputes-trust.service';
import { Phase5Controller } from './trust/phase5.controller';
import { RatingsService } from './trust/ratings.service';
import { VendorController } from './vendors/vendor.controller';
import { VendorService } from './vendors/vendor.service';
import { VerificationController } from './verification/verification.controller';
import { VerificationService } from './verification/verification.service';

@Module({
  imports: [],
  controllers: [
    HealthController,
    AdminAuthController,
    AuthController,
    CampusController,
    PricingController,
    VerificationController,
    VendorController,
    JobsController,
    PaymentsController,
    DeliveryController,
    Phase5Controller,
    OpsController,
    PilotController,
    AdminController,
  ],
  providers: [
    DatabaseService,
    SmsService,
    HealthService,
    AuditLogService,
    AuthService,
    AdminAuthService,
    JwtAuthGuard,
    RolesGuard,
    CampusService,
    StorageService,
    VerificationService,
    VendorService,
    PricingService,
    JobsService,
    LedgerService,
    PaystackPaymentProvider,
    HubtelPaymentProvider,
    PaymentsService,
    MatchingService,
    DeliveryService,
    PayoutsService,
    RatingsService,
    DisputesTrustService,
    OpsService,
    PilotService,
  ],
})
export class AppModule {}
