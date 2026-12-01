-- Fuel records, consumption tracking, and abnormal alerts.

ALTER TABLE tms_vehicles
    ADD COLUMN IF NOT EXISTS expected_consumption_l_per_100km numeric(8, 2) NOT NULL DEFAULT 28;

ALTER TABLE tms_vehicles DROP CONSTRAINT IF EXISTS tms_vehicles_expected_fuel_chk;
ALTER TABLE tms_vehicles ADD CONSTRAINT tms_vehicles_expected_fuel_chk CHECK (
    expected_consumption_l_per_100km >= 0
);

CREATE TABLE IF NOT EXISTS tms_fuel_records (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    vehicle_id uuid NOT NULL REFERENCES tms_vehicles (id),
    driver_id uuid REFERENCES tms_drivers (id) ON DELETE SET NULL,
    fueled_at timestamptz NOT NULL,
    quantity_l numeric(12, 3) NOT NULL,
    unit_price numeric(12, 4) NOT NULL DEFAULT 0,
    total_cost numeric(14, 2) NOT NULL DEFAULT 0,
    currency varchar(8) NOT NULL DEFAULT 'MAD',
    odometer_km numeric(12, 1) NOT NULL,
    fuel_type varchar(32) NOT NULL DEFAULT 'DIESEL',
    station_name varchar(200) NOT NULL DEFAULT '',
    full_tank boolean NOT NULL DEFAULT true,
    previous_odometer_km numeric(12, 1),
    distance_since_prev_km numeric(12, 1),
    consumption_l_per_100km numeric(10, 3),
    expected_l_per_100km numeric(10, 3),
    abnormal boolean NOT NULL DEFAULT false,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

ALTER TABLE tms_fuel_records DROP CONSTRAINT IF EXISTS tms_fuel_quantity_chk;
ALTER TABLE tms_fuel_records ADD CONSTRAINT tms_fuel_quantity_chk CHECK (quantity_l > 0);

ALTER TABLE tms_fuel_records DROP CONSTRAINT IF EXISTS tms_fuel_odometer_chk;
ALTER TABLE tms_fuel_records ADD CONSTRAINT tms_fuel_odometer_chk CHECK (odometer_km >= 0);

ALTER TABLE tms_fuel_records DROP CONSTRAINT IF EXISTS tms_fuel_type_chk;
ALTER TABLE tms_fuel_records ADD CONSTRAINT tms_fuel_type_chk CHECK (
    fuel_type IN ('DIESEL', 'PETROL', 'ELECTRIC', 'HYBRID', 'CNG', 'OTHER')
);

CREATE INDEX IF NOT EXISTS tms_fuel_org_fueled_idx
    ON tms_fuel_records (organisation_id, fueled_at DESC)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS tms_fuel_vehicle_odo_idx
    ON tms_fuel_records (vehicle_id, odometer_km DESC)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS tms_fuel_abnormal_idx
    ON tms_fuel_records (organisation_id, fueled_at DESC)
    WHERE deleted_at IS NULL AND abnormal = true;
