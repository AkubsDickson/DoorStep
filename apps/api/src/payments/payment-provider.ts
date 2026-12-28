import { Injectable } from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export interface InitialiseCollectionInput {
  reference: string;
  amountPesewas: number;
  currency: 'GHS';
  payerPhoneE164: string;
  callbackUrl: string;
}

export interface InitialiseCollectionResult {
  provider: 'paystack' | 'hubtel';
  providerReference: string;
  authorizationUrl: string;
  mode: 'live_api' | 'sandbox_mock';
}

export interface InitiateRefundResult {
  providerRefundReference: string;
  status: 'submitted' | 'confirmed';
}

export interface PaymentProvider {
  readonly name: 'paystack' | 'hubtel';
  initialiseMoMoCollection(input: InitialiseCollectionInput): Promise<InitialiseCollectionResult>;
  verifyWebhookSignature(rawBody: string, signatureHeader: string | undefined): boolean;
  initiateRefund(providerReference: string, amountPesewas: number): Promise<InitiateRefundResult>;
  estimateCollectionFeePesewas(amountPesewas: number): number;
}

@Injectable()
export class PaystackPaymentProvider implements PaymentProvider {
  readonly name = 'paystack' as const;
  private readonly webhookSecret: string;

  constructor() {
    this.webhookSecret =
      process.env.PAYSTACK_WEBHOOK_SECRET ||
      process.env.PAYSTACK_SECRET_KEY ||
      'paystack_local_test_webhook_secret';
  }

  /**
   * Computes Paystack Ghana 1.95% Mobile Money fee in integer pesewas (rounded half-up).
   */
  estimateCollectionFeePesewas(amountPesewas: number): number {
    return Math.floor((amountPesewas * 195 + 5000) / 10000);
  }

  async initialiseMoMoCollection(
    input: InitialiseCollectionInput,
  ): Promise<InitialiseCollectionResult> {
    // In Phase 3 local/test without live Paystack keys, return a sandbox checkout URL.
    const checkoutBase = process.env.APP_BASE_URL || 'http://localhost:3002';
    return {
      provider: 'paystack',
      providerReference: input.reference,
      authorizationUrl: `${checkoutBase}/paystack-test-checkout?reference=${encodeURIComponent(input.reference)}`,
      mode: 'sandbox_mock',
    };
  }

  /**
   * Paystack signs webhooks with HMAC-SHA512 using the secret key / webhook secret.
   */
  verifyWebhookSignature(rawBody: string, signatureHeader: string | undefined): boolean {
    if (!signatureHeader || signatureHeader.trim() === '') {
      return false;
    }
    const expected = createHmac('sha512', this.webhookSecret).update(rawBody).digest('hex');
    const a = Buffer.from(signatureHeader.trim());
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }

  /** Helper for automated tests and local staging drills to sign a test webhook payload. */
  signTestWebhookPayload(rawBody: string): string {
    return createHmac('sha512', this.webhookSecret).update(rawBody).digest('hex');
  }

  async initiateRefund(
    providerReference: string,
    _amountPesewas: number,
  ): Promise<InitiateRefundResult> {
    return {
      providerRefundReference: `rfnd_${providerReference}_${randomBytes(4).toString('hex')}`,
      status: 'confirmed',
    };
  }
}

@Injectable()
export class HubtelPaymentProvider implements PaymentProvider {
  readonly name = 'hubtel' as const;

  estimateCollectionFeePesewas(amountPesewas: number): number {
    return Math.floor((amountPesewas * 195 + 5000) / 10000);
  }

  async initialiseMoMoCollection(
    input: InitialiseCollectionInput,
  ): Promise<InitialiseCollectionResult> {
    const checkoutBase = process.env.APP_BASE_URL || 'http://localhost:3002';
    return {
      provider: 'hubtel',
      providerReference: input.reference,
      authorizationUrl: `${checkoutBase}/hubtel-test-checkout?reference=${encodeURIComponent(input.reference)}`,
      mode: 'sandbox_mock',
    };
  }

  verifyWebhookSignature(_rawBody: string, _signatureHeader: string | undefined): boolean {
    return false;
  }

  async initiateRefund(
    providerReference: string,
    _amountPesewas: number,
  ): Promise<InitiateRefundResult> {
    return {
      providerRefundReference: `hubtel_rfnd_${providerReference}_${randomBytes(4).toString('hex')}`,
      status: 'submitted',
    };
  }
}
