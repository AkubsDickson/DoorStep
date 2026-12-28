-- Phase 2: Pricing snapshots, jobs, append-only status events & recipient links
-- Source of truth: docs/DOORSTEP_MASTER_PACK.md Part 2 Sections 4-5 & Part 3 Section 3

CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  public_code TEXT UNIQUE NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  campus_id UUID NOT NULL REFERENCES campuses(id),
  vendor_id UUID NOT NULL REFERENCES vendors(id),
  created_by_user_id UUID NOT NULL REFERENCES users(id),
  recipient_first_name TEXT NOT NULL,
  recipient_phone_e164 TEXT NOT NULL,
  recipient_room_private TEXT,
  pickup_place_id UUID NOT NULL REFERENCES places(id),
  dropoff_place_id UUID NOT NULL REFERENCES places(id),
  dropoff_meeting_point TEXT NOT NULL,
  category TEXT NOT NULL,
  item_description TEXT NOT NULL,
  size_band TEXT NOT NULL CHECK (size_band IN ('small', 'medium', 'large')),
  value_band_ghs TEXT NOT NULL CHECK (value_band_ghs IN ('0_50', '51_100', '101_200', '201_300')),
  declared_value_max_pesewas INTEGER NOT NULL CHECK (declared_value_max_pesewas <= 30000),
  contains_medicine BOOLEAN NOT NULL DEFAULT FALSE,
  medicine_class TEXT NOT NULL DEFAULT 'none' CHECK (medicine_class IN ('none', 'sealed_otc')),
  ready_in_minutes INTEGER NOT NULL CHECK (ready_in_minutes IN (0, 10, 20, 30)),
  status TEXT NOT NULL CHECK (status IN (
    'DRAFT', 'AWAITING_RECIPIENT_PAYMENT', 'PAYMENT_FAILED', 'SEARCHING_STEPPER',
    'STEPPER_ASSIGNED', 'STEPPER_EN_ROUTE_PICKUP', 'AT_PICKUP', 'PICKED_UP',
    'EN_ROUTE_DROPOFF', 'AT_DROPOFF', 'DELIVERED', 'COMPLETED',
    'CANCELLED', 'DISPUTED', 'RETURNED_TO_VENDOR', 'EXPIRED_NO_STEPPER'
  )),
  distance_metres INTEGER NOT NULL CHECK (distance_metres >= 0),
  estimated_minutes INTEGER NOT NULL CHECK (estimated_minutes >= 1),
  pricing_snapshot_json JSONB NOT NULL,
  delivery_fee_pesewas INTEGER NOT NULL CHECK (delivery_fee_pesewas >= 300 AND delivery_fee_pesewas <= 1800),
  service_fee_pesewas INTEGER NOT NULL CHECK (service_fee_pesewas = 100),
  stepper_earning_pesewas INTEGER NOT NULL CHECK (stepper_earning_pesewas >= 285),
  doorstep_delivery_share_pesewas INTEGER NOT NULL CHECK (doorstep_delivery_share_pesewas >= 0),
  doorstep_gross_pesewas INTEGER NOT NULL CHECK (doorstep_gross_pesewas >= 100),
  recipient_total_pesewas INTEGER NOT NULL CHECK (recipient_total_pesewas = delivery_fee_pesewas + service_fee_pesewas),
  payment_expires_at TIMESTAMPTZ NOT NULL,
  payment_extended_once BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS job_status_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  from_status TEXT,
  to_status TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  reason TEXT NOT NULL,
  metadata_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recipient_links (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  public_code TEXT NOT NULL,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  last_opened_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jobs_campus_status ON jobs(campus_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_jobs_vendor_created ON jobs(vendor_id, created_at);
CREATE INDEX IF NOT EXISTS idx_job_status_events_job ON job_status_events(job_id, created_at);
CREATE INDEX IF NOT EXISTS idx_recipient_links_public_code ON recipient_links(public_code);
