export const APP_ENVIRONMENTS = ['local', 'development', 'staging', 'production'] as const;
export type AppEnvironment = (typeof APP_ENVIRONMENTS)[number];

export interface DoorstepEnvSummary {
  appEnv: AppEnvironment;
  appBaseUrl: string;
  databaseConfigured: boolean;
  redisConfigured: boolean;
  objectStorageConfigured: boolean;
  objectStorageBucket: string | null;
  paystackConfigured: boolean;
  hubtelConfigured: boolean;
  smsConfigured: boolean;
  whatsappConfigured: boolean;
  fcmConfigured: boolean;
  mapsConfigured: boolean;
  sentryConfigured: boolean;
}

export function parseAppEnvironment(raw?: string): AppEnvironment {
  if (raw && (APP_ENVIRONMENTS as readonly string[]).includes(raw)) {
    return raw as AppEnvironment;
  }
  return 'local';
}

/**
 * Summarises environment configuration without ever exposing secret values.
 */
export function inspectEnvironment(env: Record<string, string | undefined>): DoorstepEnvSummary {
  const appEnv = parseAppEnvironment(env.APP_ENV);
  return {
    appEnv,
    appBaseUrl: env.APP_BASE_URL || 'http://localhost:3001',
    databaseConfigured: Boolean(env.DATABASE_URL),
    redisConfigured: Boolean(env.REDIS_URL),
    objectStorageConfigured: Boolean(
      env.OBJECT_STORAGE_ENDPOINT &&
        env.OBJECT_STORAGE_BUCKET &&
        env.OBJECT_STORAGE_ACCESS_KEY &&
        env.OBJECT_STORAGE_SECRET_KEY,
    ),
    objectStorageBucket: env.OBJECT_STORAGE_BUCKET || null,
    paystackConfigured: Boolean(env.PAYSTACK_SECRET_KEY && env.PAYSTACK_WEBHOOK_SECRET),
    hubtelConfigured: Boolean(env.HUBTEL_CLIENT_ID && env.HUBTEL_CLIENT_SECRET),
    smsConfigured: Boolean(env.SMS_PROVIDER_API_KEY && env.SMS_SENDER_ID),
    whatsappConfigured: Boolean(env.WHATSAPP_PROVIDER_API_KEY),
    fcmConfigured: Boolean(env.FCM_SERVICE_ACCOUNT_JSON),
    mapsConfigured: Boolean(env.MAPS_PROVIDER_API_KEY),
    sentryConfigured: Boolean(env.SENTRY_DSN),
  };
}

/**
 * Validates that staging/production environments have critical secrets present.
 * Returns missing variable NAMES only.
 */
export function getMissingRequiredEnvVars(env: Record<string, string | undefined>): string[] {
  const appEnv = parseAppEnvironment(env.APP_ENV);
  if (appEnv === 'local' || appEnv === 'development') {
    return [];
  }
  const required = [
    'APP_BASE_URL',
    'DATABASE_URL',
    'REDIS_URL',
    'JWT_ACCESS_SECRET',
    'JWT_REFRESH_SECRET',
    'RECIPIENT_LINK_SIGNING_SECRET',
    'OBJECT_STORAGE_ENDPOINT',
    'OBJECT_STORAGE_BUCKET',
    'OBJECT_STORAGE_ACCESS_KEY',
    'OBJECT_STORAGE_SECRET_KEY',
  ];
  return required.filter((key) => !env[key] || env[key]?.trim() === '');
}
