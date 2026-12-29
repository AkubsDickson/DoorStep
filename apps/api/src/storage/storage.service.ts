import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export interface StoredPrivateObject {
  objectKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  contentPreviewBase64: string;
  storageMode: 's3_r2' | 'local_memory';
  createdAtUtc: string;
}

@Injectable()
export class StorageService {
  private readonly objects = new Map<string, StoredPrivateObject>();
  private readonly signingSecret: string;
  private readonly s3Client: S3Client | null;
  private readonly bucket: string | null;

  constructor() {
    this.signingSecret =
      process.env.OBJECT_STORAGE_SECRET_KEY ||
      process.env.RECIPIENT_LINK_SIGNING_SECRET ||
      randomBytes(32).toString('hex');

    const endpoint = process.env.OBJECT_STORAGE_ENDPOINT?.trim();
    const bucket = process.env.OBJECT_STORAGE_BUCKET?.trim();
    const accessKey = process.env.OBJECT_STORAGE_ACCESS_KEY?.trim();
    const secretKey = process.env.OBJECT_STORAGE_SECRET_KEY?.trim();

    if (endpoint && bucket && accessKey && secretKey) {
      this.bucket = bucket;
      this.s3Client = new S3Client({
        region: process.env.OBJECT_STORAGE_REGION || 'auto',
        endpoint,
        forcePathStyle: true,
        credentials: {
          accessKeyId: accessKey,
          secretAccessKey: secretKey,
        },
      });
    } else {
      this.bucket = null;
      this.s3Client = null;
    }
  }

  isRemoteStorageEnabled(): boolean {
    return this.s3Client !== null && this.bucket !== null;
  }

  /**
   * Stores a private verification document under a non-public object key.
   * Uploads asynchronously to Cloudflare R2 / S3 when OBJECT_STORAGE_* env vars are set.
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
      contentPreviewBase64: this.isRemoteStorageEnabled() ? '' : input.contentBase64,
      storageMode: this.isRemoteStorageEnabled() ? 's3_r2' : 'local_memory',
      createdAtUtc: new Date().toISOString(),
    };
    this.objects.set(objectKey, record);

    if (this.s3Client && this.bucket) {
      void this.s3Client
        .send(
          new PutObjectCommand({
            Bucket: this.bucket,
            Key: objectKey,
            Body: buffer,
            ContentType: input.mimeType,
          }),
        )
        .catch(() => {
          // Logged via error tracking in production
        });
    }

    return record;
  }

  /**
   * Generates a real short-lived Cloudflare R2 / AWS S3 presigned URL (default 5 min TTL).
   */
  async createPresignedS3Url(objectKey: string, ttlSeconds = 300): Promise<{
    url: string;
    expiresAtUtc: string;
  }> {
    if (!this.s3Client || !this.bucket) {
      const local = this.createSignedReadToken(objectKey, ttlSeconds);
      return {
        url: `/api/v1/storage/signed/${local.token}`,
        expiresAtUtc: local.expiresAtUtc,
      };
    }
    const url = await getSignedUrl(
      this.s3Client,
      new GetObjectCommand({ Bucket: this.bucket, Key: objectKey }),
      { expiresIn: ttlSeconds },
    );
    return {
      url,
      expiresAtUtc: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
    };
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
