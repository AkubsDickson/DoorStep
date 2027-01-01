-- Phase 7+ Production Hardening: Admin auth, MFA challenges, OTP/refresh tokens,
-- operational flags, pilot checklists/incidents/feedback, account deletion requests,
-- and durable state persistence across container restarts.

CREATE TABLE IF NOT EXISTS admin_users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  totp_secret TEXT NOT NULL,
  roles TEXT[] NOT NULL DEFAULT '{}',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_mfa_challenges (
  challenge_id UUID PRIMARY KEY,
  admin_user_id UUID NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  attempts_remaining INTEGER NOT NULL DEFAULT 5,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS otp_challenges (
  phone_e164 TEXT PRIMARY KEY,
  otp_hash TEXT NOT NULL,
  attempts_remaining INTEGER NOT NULL DEFAULT 5,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ops_flags (
  campus_code TEXT PRIMARY KEY,
  payments_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  rain_mode_active BOOLEAN NOT NULL DEFAULT FALSE,
  rain_mode_expires_at TIMESTAMPTZ,
  pharmacy_category_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  same_direction_batching_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  zone_north_pilot_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  zone_market_pilot_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  service_notice_banner TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pilot_checklists (
  entity_type TEXT NOT NULL CHECK (entity_type IN ('vendor', 'stepper')),
  entity_id TEXT NOT NULL,
  checklist_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (entity_type, entity_id)
);

CREATE TABLE IF NOT EXISTS pilot_incidents (
  id UUID PRIMARY KEY,
  severity TEXT NOT NULL CHECK (severity IN ('sev1_critical', 'sev2_high', 'sev3_medium', 'sev4_low')),
  category TEXT NOT NULL,
  summary TEXT NOT NULL,
  owner TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'mitigated', 'closed')),
  resolution_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pilot_feedback (
  id UUID PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('recipient', 'vendor', 'stepper')),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  testimonial_consent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS account_deletion_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'received_pending_retention_check',
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Durable JSONB backing store for domain aggregates synchronized on write & hydrated on boot
CREATE TABLE IF NOT EXISTS app_state_records (
  namespace TEXT NOT NULL,
  record_key TEXT NOT NULL,
  payload_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (namespace, record_key)
);

CREATE INDEX IF NOT EXISTS idx_admin_mfa_expires ON admin_mfa_challenges(expires_at);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_pilot_incidents_status ON pilot_incidents(status, created_at);
CREATE INDEX IF NOT EXISTS idx_app_state_namespace ON app_state_records(namespace);
