import { Injectable, InternalServerErrorException } from '@nestjs/common';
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
  private readonly secretKey: string | null;
  private readonly webhookSecret: string;

  constructor() {
    this.secretKey = process.env.PAYSTACK_SECRET_KEY?.trim() || null;
    this.webhookSecret =
      process.env.PAYSTACK_WEBHOOK_SECRET?.trim() ||
      this.secretKey ||
      'paystack_local_test_webhook_secret';
  }

  isLiveApiConfigured(): boolean {
    return Boolean(this.secretKey && this.secretKey.length >= 16);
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
    if (this.isLiveApiConfigured() && this.secretKey) {
      const response = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: `payer.${input.reference}@doorstep.gh`,
          amount: input.amountPesewas,
          currency: input.currency,
          reference: input.reference,
          channels: ['mobile_money'],
          callback_url: input.callbackUrl,
          metadata: {
            payer_phone_e164: input.payerPhoneE164,
            purpose: 'doorstep_delivery_only',
          },
        }),
      });

      const body = (await response.json()) as {
        status?: boolean;
        message?: string;
        data?: { authorization_url?: string; reference?: string };
      };
      if (!response.ok || !body.status || !body.data?.authorization_url) {
        throw new InternalServerErrorException(
          `Paystack initialise failed: ${body.message ?? response.statusText}`,
        );
      }

      return {
        provider: 'paystack',
        providerReference: body.data.reference ?? input.reference,
        authorizationUrl: body.data.authorization_url,
        mode: 'live_api',
      };
    }

    const checkoutBase = process.env.APP_BASE_URL || 'http://localhost:3002';
    return {
      provider: 'paystack',
      providerReference: input.reference,
      authorizationUrl: `${checkoutBase}/paystack-test-checkout?reference=${encodeURIComponent(input.reference)}`,
      mode: 'sandbox_mock',
    };
  }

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

  signTestWebhookPayload(rawBody: string): string {
    return createHmac('sha512', this.webhookSecret).update(rawBody).digest('hex');
  }

  async initiateRefund(
    providerReference: string,
    amountPesewas: number,
  ): Promise<InitiateRefundResult> {
    if (this.isLiveApiConfigured() && this.secretKey) {
      const response = await fetch('https://api.paystack.co/refund', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          transaction: providerReference,
          amount: amountPesewas,
          currency: 'GHS',
        }),
      });
      const body = (await response.json()) as {
        status?: boolean;
        message?: string;
        data?: { id?: number | string };
      };
      if (!response.ok || !body.status) {
        throw new InternalServerErrorException(
          `Paystack refund failed: ${body.message ?? response.statusText}`,
        );
      }
      return {
        providerRefundReference: `paystack_rfnd_${body.data?.id ?? providerReference}`,
        status: 'submitted',
      };
    }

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
