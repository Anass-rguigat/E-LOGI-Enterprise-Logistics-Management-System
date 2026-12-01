-- Professional fleet attributes for TMS drivers.

ALTER TABLE tms_drivers
    ADD COLUMN IF NOT EXISTS email varchar(200) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS license_class varchar(32) NOT NULL DEFAULT 'B',
    ADD COLUMN IF NOT EXISTS license_expiry date,
    ADD COLUMN IF NOT EXISTS medical_expiry date,
    ADD COLUMN IF NOT EXISTS date_of_birth date,
    ADD COLUMN IF NOT EXISTS hired_at date,
    ADD COLUMN IF NOT EXISTS emergency_contact_name varchar(200) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS emergency_contact_phone varchar(64) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS home_location_id uuid REFERENCES tms_locations (id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS operational_status varchar(32) NOT NULL DEFAULT 'AVAILABLE';

ALTER TABLE tms_drivers DROP CONSTRAINT IF EXISTS tms_drivers_license_class_chk;
ALTER TABLE tms_drivers ADD CONSTRAINT tms_drivers_license_class_chk CHECK (
    license_class IN ('A', 'B', 'BE', 'C', 'CE', 'D', 'DE', 'OTHER')
);

ALTER TABLE tms_drivers DROP CONSTRAINT IF EXISTS tms_drivers_ops_status_chk;
ALTER TABLE tms_drivers ADD CONSTRAINT tms_drivers_ops_status_chk CHECK (
    operational_status IN ('AVAILABLE', 'ON_TRIP', 'OFF_DUTY', 'SUSPENDED', 'OUT_OF_SERVICE')
);

CREATE INDEX IF NOT EXISTS tms_drivers_ops_status_idx
    ON tms_drivers (organisation_id, operational_status)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS tms_drivers_home_loc_idx
    ON tms_drivers (home_location_id)
    WHERE deleted_at IS NULL AND home_location_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS tms_drivers_license_expiry_idx
    ON tms_drivers (organisation_id, license_expiry)
    WHERE deleted_at IS NULL AND license_expiry IS NOT NULL;
