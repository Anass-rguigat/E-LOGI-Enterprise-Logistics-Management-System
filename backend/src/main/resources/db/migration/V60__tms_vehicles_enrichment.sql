-- Professional fleet attributes for TMS vehicles.

ALTER TABLE tms_vehicles
    ADD COLUMN IF NOT EXISTS vehicle_type varchar(32) NOT NULL DEFAULT 'TRUCK',
    ADD COLUMN IF NOT EXISTS make varchar(80) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS model varchar(80) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS model_year int,
    ADD COLUMN IF NOT EXISTS vin varchar(64) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS color varchar(40) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS max_pallets int NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS fuel_type varchar(32) NOT NULL DEFAULT 'DIESEL',
    ADD COLUMN IF NOT EXISTS fuel_capacity_l numeric(10, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS odometer_km numeric(12, 1) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS operational_status varchar(32) NOT NULL DEFAULT 'AVAILABLE',
    ADD COLUMN IF NOT EXISTS home_location_id uuid REFERENCES tms_locations (id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS insurance_expiry date,
    ADD COLUMN IF NOT EXISTS registration_expiry date,
    ADD COLUMN IF NOT EXISTS last_service_at date,
    ADD COLUMN IF NOT EXISTS next_service_at date,
    ADD COLUMN IF NOT EXISTS gps_device_id varchar(80) NOT NULL DEFAULT '';

ALTER TABLE tms_vehicles DROP CONSTRAINT IF EXISTS tms_vehicles_type_chk;
ALTER TABLE tms_vehicles ADD CONSTRAINT tms_vehicles_type_chk CHECK (
    vehicle_type IN ('TRUCK', 'VAN', 'TRAILER', 'REEFER', 'TANKER', 'PICKUP', 'OTHER')
);

ALTER TABLE tms_vehicles DROP CONSTRAINT IF EXISTS tms_vehicles_fuel_chk;
ALTER TABLE tms_vehicles ADD CONSTRAINT tms_vehicles_fuel_chk CHECK (
    fuel_type IN ('DIESEL', 'PETROL', 'ELECTRIC', 'HYBRID', 'CNG', 'OTHER')
);

ALTER TABLE tms_vehicles DROP CONSTRAINT IF EXISTS tms_vehicles_ops_status_chk;
ALTER TABLE tms_vehicles ADD CONSTRAINT tms_vehicles_ops_status_chk CHECK (
    operational_status IN ('AVAILABLE', 'IN_USE', 'MAINTENANCE', 'OUT_OF_SERVICE')
);

ALTER TABLE tms_vehicles DROP CONSTRAINT IF EXISTS tms_vehicles_year_chk;
ALTER TABLE tms_vehicles ADD CONSTRAINT tms_vehicles_year_chk CHECK (
    model_year IS NULL OR (model_year >= 1980 AND model_year <= 2100)
);

ALTER TABLE tms_vehicles DROP CONSTRAINT IF EXISTS tms_vehicles_extra_capacity_chk;
ALTER TABLE tms_vehicles ADD CONSTRAINT tms_vehicles_extra_capacity_chk CHECK (
    max_pallets >= 0 AND fuel_capacity_l >= 0 AND odometer_km >= 0
);

CREATE INDEX IF NOT EXISTS tms_vehicles_ops_status_idx
    ON tms_vehicles (organisation_id, operational_status)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS tms_vehicles_home_loc_idx
    ON tms_vehicles (home_location_id)
    WHERE deleted_at IS NULL AND home_location_id IS NOT NULL;
