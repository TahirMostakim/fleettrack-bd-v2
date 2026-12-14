-- FleetTrack BD: PostgreSQL schema, one dealership internship MVP.
-- Run with npm run db:init. The unique indexes enforce critical business rules.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL, email text NOT NULL UNIQUE,
  phone text NOT NULL DEFAULT '', password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('dealer','customer')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS service_centers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL, address text NOT NULL, phone text NOT NULL,
  opening_hours text NOT NULL DEFAULT '',
  latitude numeric(10,7), longitude numeric(10,7),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  make text NOT NULL, model text NOT NULL, category text NOT NULL
    CHECK (category IN ('Car','Motorcycle','CNG','Truck','Bus')),
  year integer CHECK (year BETWEEN 1950 AND 2100),
  registration_number text UNIQUE,
  chassis_number text NOT NULL UNIQUE,
  engine_number text NOT NULL,
  mileage integer NOT NULL DEFAULT 0 CHECK (mileage >= 0),
  status text NOT NULL DEFAULT 'in_stock' CHECK (status IN ('in_stock','sold')),
  customer_id uuid REFERENCES users(id),
  service_interval_km integer CHECK (service_interval_km > 0),
  service_interval_months integer CHECK (service_interval_months > 0),
  last_service_date date, last_service_mileage integer CHECK (last_service_mileage >= 0),
  next_service_date date, next_service_mileage integer CHECK (next_service_mileage >= 0),
  cleaning_interval_days integer CHECK (cleaning_interval_days > 0),
  last_cleaned_at date,
  gps_device_id text,
  gps_consent boolean NOT NULL DEFAULT false,
  reported_missing boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sold_requires_customer CHECK (status <> 'sold' OR customer_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_vehicle_customer ON vehicles(customer_id);

CREATE TABLE IF NOT EXISTS sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL UNIQUE REFERENCES vehicles(id),
  customer_id uuid NOT NULL REFERENCES users(id),
  invoice_number text NOT NULL UNIQUE,
  sale_price numeric(14,2) NOT NULL CHECK (sale_price >= 0),
  sold_at date NOT NULL,
  delivered_at date,
  recorded_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS technicians (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL, phone text NOT NULL,
  center_id uuid NOT NULL REFERENCES service_centers(id),
  categories text[] NOT NULL DEFAULT ARRAY['Car']::text[],
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS service_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  center_id uuid NOT NULL REFERENCES service_centers(id),
  name text NOT NULL,
  category text NOT NULL,
  labour_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (labour_cost >= 0),
  parts_estimate numeric(12,2) NOT NULL DEFAULT 0 CHECK (parts_estimate >= 0)
);
CREATE TABLE IF NOT EXISTS service_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  customer_id uuid NOT NULL REFERENCES users(id),
  center_id uuid NOT NULL REFERENCES service_centers(id),
  service_type text NOT NULL,
  requested_date date NOT NULL,
  confirmed_date date,
  status text NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','confirmed','in_progress','completed','cancelled')),
  notes text NOT NULL DEFAULT '', final_charge numeric(12,2) CHECK (final_charge >= 0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_bookings_customer ON service_bookings(customer_id);
CREATE UNIQUE INDEX IF NOT EXISTS unique_active_vehicle_booking_day ON service_bookings(vehicle_id,requested_date) WHERE status NOT IN ('completed','cancelled');
CREATE TABLE IF NOT EXISTS roadside_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  customer_id uuid NOT NULL REFERENCES users(id),
  problem text NOT NULL, details text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  latitude numeric(10,7), longitude numeric(10,7),
  status text NOT NULL DEFAULT 'pending' CHECK(status IN
    ('pending','accepted','assigned','on_the_way','arrived','completed','cancelled')),
  technician_id uuid REFERENCES technicians(id),
  eta_minutes integer CHECK (eta_minutes > 0),
  estimated_charge numeric(12,2) CHECK(estimated_charge >= 0),
  labour_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK(labour_cost >= 0),
  parts_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK(parts_cost >= 0),
  travel_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK(travel_cost >= 0),
  service_performed text NOT NULL DEFAULT '',
  resolution_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
ALTER TABLE roadside_requests ADD COLUMN IF NOT EXISTS callback_phone text NOT NULL DEFAULT '';
-- A technician cannot be assigned to two simultaneous emergency jobs.
CREATE UNIQUE INDEX IF NOT EXISTS unique_active_technician
  ON roadside_requests(technician_id)
  WHERE technician_id IS NOT NULL AND status NOT IN ('completed','cancelled');
-- Prevent duplicate active cases for one vehicle, even under concurrent requests.
CREATE UNIQUE INDEX IF NOT EXISTS unique_active_vehicle_roadside
  ON roadside_requests(vehicle_id)
  WHERE status NOT IN ('completed','cancelled');
CREATE TABLE IF NOT EXISTS roadside_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES roadside_requests(id) ON DELETE CASCADE,
  from_status text, to_status text NOT NULL,
  changed_by uuid NOT NULL REFERENCES users(id),
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS service_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  booking_id uuid UNIQUE REFERENCES service_bookings(id),
  roadside_request_id uuid UNIQUE REFERENCES roadside_requests(id),
  completed_on date NOT NULL,
  mileage integer NOT NULL CHECK(mileage >= 0),
  service_type text NOT NULL,
  center_id uuid REFERENCES service_centers(id),
  cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (cost >= 0),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  document_type text NOT NULL,
  reference_number text NOT NULL DEFAULT '',
  expires_on date,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES users(id),
  event_key text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(recipient_id,event_key)
);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_id, created_at DESC);

-- Latest owner-shared phone location only; no journey history.
CREATE TABLE IF NOT EXISTS vehicle_checkins (
  vehicle_id uuid PRIMARY KEY REFERENCES vehicles(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES users(id),
  latitude double precision NOT NULL CHECK(latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK(longitude BETWEEN -180 AND 180),
  accuracy_m double precision NOT NULL CHECK(accuracy_m >= 0 AND accuracy_m <= 100000),
  shared_at timestamptz NOT NULL DEFAULT now()
);

-- Demo route identifiers are never actual GPS coordinates. Only local demo mode exposes them.
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS demo_route integer CHECK(demo_route BETWEEN 0 AND 17);
CREATE UNIQUE INDEX IF NOT EXISTS idx_demo_vehicle_route ON vehicles(demo_route) WHERE demo_route IS NOT NULL;

-- Workshop job card: a booking may have a checked-in vehicle, assigned mechanic and quality check.
ALTER TABLE technicians ADD COLUMN IF NOT EXISTS specialty text NOT NULL DEFAULT 'General maintenance';
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS technician_id uuid REFERENCES technicians(id);
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS checked_in_at timestamptz;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS intake_mileage integer CHECK(intake_mileage>=0);
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS started_at timestamptz;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS finished_at timestamptz;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS quality_checked boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS unique_active_workshop_mechanic ON service_bookings(technician_id)
  WHERE technician_id IS NOT NULL AND status NOT IN ('completed','cancelled');

ALTER TABLE technicians ADD COLUMN IF NOT EXISTS mobile_team boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS chat_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), customer_id uuid NOT NULL REFERENCES users(id),
 sender_id uuid NOT NULL REFERENCES users(id), body text NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_chat_customer ON chat_messages(customer_id,created_at DESC);
CREATE TABLE IF NOT EXISTS spare_parts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sku text NOT NULL UNIQUE, name text NOT NULL,
 category text NOT NULL, vehicle_types text[] NOT NULL, compatibility text NOT NULL DEFAULT '',
 price numeric(12,2) NOT NULL CHECK(price>=0), stock integer NOT NULL DEFAULT 0 CHECK(stock>=0),
 active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS part_orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), customer_id uuid NOT NULL REFERENCES users(id),
 part_id uuid NOT NULL REFERENCES spare_parts(id), quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 100),
 unit_price numeric(12,2) NOT NULL CHECK(unit_price>=0), part_name text NOT NULL,
 delivery_address text NOT NULL, contact_phone text NOT NULL, fitment_note text NOT NULL DEFAULT '',
 status text NOT NULL CHECK(status IN ('requested','preorder','confirmed','dispatched','delivered','cancelled')),
 stock_reserved boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_part_orders_owner ON part_orders(customer_id,created_at DESC);

ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS requested_mileage integer CHECK(requested_mileage>=0);
