-- Warehouse / logistics equipment registry, assignments, inspections, usage, maintenance.

CREATE TABLE IF NOT EXISTS warehouse_equipment (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    warehouse_id uuid NOT NULL REFERENCES warehouses (id),
    code varchar(32) NOT NULL,
    name varchar(200) NOT NULL,
    serial_number varchar(80) NOT NULL DEFAULT '',
    category varchar(40) NOT NULL,
    status varchar(32) NOT NULL DEFAULT 'AVAILABLE',
    manufacturer varchar(120) NOT NULL DEFAULT '',
    model varchar(120) NOT NULL DEFAULT '',
    location_id uuid REFERENCES warehouse_locations (id) ON DELETE SET NULL,
    location_label varchar(200) NOT NULL DEFAULT '',
    assignee_employee_id uuid,
    purchase_date date,
    purchase_cost numeric(14, 2),
    currency varchar(8) NOT NULL DEFAULT 'MAD',
    hour_meter numeric(12, 1) NOT NULL DEFAULT 0,
    last_inspection_at date,
    next_inspection_at date,
    planned_replacement_at date,
    active boolean NOT NULL DEFAULT true,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    CONSTRAINT wh_equipment_code_uq UNIQUE (organisation_id, code)
);

ALTER TABLE warehouse_equipment DROP CONSTRAINT IF EXISTS wh_equipment_category_chk;
ALTER TABLE warehouse_equipment ADD CONSTRAINT wh_equipment_category_chk CHECK (
    category IN (
        'FORKLIFT',
        'PALLET_TRUCK',
        'ELECTRIC_PALLET_TRUCK',
        'HAND_TRUCK',
        'BARCODE_SCANNER',
        'HANDHELD_TERMINAL',
        'WAREHOUSE_PRINTER',
        'LOADING_EQUIPMENT',
        'SAFETY_EQUIPMENT',
        'OTHER'
    )
);

ALTER TABLE warehouse_equipment DROP CONSTRAINT IF EXISTS wh_equipment_status_chk;
ALTER TABLE warehouse_equipment ADD CONSTRAINT wh_equipment_status_chk CHECK (
    status IN ('AVAILABLE', 'IN_USE', 'MAINTENANCE', 'OUT_OF_SERVICE', 'RETIRED')
);

CREATE INDEX IF NOT EXISTS wh_equipment_org_idx
    ON warehouse_equipment (organisation_id, warehouse_id)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS wh_equipment_status_idx
    ON warehouse_equipment (organisation_id, status)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS wh_equipment_assignee_idx
    ON warehouse_equipment (assignee_employee_id)
    WHERE deleted_at IS NULL AND assignee_employee_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS warehouse_equipment_assignments (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    equipment_id uuid NOT NULL REFERENCES warehouse_equipment (id) ON DELETE CASCADE,
    employee_id uuid,
    warehouse_id uuid REFERENCES warehouses (id) ON DELETE SET NULL,
    assigned_at timestamptz NOT NULL DEFAULT now(),
    released_at timestamptz,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS wh_equipment_assign_eq_idx
    ON warehouse_equipment_assignments (equipment_id, assigned_at DESC);

CREATE TABLE IF NOT EXISTS warehouse_equipment_inspections (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    equipment_id uuid NOT NULL REFERENCES warehouse_equipment (id) ON DELETE CASCADE,
    inspected_at date NOT NULL,
    result varchar(32) NOT NULL DEFAULT 'PASS',
    inspector_name varchar(120) NOT NULL DEFAULT '',
    next_due_at date,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

ALTER TABLE warehouse_equipment_inspections DROP CONSTRAINT IF EXISTS wh_equip_insp_result_chk;
ALTER TABLE warehouse_equipment_inspections ADD CONSTRAINT wh_equip_insp_result_chk CHECK (
    result IN ('PASS', 'CONDITIONAL', 'FAIL')
);

CREATE INDEX IF NOT EXISTS wh_equip_insp_eq_idx
    ON warehouse_equipment_inspections (equipment_id, inspected_at DESC)
    WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS warehouse_equipment_usage_logs (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    equipment_id uuid NOT NULL REFERENCES warehouse_equipment (id) ON DELETE CASCADE,
    employee_id uuid,
    started_at timestamptz NOT NULL DEFAULT now(),
    ended_at timestamptz,
    hour_meter_start numeric(12, 1),
    hour_meter_end numeric(12, 1),
    hours_used numeric(12, 2),
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS wh_equip_usage_eq_idx
    ON warehouse_equipment_usage_logs (equipment_id, started_at DESC);

CREATE TABLE IF NOT EXISTS warehouse_equipment_schedules (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    equipment_id uuid NOT NULL REFERENCES warehouse_equipment (id) ON DELETE CASCADE,
    title varchar(200) NOT NULL,
    schedule_type varchar(32) NOT NULL DEFAULT 'PREVENTIVE',
    interval_hours numeric(12, 1),
    interval_days int,
    last_done_at date,
    last_done_hours numeric(12, 1),
    next_due_at date,
    next_due_hours numeric(12, 1),
    active boolean NOT NULL DEFAULT true,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

ALTER TABLE warehouse_equipment_schedules DROP CONSTRAINT IF EXISTS wh_equip_sched_type_chk;
ALTER TABLE warehouse_equipment_schedules ADD CONSTRAINT wh_equip_sched_type_chk CHECK (
    schedule_type IN ('PREVENTIVE', 'INSPECTION', 'SERVICE', 'OTHER')
);

CREATE INDEX IF NOT EXISTS wh_equip_sched_eq_idx
    ON warehouse_equipment_schedules (equipment_id)
    WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS warehouse_equipment_orders (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    number varchar(32) NOT NULL,
    equipment_id uuid NOT NULL REFERENCES warehouse_equipment (id),
    schedule_id uuid REFERENCES warehouse_equipment_schedules (id) ON DELETE SET NULL,
    order_type varchar(32) NOT NULL DEFAULT 'REQUEST',
    status varchar(32) NOT NULL DEFAULT 'REQUESTED',
    priority varchar(16) NOT NULL DEFAULT 'NORMAL',
    title varchar(200) NOT NULL,
    description text NOT NULL DEFAULT '',
    immobilize boolean NOT NULL DEFAULT false,
    was_immobilized boolean NOT NULL DEFAULT false,
    labor_cost numeric(14, 2) NOT NULL DEFAULT 0,
    parts_cost numeric(14, 2) NOT NULL DEFAULT 0,
    other_cost numeric(14, 2) NOT NULL DEFAULT 0,
    total_cost numeric(14, 2) NOT NULL DEFAULT 0,
    currency varchar(8) NOT NULL DEFAULT 'MAD',
    hour_meter_at_service numeric(12, 1),
    vendor_name varchar(200) NOT NULL DEFAULT '',
    requested_at timestamptz NOT NULL DEFAULT now(),
    started_at timestamptz,
    completed_at timestamptz,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    CONSTRAINT wh_equip_orders_number_uq UNIQUE (number)
);

ALTER TABLE warehouse_equipment_orders DROP CONSTRAINT IF EXISTS wh_equip_order_type_chk;
ALTER TABLE warehouse_equipment_orders ADD CONSTRAINT wh_equip_order_type_chk CHECK (
    order_type IN ('REQUEST', 'REPAIR', 'PREVENTIVE', 'INSPECTION')
);

ALTER TABLE warehouse_equipment_orders DROP CONSTRAINT IF EXISTS wh_equip_order_status_chk;
ALTER TABLE warehouse_equipment_orders ADD CONSTRAINT wh_equip_order_status_chk CHECK (
    status IN ('REQUESTED', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')
);

ALTER TABLE warehouse_equipment_orders DROP CONSTRAINT IF EXISTS wh_equip_order_priority_chk;
ALTER TABLE warehouse_equipment_orders ADD CONSTRAINT wh_equip_order_priority_chk CHECK (
    priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')
);

CREATE INDEX IF NOT EXISTS wh_equip_orders_org_idx
    ON warehouse_equipment_orders (organisation_id, requested_at DESC)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS wh_equip_orders_eq_idx
    ON warehouse_equipment_orders (equipment_id, requested_at DESC)
    WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS warehouse_equipment_parts (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    order_id uuid NOT NULL REFERENCES warehouse_equipment_orders (id) ON DELETE CASCADE,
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

CREATE INDEX IF NOT EXISTS wh_equip_parts_order_idx
    ON warehouse_equipment_parts (order_id)
    WHERE deleted_at IS NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE warehouse_equipment TO auth_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE warehouse_equipment_assignments TO auth_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE warehouse_equipment_inspections TO auth_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE warehouse_equipment_usage_logs TO auth_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE warehouse_equipment_schedules TO auth_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE warehouse_equipment_orders TO auth_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE warehouse_equipment_parts TO auth_app;

GRANT SELECT ON TABLE warehouse_equipment TO auth_retention;
GRANT SELECT ON TABLE warehouse_equipment_assignments TO auth_retention;
GRANT SELECT ON TABLE warehouse_equipment_inspections TO auth_retention;
GRANT SELECT ON TABLE warehouse_equipment_usage_logs TO auth_retention;
GRANT SELECT ON TABLE warehouse_equipment_schedules TO auth_retention;
GRANT SELECT ON TABLE warehouse_equipment_orders TO auth_retention;
GRANT SELECT ON TABLE warehouse_equipment_parts TO auth_retention;
