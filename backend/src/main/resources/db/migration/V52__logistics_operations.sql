-- Logistics Operations: requests, teams, incidents (tasks spawned on approve).

CREATE TABLE logistics_teams (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id uuid NOT NULL,
    warehouse_id    uuid REFERENCES warehouses (id) ON DELETE SET NULL,
    code            varchar(32) NOT NULL,
    name            varchar(200) NOT NULL,
    active          boolean NOT NULL DEFAULT true,
    notes           text NOT NULL DEFAULT '',
    created_at      timestamptz NOT NULL DEFAULT NOW(),
    updated_at      timestamptz NOT NULL DEFAULT NOW(),
    deleted_at      timestamptz
);

CREATE UNIQUE INDEX logistics_teams_org_code_uq
    ON logistics_teams (organisation_id, upper(code))
    WHERE deleted_at IS NULL;

CREATE INDEX logistics_teams_wh_idx
    ON logistics_teams (warehouse_id)
    WHERE deleted_at IS NULL;

CREATE TABLE logistics_team_members (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id      uuid NOT NULL REFERENCES logistics_teams (id) ON DELETE CASCADE,
    employee_id  uuid NOT NULL REFERENCES employees (id) ON DELETE RESTRICT,
    created_at   timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT logistics_team_members_uq UNIQUE (team_id, employee_id)
);

CREATE INDEX logistics_team_members_employee_idx
    ON logistics_team_members (employee_id);

CREATE TABLE logistics_requests (
    id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number                 varchar(32) NOT NULL,
    request_type           varchar(32) NOT NULL,
    priority               varchar(32) NOT NULL DEFAULT 'NORMAL',
    status                 varchar(32) NOT NULL DEFAULT 'DRAFT',
    title                  varchar(200) NOT NULL,
    notes                  text NOT NULL DEFAULT '',
    reference              varchar(128),
    warehouse_id           uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    from_warehouse_id      uuid REFERENCES warehouses (id) ON DELETE RESTRICT,
    to_warehouse_id        uuid REFERENCES warehouses (id) ON DELETE RESTRICT,
    department_id          uuid REFERENCES departments (id) ON DELETE SET NULL,
    from_location_id       uuid REFERENCES warehouse_locations (id) ON DELETE SET NULL,
    to_location_id         uuid REFERENCES warehouse_locations (id) ON DELETE SET NULL,
    team_id                uuid REFERENCES logistics_teams (id) ON DELETE SET NULL,
    assignee_employee_id   uuid REFERENCES employees (id) ON DELETE SET NULL,
    scheduled_at           timestamptz,
    due_at                 timestamptz,
    validated_at           timestamptz,
    validated_by_user_id   uuid,
    approved_at            timestamptz,
    approved_by_user_id    uuid,
    completed_at           timestamptz,
    cancelled_at           timestamptz,
    cancelled_by_user_id   uuid,
    cancel_reason          text NOT NULL DEFAULT '',
    created_by_user_id     uuid,
    created_at             timestamptz NOT NULL DEFAULT NOW(),
    updated_at             timestamptz NOT NULL DEFAULT NOW(),
    deleted_at             timestamptz,
    CONSTRAINT logistics_requests_type_chk CHECK (
        request_type IN (
            'INTERNAL_MOVE',
            'WAREHOUSE_TRANSFER',
            'DEPT_TO_WAREHOUSE',
            'WAREHOUSE_TO_WAREHOUSE'
        )
    ),
    CONSTRAINT logistics_requests_priority_chk CHECK (
        priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')
    ),
    CONSTRAINT logistics_requests_status_chk CHECK (
        status IN (
            'DRAFT', 'VALIDATED', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'
        )
    )
);

CREATE UNIQUE INDEX logistics_requests_number_uq
    ON logistics_requests (upper(number))
    WHERE deleted_at IS NULL;

CREATE INDEX logistics_requests_wh_status_idx
    ON logistics_requests (warehouse_id, status)
    WHERE deleted_at IS NULL;

CREATE INDEX logistics_requests_due_idx
    ON logistics_requests (due_at)
    WHERE deleted_at IS NULL AND due_at IS NOT NULL;

CREATE INDEX logistics_requests_team_idx
    ON logistics_requests (team_id)
    WHERE deleted_at IS NULL AND team_id IS NOT NULL;

CREATE TABLE logistics_request_lines (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id        uuid NOT NULL REFERENCES logistics_requests (id) ON DELETE CASCADE,
    line_no           int NOT NULL,
    product_id        uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    qty               numeric(14, 3) NOT NULL,
    lot_hint          varchar(128),
    serial_hint       varchar(128),
    from_location_id  uuid REFERENCES warehouse_locations (id) ON DELETE SET NULL,
    to_location_id    uuid REFERENCES warehouse_locations (id) ON DELETE SET NULL,
    notes             text NOT NULL DEFAULT '',
    created_at        timestamptz NOT NULL DEFAULT NOW(),
    updated_at        timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT logistics_request_lines_qty_chk CHECK (qty > 0),
    CONSTRAINT logistics_request_lines_uq UNIQUE (request_id, line_no)
);

CREATE INDEX logistics_request_lines_product_idx
    ON logistics_request_lines (product_id);

CREATE TABLE logistics_incidents (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id           uuid NOT NULL REFERENCES logistics_requests (id) ON DELETE CASCADE,
    number               varchar(32) NOT NULL,
    severity             varchar(32) NOT NULL DEFAULT 'MEDIUM',
    status               varchar(32) NOT NULL DEFAULT 'OPEN',
    title                varchar(200) NOT NULL,
    description          text NOT NULL DEFAULT '',
    reported_by_user_id  uuid,
    resolved_at          timestamptz,
    resolved_by_user_id  uuid,
    resolution_notes     text NOT NULL DEFAULT '',
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT logistics_incidents_severity_chk CHECK (
        severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')
    ),
    CONSTRAINT logistics_incidents_status_chk CHECK (
        status IN ('OPEN', 'RESOLVED')
    )
);

CREATE UNIQUE INDEX logistics_incidents_number_uq
    ON logistics_incidents (upper(number));

CREATE INDEX logistics_incidents_request_status_idx
    ON logistics_incidents (request_id, status);
