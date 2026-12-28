-- Phase 3: Payments, raw webhook events, immutable double-entry ledger, refunds & finance exceptions
-- Source of truth: docs/DOORSTEP_MASTER_PACK.md Part 2 Section 6 & Part 3 Section 8

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  payer_phone_e164 TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('paystack', 'hubtel')),
  provider_reference TEXT UNIQUE NOT NULL,
  provider_transaction_id TEXT,
  channel TEXT NOT NULL DEFAULT 'mobile_money',
  amount_pesewas INTEGER NOT NULL CHECK (amount_pesewas > 0),
  currency TEXT NOT NULL DEFAULT 'GHS',
  status TEXT NOT NULL CHECK (status IN ('initialized', 'confirmed', 'failed', 'refunded')),
  idempotency_key TEXT UNIQUE NOT NULL,
  initiated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_webhook_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider TEXT NOT NULL CHECK (provider IN ('paystack', 'hubtel')),
  provider_event_id TEXT UNIQUE NOT NULL,
  provider_reference TEXT NOT NULL,
  payload_sha256 TEXT NOT NULL,
  raw_payload_json JSONB NOT NULL,
  signature_verified BOOLEAN NOT NULL,
  processing_status TEXT NOT NULL CHECK (processing_status IN ('processed', 'duplicate_ignored', 'exception_flagged')),
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Immutable ledger: NEVER UPDATE OR DELETE rows; corrections use reversing entries.
CREATE TABLE IF NOT EXISTS ledger_entries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  journal_id UUID NOT NULL,
  job_id UUID NOT NULL REFERENCES jobs(id),
  payment_id UUID REFERENCES payments(id),
  account_type TEXT NOT NULL CHECK (account_type IN (
    'recipient_payment', 'stepper_payable', 'doorstep_revenue', 'service_fee_revenue',
    'refund_payable', 'provider_fee_expense', 'provider_fee_payable', 'guarantee_pool', 'adjustment'
  )),
  direction TEXT NOT NULL CHECK (direction IN ('debit', 'credit')),
  amount_pesewas INTEGER NOT NULL CHECK (amount_pesewas > 0),
  status TEXT NOT NULL CHECK (status IN ('pending', 'available', 'paid', 'reversed')),
  reference TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS refunds (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  payment_id UUID NOT NULL REFERENCES payments(id),
  amount_pesewas INTEGER NOT NULL CHECK (amount_pesewas > 0),
  reason_code TEXT NOT NULL,
  reason_detail TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'submitted', 'confirmed', 'failed')),
  provider_refund_reference TEXT,
  approved_by_user_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_exceptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID REFERENCES jobs(id),
  provider_reference TEXT NOT NULL,
  exception_type TEXT NOT NULL CHECK (exception_type IN (
    'WRONG_AMOUNT', 'WRONG_CURRENCY', 'PAID_AFTER_CANCEL', 'PAID_AFTER_EXPIRY', 'UNKNOWN_REFERENCE'
  )),
  expected_amount_pesewas INTEGER,
  received_amount_pesewas INTEGER,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_job ON payments(job_id);
CREATE INDEX IF NOT EXISTS idx_ledger_job ON ledger_entries(job_id, created_at);
CREATE INDEX IF NOT EXISTS idx_refunds_job ON refunds(job_id);
CREATE INDEX IF NOT EXISTS idx_payment_exceptions_status ON payment_exceptions(status, created_at);
