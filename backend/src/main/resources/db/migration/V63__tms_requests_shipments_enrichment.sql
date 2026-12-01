-- Professional attributes for TMS transport requests and shipments.

ALTER TABLE tms_transport_requests
    ADD COLUMN IF NOT EXISTS mode_id uuid REFERENCES tms_transport_modes (id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS service_type varchar(32) NOT NULL DEFAULT 'STANDARD',
    ADD COLUMN IF NOT EXISTS cargo_description text NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS estimated_weight_kg numeric(14, 3) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS estimated_volume_m3 numeric(14, 3) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS estimated_packages int NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS pallet_count int NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS hazmat boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS temperature_controlled boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS customer_name varchar(200) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS contact_name varchar(200) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS contact_phone varchar(64) NOT NULL DEFAULT '';

ALTER TABLE tms_transport_requests DROP CONSTRAINT IF EXISTS tms_requests_service_type_chk;
ALTER TABLE tms_transport_requests ADD CONSTRAINT tms_requests_service_type_chk CHECK (
    service_type IN ('STANDARD', 'EXPRESS', 'SAME_DAY', 'SCHEDULED')
);

ALTER TABLE tms_transport_requests DROP CONSTRAINT IF EXISTS tms_requests_estimates_chk;
ALTER TABLE tms_transport_requests ADD CONSTRAINT tms_requests_estimates_chk CHECK (
    estimated_weight_kg >= 0
    AND estimated_volume_m3 >= 0
    AND estimated_packages >= 0
    AND pallet_count >= 0
);

CREATE INDEX IF NOT EXISTS tms_requests_mode_idx
    ON tms_transport_requests (mode_id)
    WHERE deleted_at IS NULL AND mode_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS tms_requests_service_idx
    ON tms_transport_requests (organisation_id, service_type)
    WHERE deleted_at IS NULL;

ALTER TABLE tms_shipments
    ADD COLUMN IF NOT EXISTS mode_id uuid REFERENCES tms_transport_modes (id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS service_type varchar(32) NOT NULL DEFAULT 'STANDARD',
    ADD COLUMN IF NOT EXISTS cargo_description text NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS pallet_count int NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS hazmat boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS temperature_min_c numeric(6, 2),
    ADD COLUMN IF NOT EXISTS temperature_max_c numeric(6, 2),
    ADD COLUMN IF NOT EXISTS customer_reference varchar(128) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS special_instructions text NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS pickup_window_start timestamptz,
    ADD COLUMN IF NOT EXISTS pickup_window_end timestamptz,
    ADD COLUMN IF NOT EXISTS delivery_window_start timestamptz,
    ADD COLUMN IF NOT EXISTS delivery_window_end timestamptz,
    ADD COLUMN IF NOT EXISTS declared_value numeric(14, 2) NOT NULL DEFAULT 0;

ALTER TABLE tms_shipments DROP CONSTRAINT IF EXISTS tms_shipments_service_type_chk;
ALTER TABLE tms_shipments ADD CONSTRAINT tms_shipments_service_type_chk CHECK (
    service_type IN ('STANDARD', 'EXPRESS', 'SAME_DAY', 'SCHEDULED')
);

ALTER TABLE tms_shipments DROP CONSTRAINT IF EXISTS tms_shipments_extra_qty_chk;
ALTER TABLE tms_shipments ADD CONSTRAINT tms_shipments_extra_qty_chk CHECK (
    pallet_count >= 0 AND declared_value >= 0
);

CREATE INDEX IF NOT EXISTS tms_shipments_mode_idx
    ON tms_shipments (mode_id)
    WHERE deleted_at IS NULL AND mode_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS tms_shipments_service_idx
    ON tms_shipments (organisation_id, service_type)
    WHERE deleted_at IS NULL;
