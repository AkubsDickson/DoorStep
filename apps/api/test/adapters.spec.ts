import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DatabaseService } from '../src/database/database.service';
import { PaystackPaymentProvider } from '../src/payments/payment-provider';
import { StorageService } from '../src/storage/storage.service';

describe('Live Infrastructure Adapters (PostgreSQL, Cloudflare R2/S3, Paystack)', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('discovers all 5 SQL migrations in deterministic order', () => {
    const db = new DatabaseService();
    const files = db.listMigrationFiles(join(__dirname, '..', 'migrations'));
    expect(files).toEqual([
      '0001_phase1_campus_identity_verification.sql',
      '0002_phase2_jobs_pricing_recipient_links.sql',
      '0003_phase3_payments_ledger.sql',
      '0004_phase4_matching_custody_delivery.sql',
      '0005_phase5_payouts_ratings_disputes_trust.sql',
      '0006_persistence_and_admin_auth.sql',
    ]);
  });

  it('detects Cloudflare R2 / S3 configuration and builds presigned URLs', async () => {
    process.env.OBJECT_STORAGE_ENDPOINT = 'https://example-account.r2.cloudflarestorage.com';
    process.env.OBJECT_STORAGE_BUCKET = 'doorstep-staging-private';
    process.env.OBJECT_STORAGE_ACCESS_KEY = 'r2_test_access_key';
    process.env.OBJECT_STORAGE_SECRET_KEY = 'r2_test_secret_key';

    const storage = new StorageService();
    expect(storage.isRemoteStorageEnabled()).toBe(true);

    const signed = await storage.createPresignedS3Url('private/stepper-verification/u1/id-abc', 300);
    expect(signed.url).toContain('r2.cloudflarestorage.com');
    expect(signed.url).toContain('X-Amz-Signature=');
  });

  it('calls Paystack GHS Mobile Money API when test/live secret key is configured', async () => {
    process.env.PAYSTACK_SECRET_KEY = 'unit_test_paystack_secret_key_12345';

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      statusText: 'OK',
      json: async () => ({
        status: true,
        data: {
          authorization_url: 'https://checkout.paystack.com/test123',
          reference: 'ds_test_ref',
        },
      }),
    } as Response);

    const provider = new PaystackPaymentProvider();
    expect(provider.isLiveApiConfigured()).toBe(true);

    const result = await provider.initialiseMoMoCollection({
      reference: 'ds_test_ref',
      amountPesewas: 700,
      currency: 'GHS',
      payerPhoneE164: '+233247778899',
      callbackUrl: 'https://vendor.doorstep.gh/track/DS-123',
    });

    expect(result.mode).toBe('live_api');
    expect(result.authorizationUrl).toBe('https://checkout.paystack.com/test123');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [, init] = fetchSpy.mock.calls[0];
    const sentBody = JSON.parse(String(init?.body));
    expect(sentBody.amount).toBe(700);
    expect(sentBody.currency).toBe('GHS');
    expect(sentBody.channels).toEqual(['mobile_money']);
  });
});
