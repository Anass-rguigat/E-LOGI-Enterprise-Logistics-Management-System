-- Loading & dispatch: plans, lines, scans, discrepancies, unload, returns.

CREATE TABLE IF NOT EXISTS tms_loading_plans (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    number varchar(32) NOT NULL,
    trip_id uuid NOT NULL REFERENCES tms_trips (id),
    vehicle_id uuid REFERENCES tms_vehicles (id),
    status varchar(32) NOT NULL DEFAULT 'DRAFT',
    priority varchar(16) NOT NULL DEFAULT 'NORMAL',
    zone_code varchar(64) NOT NULL DEFAULT '',
    zone_name varchar(200) NOT NULL DEFAULT '',
    assigned_to_user_id uuid,
    assigned_to_name varchar(200) NOT NULL DEFAULT '',
    planned_start_at timestamptz,
    planned_end_at timestamptz,
    started_at timestamptz,
    validated_at timestamptz,
    validated_by uuid,
    authorized_at timestamptz,
    authorized_by uuid,
    departed_at timestamptz,
    arrived_at timestamptz,
    unloaded_at timestamptz,
    planned_weight_kg numeric(14, 3) NOT NULL DEFAULT 0,
    planned_volume_m3 numeric(14, 3) NOT NULL DEFAULT 0,
    planned_packages int NOT NULL DEFAULT 0,
    planned_pallets int NOT NULL DEFAULT 0,
    loaded_weight_kg numeric(14, 3) NOT NULL DEFAULT 0,
    loaded_volume_m3 numeric(14, 3) NOT NULL DEFAULT 0,
    loaded_packages int NOT NULL DEFAULT 0,
    loaded_pallets int NOT NULL DEFAULT 0,
    vehicle_max_weight_kg numeric(14, 3),
    vehicle_max_volume_m3 numeric(14, 3),
    vehicle_max_pallets int,
    capacity_ok boolean NOT NULL DEFAULT true,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    CONSTRAINT tms_loading_plans_number_uq UNIQUE (number)
);

ALTER TABLE tms_loading_plans DROP CONSTRAINT IF EXISTS tms_loading_plan_status_chk;
ALTER TABLE tms_loading_plans ADD CONSTRAINT tms_loading_plan_status_chk CHECK (
    status IN ('DRAFT', 'READY', 'IN_PROGRESS', 'VALIDATED', 'AUTHORIZED', 'DEPARTED', 'CANCELLED')
);

ALTER TABLE tms_loading_plans DROP CONSTRAINT IF EXISTS tms_loading_plan_priority_chk;
ALTER TABLE tms_loading_plans ADD CONSTRAINT tms_loading_plan_priority_chk CHECK (
    priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')
);

CREATE UNIQUE INDEX IF NOT EXISTS tms_loading_plans_trip_active_uq
    ON tms_loading_plans (trip_id)
    WHERE deleted_at IS NULL AND status <> 'CANCELLED';

CREATE INDEX IF NOT EXISTS tms_loading_plans_org_idx
    ON tms_loading_plans (organisation_id, created_at DESC)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS tms_loading_plans_vehicle_idx
    ON tms_loading_plans (vehicle_id, created_at DESC)
    WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS tms_loading_plan_lines (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    plan_id uuid NOT NULL REFERENCES tms_loading_plans (id) ON DELETE CASCADE,
    shipment_id uuid NOT NULL REFERENCES tms_shipments (id),
    shipment_number varchar(32) NOT NULL DEFAULT '',
    barcode varchar(128) NOT NULL DEFAULT '',
    load_sequence int NOT NULL DEFAULT 1,
    load_priority varchar(16) NOT NULL DEFAULT 'NORMAL',
    line_status varchar(32) NOT NULL DEFAULT 'PENDING',
    planned_packages int NOT NULL DEFAULT 0,
    planned_pallets int NOT NULL DEFAULT 0,
    planned_weight_kg numeric(14, 3) NOT NULL DEFAULT 0,
    planned_volume_m3 numeric(14, 3) NOT NULL DEFAULT 0,
    loaded_packages int NOT NULL DEFAULT 0,
    loaded_pallets int NOT NULL DEFAULT 0,
    loaded_weight_kg numeric(14, 3) NOT NULL DEFAULT 0,
    loaded_volume_m3 numeric(14, 3) NOT NULL DEFAULT 0,
    confirmed_at timestamptz,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    CONSTRAINT tms_loading_line_plan_shipment_uq UNIQUE (plan_id, shipment_id)
);

ALTER TABLE tms_loading_plan_lines DROP CONSTRAINT IF EXISTS tms_loading_line_status_chk;
ALTER TABLE tms_loading_plan_lines ADD CONSTRAINT tms_loading_line_status_chk CHECK (
    line_status IN ('PENDING', 'PREPARED', 'LOADING', 'LOADED', 'MISSING', 'DISCREPANCY')
);

ALTER TABLE tms_loading_plan_lines DROP CONSTRAINT IF EXISTS tms_loading_line_priority_chk;
ALTER TABLE tms_loading_plan_lines ADD CONSTRAINT tms_loading_line_priority_chk CHECK (
    load_priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')
);

CREATE INDEX IF NOT EXISTS tms_loading_lines_plan_idx
    ON tms_loading_plan_lines (plan_id, load_sequence)
    WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS tms_loading_scans (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    plan_id uuid NOT NULL REFERENCES tms_loading_plans (id) ON DELETE CASCADE,
    line_id uuid REFERENCES tms_loading_plan_lines (id) ON DELETE SET NULL,
    barcode varchar(128) NOT NULL,
    scanned_qty int NOT NULL DEFAULT 1,
    result varchar(32) NOT NULL DEFAULT 'OK',
    scanned_by uuid,
    scanned_at timestamptz NOT NULL DEFAULT now(),
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE tms_loading_scans DROP CONSTRAINT IF EXISTS tms_loading_scan_result_chk;
ALTER TABLE tms_loading_scans ADD CONSTRAINT tms_loading_scan_result_chk CHECK (
    result IN ('OK', 'UNKNOWN', 'OVER', 'SHORT', 'WRONG')
);

CREATE INDEX IF NOT EXISTS tms_loading_scans_plan_idx
    ON tms_loading_scans (plan_id, scanned_at DESC);

CREATE TABLE IF NOT EXISTS tms_loading_discrepancies (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    plan_id uuid NOT NULL REFERENCES tms_loading_plans (id) ON DELETE CASCADE,
    line_id uuid REFERENCES tms_loading_plan_lines (id) ON DELETE SET NULL,
    discrepancy_type varchar(32) NOT NULL,
    status varchar(32) NOT NULL DEFAULT 'OPEN',
    expected_qty int NOT NULL DEFAULT 0,
    actual_qty int NOT NULL DEFAULT 0,
    description text NOT NULL DEFAULT '',
    resolution_notes text NOT NULL DEFAULT '',
    resolved_at timestamptz,
    resolved_by uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

ALTER TABLE tms_loading_discrepancies DROP CONSTRAINT IF EXISTS tms_loading_disc_type_chk;
ALTER TABLE tms_loading_discrepancies ADD CONSTRAINT tms_loading_disc_type_chk CHECK (
    discrepancy_type IN ('SHORT', 'OVER', 'DAMAGED', 'WRONG', 'MISSING')
);

ALTER TABLE tms_loading_discrepancies DROP CONSTRAINT IF EXISTS tms_loading_disc_status_chk;
ALTER TABLE tms_loading_discrepancies ADD CONSTRAINT tms_loading_disc_status_chk CHECK (
    status IN ('OPEN', 'RESOLVED', 'WAIVED')
);

CREATE INDEX IF NOT EXISTS tms_loading_disc_plan_idx
    ON tms_loading_discrepancies (plan_id, created_at DESC)
    WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS tms_unload_confirmations (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    trip_id uuid NOT NULL REFERENCES tms_trips (id),
    plan_id uuid REFERENCES tms_loading_plans (id) ON DELETE SET NULL,
    shipment_id uuid REFERENCES tms_shipments (id) ON DELETE SET NULL,
    unloaded_packages int NOT NULL DEFAULT 0,
    unloaded_pallets int NOT NULL DEFAULT 0,
    confirmed_by uuid,
    confirmed_at timestamptz NOT NULL DEFAULT now(),
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tms_unload_trip_idx
    ON tms_unload_confirmations (trip_id, confirmed_at DESC);

CREATE TABLE IF NOT EXISTS tms_return_goods (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    number varchar(32) NOT NULL,
    trip_id uuid REFERENCES tms_trips (id) ON DELETE SET NULL,
    plan_id uuid REFERENCES tms_loading_plans (id) ON DELETE SET NULL,
    shipment_id uuid REFERENCES tms_shipments (id) ON DELETE SET NULL,
    reason varchar(200) NOT NULL DEFAULT '',
    quantity int NOT NULL DEFAULT 1,
    status varchar(32) NOT NULL DEFAULT 'REPORTED',
    notes text NOT NULL DEFAULT '',
    reported_by uuid,
    reported_at timestamptz NOT NULL DEFAULT now(),
    received_at timestamptz,
    closed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    CONSTRAINT tms_return_goods_number_uq UNIQUE (number)
);

ALTER TABLE tms_return_goods DROP CONSTRAINT IF EXISTS tms_return_status_chk;
ALTER TABLE tms_return_goods ADD CONSTRAINT tms_return_status_chk CHECK (
    status IN ('REPORTED', 'IN_TRANSIT', 'RECEIVED', 'CLOSED')
);

CREATE INDEX IF NOT EXISTS tms_return_goods_org_idx
    ON tms_return_goods (organisation_id, reported_at DESC)
    WHERE deleted_at IS NULL;
