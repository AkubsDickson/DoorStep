import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export interface StoredPrivateObject {
  objectKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  contentPreviewBase64: string;
  createdAtUtc: string;
}

@Injectable()
export class StorageService {
  private readonly objects = new Map<string, StoredPrivateObject>();
  private readonly signingSecret: string;

  constructor() {
    this.signingSecret =
      process.env.OBJECT_STORAGE_SECRET_KEY ||
      process.env.RECIPIENT_LINK_SIGNING_SECRET ||
      randomBytes(32).toString('hex');
  }

  /**
   * Stores a private verification document under a non-public object key.
   * Never exposes a public URL.
   */
  putPrivateObject(input: {
    folder: 'stepper-verification' | 'vendor-verification';
    ownerId: string;
    documentType: string;
    mimeType: string;
    contentBase64: string;
  }): StoredPrivateObject {
    const buffer = Buffer.from(input.contentBase64, 'base64');
    const sha256 = createHash('sha256').update(buffer).digest('hex');
    const objectKey = `private/${input.folder}/${input.ownerId}/${input.documentType}-${sha256.slice(0, 12)}`;

    const record: StoredPrivateObject = {
      objectKey,
      mimeType: input.mimeType,
      sizeBytes: buffer.length,
      sha256,
      contentPreviewBase64: input.contentBase64,
      createdAtUtc: new Date().toISOString(),
    };
    this.objects.set(objectKey, record);
    return record;
  }

  /**
   * Generates a short-lived signed token (default 300 seconds = 5 minutes).
   */
  createSignedReadToken(objectKey: string, ttlSeconds = 300): {
    token: string;
    expiresAtUtc: string;
  } {
    if (!this.objects.has(objectKey)) {
      throw new NotFoundException('Private object not found.');
    }
    const expiresAtMs = Date.now() + ttlSeconds * 1000;
    const payload = Buffer.from(JSON.stringify({ key: objectKey, exp: expiresAtMs })).toString(
      'base64url',
    );
    const sig = createHmac('sha256', this.signingSecret).update(payload).digest('base64url');
    return {
      token: `${payload}.${sig}`,
      expiresAtUtc: new Date(expiresAtMs).toISOString(),
    };
  }

  /**
   * Verifies signature and expiry before returning private object metadata/bytes.
   */
  readWithSignedToken(token: string, nowMs = Date.now()): StoredPrivateObject {
    const parts = token.split('.');
    if (parts.length !== 2) {
      throw new ForbiddenException('Malformed signed document token.');
    }
    const [payload, sig] = parts;
    const expectedSig = createHmac('sha256', this.signingSecret).update(payload).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new ForbiddenException('Invalid signed document signature.');
    }

    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      key: string;
      exp: number;
    };
    if (nowMs > parsed.exp) {
      throw new ForbiddenException('Signed document link has expired.');
    }

    const obj = this.objects.get(parsed.key);
    if (!obj) {
      throw new NotFoundException('Private object not found.');
    }
    return obj;
  }
}
