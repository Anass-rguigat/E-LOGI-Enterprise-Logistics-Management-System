-- Professional attributes for TMS trips.

ALTER TABLE tms_trips
    ADD COLUMN IF NOT EXISTS priority varchar(16) NOT NULL DEFAULT 'NORMAL',
    ADD COLUMN IF NOT EXISTS service_type varchar(32) NOT NULL DEFAULT 'STANDARD',
    ADD COLUMN IF NOT EXISTS external_reference varchar(128) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS planned_loading_at timestamptz,
    ADD COLUMN IF NOT EXISTS planned_unload_at timestamptz,
    ADD COLUMN IF NOT EXISTS odometer_start_km numeric(14, 1),
    ADD COLUMN IF NOT EXISTS odometer_end_km numeric(14, 1),
    ADD COLUMN IF NOT EXISTS actual_distance_km numeric(12, 3),
    ADD COLUMN IF NOT EXISTS total_weight_kg numeric(14, 3) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS total_volume_m3 numeric(14, 3) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS estimated_cost numeric(14, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS co2_kg_estimated numeric(14, 3) NOT NULL DEFAULT 0;

ALTER TABLE tms_trips DROP CONSTRAINT IF EXISTS tms_trips_priority_chk;
ALTER TABLE tms_trips ADD CONSTRAINT tms_trips_priority_chk CHECK (
    priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')
);

ALTER TABLE tms_trips DROP CONSTRAINT IF EXISTS tms_trips_service_type_chk;
ALTER TABLE tms_trips ADD CONSTRAINT tms_trips_service_type_chk CHECK (
    service_type IN ('STANDARD', 'EXPRESS', 'SAME_DAY', 'SCHEDULED')
);

ALTER TABLE tms_trips DROP CONSTRAINT IF EXISTS tms_trips_qty_chk;
ALTER TABLE tms_trips ADD CONSTRAINT tms_trips_qty_chk CHECK (
    total_weight_kg >= 0
    AND total_volume_m3 >= 0
    AND estimated_cost >= 0
    AND co2_kg_estimated >= 0
);

CREATE INDEX IF NOT EXISTS tms_trips_priority_idx
    ON tms_trips (organisation_id, priority)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS tms_trips_service_idx
    ON tms_trips (organisation_id, service_type)
    WHERE deleted_at IS NULL;
