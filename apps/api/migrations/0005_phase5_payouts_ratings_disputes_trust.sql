-- Phase 5: Aggregated payouts, ratings, consented testimonials, disputes, strikes & guarantee pool
-- Source of truth: docs/DOORSTEP_MASTER_PACK.md Part 2 Sections 6 & 9, Part 3 Sections 3 & 8

CREATE TABLE IF NOT EXISTS payout_batches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  batch_mode TEXT NOT NULL CHECK (batch_mode IN ('manual', 'daily_2000', 'monday_sweep')),
  total_amount_pesewas INTEGER NOT NULL CHECK (total_amount_pesewas > 0),
  payout_count INTEGER NOT NULL CHECK (payout_count > 0),
  status TEXT NOT NULL CHECK (status IN ('queued', 'sent', 'reconciled', 'partial_failure')),
  initiated_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payouts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  batch_id UUID REFERENCES payout_batches(id),
  stepper_user_id UUID NOT NULL REFERENCES users(id),
  idempotency_key TEXT UNIQUE NOT NULL,
  destination_momo_e164 TEXT NOT NULL,
  amount_pesewas INTEGER NOT NULL CHECK (amount_pesewas > 0),
  status TEXT NOT NULL CHECK (status IN ('QUEUED', 'SENT', 'CONFIRMED', 'FAILED')),
  provider_reference TEXT UNIQUE,
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ratings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  rater_user_id UUID NOT NULL REFERENCES users(id),
  target_type TEXT NOT NULL CHECK (target_type IN ('stepper', 'vendor', 'recipient')),
  target_id UUID NOT NULL,
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  tags TEXT[] NOT NULL DEFAULT '{}',
  comment TEXT CHECK (char_length(comment) <= 280),
  testimonial_consent BOOLEAN NOT NULL DEFAULT FALSE,
  testimonial_status TEXT NOT NULL DEFAULT 'not_consented' CHECK (
    testimonial_status IN ('not_consented', 'pending_moderation', 'approved', 'rejected', 'withdrawn')
  ),
  testimonial_consented_at TIMESTAMPTZ,
  testimonial_withdrawn_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (job_id, rater_user_id, target_type)
);

CREATE TABLE IF NOT EXISTS disputes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  opened_by_user_id UUID NOT NULL REFERENCES users(id),
  category TEXT NOT NULL CHECK (category IN (
    'damaged', 'missing_item', 'late', 'no_show', 'wrong_dropoff', 'harassment_safety', 'medicine_concern'
  )),
  description TEXT NOT NULL,
  evidence_keys TEXT[] NOT NULL DEFAULT '{}',
  sla_minutes INTEGER NOT NULL,
  earnings_held_pesewas INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('open', 'resolved', 'appealed')),
  resolution_outcome TEXT,
  resolution_reason TEXT,
  guarantee_pool_payout_pesewas INTEGER NOT NULL DEFAULT 0,
  resolved_by_user_id UUID REFERENCES users(id),
  appeal_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS strikes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stepper_user_id UUID NOT NULL REFERENCES users(id),
  severity TEXT NOT NULL CHECK (severity IN ('minor', 'serious')),
  reason TEXT NOT NULL,
  issued_by_user_id TEXT NOT NULL,
  appeal_status TEXT NOT NULL DEFAULT 'none' CHECK (appeal_status IN ('none', 'submitted', 'upheld', 'overturned')),
  appeal_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payouts_stepper ON payouts(stepper_user_id, status);
CREATE INDEX IF NOT EXISTS idx_ratings_target ON ratings(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_disputes_job ON disputes(job_id, status);
CREATE INDEX IF NOT EXISTS idx_strikes_stepper ON strikes(stepper_user_id, created_at);
