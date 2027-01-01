import { Injectable } from '@nestjs/common';

export type SmsProviderName = 'arkesel' | 'hubtel' | 'mock';

export interface SmsSendResult {
  provider: SmsProviderName;
  delivered: boolean;
  providerMessageId: string | null;
  error?: string;
}

export interface SmsProvider {
  readonly name: SmsProviderName;
  send(toPhoneE164: string, message: string): Promise<SmsSendResult>;
}

/**
 * Arkesel Ghana SMS API v2 adapter.
 * Docs: POST https://sms.arkesel.com/api/v2/sms/send
 */
class ArkeselSmsProvider implements SmsProvider {
  readonly name = 'arkesel' as const;

  constructor(
    private readonly apiKey: string,
    private readonly senderId: string,
  ) {}

  async send(toPhoneE164: string, message: string): Promise<SmsSendResult> {
    const recipient = toPhoneE164.replace(/^\+/, '');
    const res = await fetch('https://sms.arkesel.com/api/v2/sms/send', {
      method: 'POST',
      headers: {
        'api-key': this.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: this.senderId,
        message,
        recipients: [recipient],
      }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      status?: string;
      data?: Array<{ id?: string }>;
      message?: string;
    };
    if (!res.ok || body.status === 'error') {
      return {
        provider: 'arkesel',
        delivered: false,
        providerMessageId: null,
        error: body.message ?? res.statusText,
      };
    }
    return {
      provider: 'arkesel',
      delivered: true,
      providerMessageId: body.data?.[0]?.id ?? `arkesel_${Date.now()}`,
    };
  }
}

/**
 * Hubtel Ghana SMS API adapter.
 * Docs: POST https://smsc.hubtel.com/v1/messages/send
 * Uses HUBTEL_CLIENT_ID:HUBTEL_CLIENT_SECRET or SMS_PROVIDER_API_KEY (clientId:clientSecret).
 */
class HubtelSmsProvider implements SmsProvider {
  readonly name = 'hubtel' as const;

  constructor(
    private readonly basicCredentials: string,
    private readonly senderId: string,
  ) {}

  async send(toPhoneE164: string, message: string): Promise<SmsSendResult> {
    const authHeader = `Basic ${Buffer.from(this.basicCredentials, 'utf8').toString('base64')}`;
    const res = await fetch('https://smsc.hubtel.com/v1/messages/send', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        From: this.senderId,
        To: toPhoneE164.replace(/^\+/, ''),
        Content: message,
      }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      messageId?: string;
      status?: number;
      statusDescription?: string;
    };
    if (!res.ok) {
      return {
        provider: 'hubtel',
        delivered: false,
        providerMessageId: null,
        error: body.statusDescription ?? res.statusText,
      };
    }
    return {
      provider: 'hubtel',
      delivered: true,
      providerMessageId: body.messageId ?? `hubtel_${Date.now()}`,
    };
  }
}

class MockSmsProvider implements SmsProvider {
  readonly name = 'mock' as const;

  async send(_toPhoneE164: string, _message: string): Promise<SmsSendResult> {
    return {
      provider: 'mock',
      delivered: true,
      providerMessageId: `mock_sms_${Date.now()}`,
    };
  }
}

@Injectable()
export class SmsService {
  private readonly provider: SmsProvider;
  private readonly sentHistory: Array<{
    toPhoneMasked: string;
    provider: SmsProviderName;
    delivered: boolean;
    sentAtUtc: string;
  }> = [];

  constructor() {
    const providerName = (process.env.SMS_PROVIDER?.trim().toLowerCase() ?? 'mock') as SmsProviderName;
    const apiKey = process.env.SMS_PROVIDER_API_KEY?.trim() ?? '';
    const senderId = process.env.SMS_SENDER_ID?.trim() || 'Doorstep';

    if (providerName === 'arkesel' && apiKey) {
      this.provider = new ArkeselSmsProvider(apiKey, senderId);
    } else if (providerName === 'hubtel') {
      const hubtelCreds =
        apiKey ||
        (process.env.HUBTEL_CLIENT_ID && process.env.HUBTEL_CLIENT_SECRET
          ? `${process.env.HUBTEL_CLIENT_ID}:${process.env.HUBTEL_CLIENT_SECRET}`
          : '');
      this.provider = hubtelCreds
        ? new HubtelSmsProvider(hubtelCreds, senderId)
        : new MockSmsProvider();
    } else {
      this.provider = new MockSmsProvider();
    }
  }

  getProviderName(): SmsProviderName {
    return this.provider.name;
  }

  /**
   * Sends a transactional SMS without ever logging OTPs or full phone numbers.
   */
  async sendSms(toPhoneE164: string, message: string): Promise<SmsSendResult> {
    let result: SmsSendResult;
    try {
      result = await this.provider.send(toPhoneE164, message);
    } catch (err) {
      result = {
        provider: this.provider.name,
        delivered: false,
        providerMessageId: null,
        error: err instanceof Error ? err.message : 'Unknown SMS error',
      };
    }

    const masked = `${toPhoneE164.slice(0, 6)}****${toPhoneE164.slice(-2)}`;
    this.sentHistory.push({
      toPhoneMasked: masked,
      provider: result.provider,
      delivered: result.delivered,
      sentAtUtc: new Date().toISOString(),
    });
    return result;
  }

  getSentCount(): number {
    return this.sentHistory.length;
  }
}
