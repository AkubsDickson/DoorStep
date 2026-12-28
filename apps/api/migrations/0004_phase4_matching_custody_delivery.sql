-- Phase 4: Matching, offer waves, pickup/delivery proofs, location pings, masked chat & safety reports
-- Source of truth: docs/DOORSTEP_MASTER_PACK.md Part 2 Sections 4 & 8, Part 3 Sections 3, 5 & 9

CREATE TABLE IF NOT EXISTS job_offers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  stepper_user_id UUID NOT NULL REFERENCES users(id),
  wave_number INTEGER NOT NULL CHECK (wave_number >= 1),
  score NUMERIC(5,2) NOT NULL,
  distance_to_pickup_metres INTEGER NOT NULL,
  route_fit_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  response TEXT NOT NULL DEFAULT 'pending' CHECK (response IN ('pending', 'accepted', 'declined', 'withdrawn', 'expired')),
  decline_reason TEXT,
  offered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  responded_at TIMESTAMPTZ
);

-- Guarantees at most ONE Stepper can win a single job atomically
CREATE UNIQUE INDEX IF NOT EXISTS idx_job_offers_single_winner
  ON job_offers(job_id) WHERE response = 'accepted';

CREATE TABLE IF NOT EXISTS job_proofs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID UNIQUE NOT NULL REFERENCES jobs(id),
  pickup_code_hash TEXT NOT NULL,
  pickup_code_attempts_remaining INTEGER NOT NULL DEFAULT 5,
  pickup_photo_object_key TEXT,
  seal_number TEXT,
  pickup_confirmed_at TIMESTAMPTZ,
  delivery_otp_hash TEXT NOT NULL,
  delivery_otp_attempts_remaining INTEGER NOT NULL DEFAULT 5,
  dropoff_arrived_at TIMESTAMPTZ,
  delivery_confirmed_at TIMESTAMPTZ,
  override_by_admin_id UUID REFERENCES users(id),
  override_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS job_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  sender_user_id UUID NOT NULL REFERENCES users(id),
  sender_role TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS safety_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  reporter_user_id UUID NOT NULL REFERENCES users(id),
  report_type TEXT NOT NULL CHECK (report_type IN ('sos', 'harassment', 'room_entry_request', 'cash_demand', 'prohibited_item', 'accident', 'other')),
  details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_job_offers_stepper ON job_offers(stepper_user_id, response, expires_at);
CREATE INDEX IF NOT EXISTS idx_job_messages_job ON job_messages(job_id, created_at);
CREATE INDEX IF NOT EXISTS idx_safety_reports_job ON safety_reports(job_id, created_at);
