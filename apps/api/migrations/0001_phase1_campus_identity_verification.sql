-- Phase 1: Campus seed, identity, roles, Stepper verification, vendor onboarding & audit logs
-- Source of truth: docs/DOORSTEP_MASTER_PACK.md Part 3 Section 3

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

CREATE TABLE IF NOT EXISTS campuses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  city TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT 'GH',
  timezone TEXT NOT NULL DEFAULT 'Africa/Accra',
  status TEXT NOT NULL CHECK (status IN ('planned', 'pilot', 'live', 'paused')),
  operating_start TEXT NOT NULL DEFAULT '07:00',
  operating_end TEXT NOT NULL DEFAULT '23:00',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS zones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campus_id UUID NOT NULL REFERENCES campuses(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'inactive', 'paused')),
  center_point GEOGRAPHY(Point, 4326),
  needs_field_verification BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campus_id, code)
);

CREATE TABLE IF NOT EXISTS places (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campus_id UUID NOT NULL REFERENCES campuses(id),
  zone_id UUID NOT NULL REFERENCES zones(id),
  parent_place_id UUID REFERENCES places(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  aliases TEXT[] NOT NULL DEFAULT '{}',
  place_type TEXT NOT NULL CHECK (place_type IN (
    'hall', 'hostel', 'block', 'vendor_cluster', 'lecture_area',
    'library', 'gate', 'porter_lodge', 'market', 'other'
  )),
  public_meeting_point TEXT NOT NULL,
  access_notes TEXT,
  location GEOGRAPHY(Point, 4326),
  entrance_location GEOGRAPHY(Point, 4326),
  is_public_meetpoint BOOLEAN NOT NULL DEFAULT TRUE,
  needs_field_verification BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL CHECK (status IN ('active', 'inactive', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campus_id, code)
);

CREATE TABLE IF NOT EXISTS zone_prices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campus_id UUID NOT NULL REFERENCES campuses(id),
  from_zone_id UUID NOT NULL REFERENCES zones(id),
  to_zone_id UUID NOT NULL REFERENCES zones(id),
  base_fee_pesewas INTEGER NOT NULL CHECK (base_fee_pesewas >= 300),
  min_fee_pesewas INTEGER NOT NULL CHECK (min_fee_pesewas >= 300),
  max_fee_pesewas INTEGER NOT NULL CHECK (max_fee_pesewas >= min_fee_pesewas),
  effective_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  effective_to TIMESTAMPTZ,
  reason TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone_e164 TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE,
  full_name TEXT NOT NULL,
  preferred_name TEXT,
  campus_id UUID REFERENCES campuses(id),
  home_place_id UUID REFERENCES places(id),
  home_block TEXT,
  usual_public_meeting_point TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'restricted', 'suspended')),
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id),
  role TEXT NOT NULL CHECK (role IN (
    'recipient', 'stepper', 'vendor_owner', 'vendor_staff',
    'support', 'verification_reviewer', 'finance', 'operations_manager', 'super_admin'
  )),
  campus_id UUID REFERENCES campuses(id),
  granted_by UUID REFERENCES users(id),
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS devices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id),
  platform TEXT NOT NULL CHECK (platform IN ('android', 'ios', 'web')),
  push_token TEXT,
  app_version TEXT,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS stepper_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id),
  campus_id UUID NOT NULL REFERENCES campuses(id),
  verification_status TEXT NOT NULL DEFAULT 'not_started' CHECK (verification_status IN (
    'not_started', 'draft', 'submitted', 'in_review', 'approved',
    'more_evidence_required', 'rejected', 'expired', 'revoked'
  )),
  hall_or_hostel TEXT NOT NULL,
  block TEXT NOT NULL,
  transport_mode TEXT NOT NULL CHECK (transport_mode IN ('walking', 'bicycle')),
  trust_tier TEXT NOT NULL DEFAULT 'Probationary' CHECK (trust_tier IN (
    'Probationary', 'Verified', 'Trusted', 'Restricted', 'Suspended'
  )),
  max_item_value_pesewas INTEGER NOT NULL DEFAULT 10000,
  payout_momo_e164 TEXT NOT NULL,
  payout_momo_name TEXT NOT NULL,
  payout_momo_name_checked_at TIMESTAMPTZ,
  code_of_conduct_accepted_at TIMESTAMPTZ,
  training_quiz_score INTEGER,
  is_online BOOLEAN NOT NULL DEFAULT FALSE,
  last_location GEOGRAPHY(Point, 4326),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS verification_cases (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id),
  case_type TEXT NOT NULL CHECK (case_type IN ('stepper', 'vendor', 'pharmacy_vendor')),
  status TEXT NOT NULL CHECK (status IN (
    'draft', 'submitted', 'in_review', 'approved',
    'more_evidence_required', 'rejected', 'expired', 'revoked'
  )),
  student_id_number_hash TEXT,
  date_of_birth DATE,
  programme TEXT,
  level TEXT,
  reviewer_id UUID REFERENCES users(id),
  decision_reason TEXT,
  submitted_at TIMESTAMPTZ,
  decided_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS verification_documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  case_id UUID NOT NULL REFERENCES verification_cases(id),
  document_type TEXT NOT NULL CHECK (document_type IN (
    'student_id_front', 'student_id_back', 'selfie',
    'business_registration', 'food_hygiene_certificate', 'pharmacy_licence', 'shop_photo'
  )),
  object_key TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  retain_until TIMESTAMPTZ NOT NULL,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vendors (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campus_id UUID NOT NULL REFERENCES campuses(id),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'food', 'provisions', 'pharmacy', 'printing', 'laundry', 'stationery', 'toiletries', 'other_approved'
  )),
  pickup_place_id UUID REFERENCES places(id),
  pickup_landmark TEXT NOT NULL,
  order_phone_e164 TEXT NOT NULL,
  whatsapp_phone_e164 TEXT,
  product_momo_e164 TEXT NOT NULL,
  product_momo_name TEXT NOT NULL,
  opening_hours TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'in_review' CHECK (status IN (
    'invited', 'in_review', 'approved', 'more_evidence_required', 'rejected', 'paused', 'suspended'
  )),
  allows_medicine BOOLEAN NOT NULL DEFAULT FALSE,
  pharmacy_licence_number TEXT,
  superintendent_pharmacist TEXT,
  pharmacy_licence_expires_at TIMESTAMPTZ,
  sealed_packaging_agreed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vendor_users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vendor_id UUID NOT NULL REFERENCES vendors(id),
  user_id UUID NOT NULL REFERENCES users(id),
  role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'staff')),
  can_post_jobs BOOLEAN NOT NULL DEFAULT TRUE,
  view_earnings BOOLEAN NOT NULL DEFAULT FALSE,
  manage_staff BOOLEAN NOT NULL DEFAULT FALSE,
  invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  UNIQUE (vendor_id, user_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  before_json JSONB,
  after_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_places_campus_zone ON places(campus_id, zone_id);
CREATE INDEX IF NOT EXISTS idx_places_location ON places USING GIST(location);
CREATE INDEX IF NOT EXISTS idx_verification_cases_status ON verification_cases(status, created_at);
CREATE INDEX IF NOT EXISTS idx_verification_cases_id_hash ON verification_cases(student_id_number_hash);
CREATE INDEX IF NOT EXISTS idx_vendors_campus_status ON vendors(campus_id, status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON audit_logs(target_type, target_id, created_at);
