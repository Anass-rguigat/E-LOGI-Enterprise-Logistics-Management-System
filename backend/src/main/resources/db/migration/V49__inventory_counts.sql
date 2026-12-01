-- Inventory control: physical / cycle counts with employee assignment and variance posting.

CREATE TABLE inventory_counts (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number               varchar(32) NOT NULL,
    warehouse_id         uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    count_scope          varchar(32) NOT NULL,
    count_mode           varchar(32) NOT NULL,
    blind_count          boolean NOT NULL DEFAULT false,
    status               varchar(32) NOT NULL DEFAULT 'DRAFT',
    scope_zone_id        uuid REFERENCES warehouse_zones (id) ON DELETE SET NULL,
    frozen_at            timestamptz,
    notes                text NOT NULL DEFAULT '',
    validated_at         timestamptz,
    validated_by_user_id uuid,
    approved_at          timestamptz,
    approved_by_user_id  uuid,
    posted_at            timestamptz,
    posted_by_user_id    uuid,
    cancelled_at         timestamptz,
    cancelled_by_user_id uuid,
    cancel_reason        text NOT NULL DEFAULT '',
    created_by_user_id   uuid,
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    deleted_at           timestamptz,
    CONSTRAINT inventory_counts_scope_chk CHECK (count_scope IN ('FULL', 'PARTIAL', 'CYCLE')),
    CONSTRAINT inventory_counts_mode_chk CHECK (count_mode IN ('BY_LOCATION', 'BY_PRODUCT', 'MIXED')),
    CONSTRAINT inventory_counts_status_chk CHECK (
        status IN ('DRAFT', 'VALIDATED', 'APPROVED', 'POSTED', 'CANCELLED')
    )
);

CREATE UNIQUE INDEX inventory_counts_number_uq
    ON inventory_counts (upper(number))
    WHERE deleted_at IS NULL;

CREATE INDEX inventory_counts_wh_status_idx
    ON inventory_counts (warehouse_id, status)
    WHERE deleted_at IS NULL;

CREATE TABLE inventory_count_lines (
    id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    count_id                 uuid NOT NULL REFERENCES inventory_counts (id) ON DELETE CASCADE,
    line_no                  integer NOT NULL,
    product_id               uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    location_id              uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    lot_id                   uuid REFERENCES stock_lots (id) ON DELETE SET NULL,
    system_qty               numeric(14, 3) NOT NULL DEFAULT 0,
    counted_qty              numeric(14, 3),
    variance_qty             numeric(14, 3),
    discrepancy_type         varchar(32),
    serial_codes             text NOT NULL DEFAULT '',
    assigned_employee_id     uuid REFERENCES employees (id) ON DELETE SET NULL,
    counted_at               timestamptz,
    counted_by_employee_id   uuid REFERENCES employees (id) ON DELETE SET NULL,
    notes                    text NOT NULL DEFAULT '',
    created_at               timestamptz NOT NULL DEFAULT NOW(),
    updated_at               timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT inventory_count_lines_line_no_chk CHECK (line_no > 0),
    CONSTRAINT inventory_count_lines_system_chk CHECK (system_qty >= 0),
    CONSTRAINT inventory_count_lines_counted_chk CHECK (counted_qty IS NULL OR counted_qty >= 0),
    CONSTRAINT inventory_count_lines_disc_chk CHECK (
        discrepancy_type IS NULL OR discrepancy_type IN ('MATCH', 'OVER', 'SHORT')
    ),
    CONSTRAINT inventory_count_lines_uq UNIQUE (count_id, line_no)
);

CREATE INDEX inventory_count_lines_count_idx ON inventory_count_lines (count_id);

CREATE TABLE inventory_count_assignments (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    count_id         uuid NOT NULL REFERENCES inventory_counts (id) ON DELETE CASCADE,
    employee_id      uuid NOT NULL REFERENCES employees (id) ON DELETE RESTRICT,
    role             varchar(32) NOT NULL DEFAULT 'COUNTER',
    location_id      uuid REFERENCES warehouse_locations (id) ON DELETE SET NULL,
    zone_id          uuid REFERENCES warehouse_zones (id) ON DELETE SET NULL,
    status           varchar(32) NOT NULL DEFAULT 'OPEN',
    assigned_at      timestamptz NOT NULL DEFAULT NOW(),
    completed_at     timestamptz,
    CONSTRAINT inventory_count_assignments_role_chk CHECK (role IN ('COUNTER', 'REVIEWER')),
    CONSTRAINT inventory_count_assignments_status_chk CHECK (status IN ('OPEN', 'DONE', 'CANCELLED'))
);

CREATE UNIQUE INDEX inventory_count_assignments_uq
    ON inventory_count_assignments (
        count_id,
        employee_id,
        coalesce(location_id, '00000000-0000-0000-0000-000000000000'::uuid),
        coalesce(zone_id, '00000000-0000-0000-0000-000000000000'::uuid)
    );

CREATE INDEX inventory_count_assignments_count_idx ON inventory_count_assignments (count_id);
