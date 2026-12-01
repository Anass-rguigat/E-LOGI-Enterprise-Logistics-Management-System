-- Fleet maintenance: schedules, work orders, spare parts, immobilization.

CREATE TABLE IF NOT EXISTS tms_maintenance_schedules (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    vehicle_id uuid NOT NULL REFERENCES tms_vehicles (id),
    title varchar(200) NOT NULL,
    schedule_type varchar(32) NOT NULL DEFAULT 'PREVENTIVE',
    interval_km numeric(12, 1),
    interval_days int,
    last_done_at date,
    last_done_odometer_km numeric(12, 1),
    next_due_at date,
    next_due_odometer_km numeric(12, 1),
    active boolean NOT NULL DEFAULT true,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

ALTER TABLE tms_maintenance_schedules DROP CONSTRAINT IF EXISTS tms_maint_sched_type_chk;
ALTER TABLE tms_maintenance_schedules ADD CONSTRAINT tms_maint_sched_type_chk CHECK (
    schedule_type IN ('PREVENTIVE', 'INSPECTION', 'SERVICE', 'OTHER')
);

CREATE INDEX IF NOT EXISTS tms_maint_sched_vehicle_idx
    ON tms_maintenance_schedules (vehicle_id)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS tms_maint_sched_due_idx
    ON tms_maintenance_schedules (organisation_id, next_due_at)
    WHERE deleted_at IS NULL AND active = true;

CREATE TABLE IF NOT EXISTS tms_maintenance_orders (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    number varchar(32) NOT NULL,
    vehicle_id uuid NOT NULL REFERENCES tms_vehicles (id),
    schedule_id uuid REFERENCES tms_maintenance_schedules (id) ON DELETE SET NULL,
    requested_by_driver_id uuid REFERENCES tms_drivers (id) ON DELETE SET NULL,
    order_type varchar(32) NOT NULL DEFAULT 'REQUEST',
    status varchar(32) NOT NULL DEFAULT 'REQUESTED',
    priority varchar(16) NOT NULL DEFAULT 'NORMAL',
    title varchar(200) NOT NULL,
    description text NOT NULL DEFAULT '',
    immobilize_vehicle boolean NOT NULL DEFAULT false,
    vehicle_was_immobilized boolean NOT NULL DEFAULT false,
    labor_cost numeric(14, 2) NOT NULL DEFAULT 0,
    parts_cost numeric(14, 2) NOT NULL DEFAULT 0,
    other_cost numeric(14, 2) NOT NULL DEFAULT 0,
    total_cost numeric(14, 2) NOT NULL DEFAULT 0,
    currency varchar(8) NOT NULL DEFAULT 'MAD',
    odometer_at_service numeric(12, 1),
    vendor_name varchar(200) NOT NULL DEFAULT '',
    requested_at timestamptz NOT NULL DEFAULT now(),
    started_at timestamptz,
    completed_at timestamptz,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    CONSTRAINT tms_maint_orders_number_uq UNIQUE (number)
);

ALTER TABLE tms_maintenance_orders DROP CONSTRAINT IF EXISTS tms_maint_order_type_chk;
ALTER TABLE tms_maintenance_orders ADD CONSTRAINT tms_maint_order_type_chk CHECK (
    order_type IN ('REQUEST', 'REPAIR', 'PREVENTIVE')
);

ALTER TABLE tms_maintenance_orders DROP CONSTRAINT IF EXISTS tms_maint_order_status_chk;
ALTER TABLE tms_maintenance_orders ADD CONSTRAINT tms_maint_order_status_chk CHECK (
    status IN ('REQUESTED', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')
);

ALTER TABLE tms_maintenance_orders DROP CONSTRAINT IF EXISTS tms_maint_order_priority_chk;
ALTER TABLE tms_maintenance_orders ADD CONSTRAINT tms_maint_order_priority_chk CHECK (
    priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')
);

CREATE INDEX IF NOT EXISTS tms_maint_orders_org_idx
    ON tms_maintenance_orders (organisation_id, requested_at DESC)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS tms_maint_orders_vehicle_idx
    ON tms_maintenance_orders (vehicle_id, requested_at DESC)
    WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS tms_maintenance_parts (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    order_id uuid NOT NULL REFERENCES tms_maintenance_orders (id) ON DELETE CASCADE,
    part_code varchar(64) NOT NULL DEFAULT '',
    part_name varchar(200) NOT NULL,
    quantity numeric(12, 3) NOT NULL DEFAULT 1,
    unit_cost numeric(14, 2) NOT NULL DEFAULT 0,
    total_cost numeric(14, 2) NOT NULL DEFAULT 0,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS tms_maint_parts_order_idx
    ON tms_maintenance_parts (order_id)
    WHERE deleted_at IS NULL;
