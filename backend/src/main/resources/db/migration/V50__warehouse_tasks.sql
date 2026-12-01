-- Warehouse labor tasks: assignable ops work with deadlines (no stock posting).

CREATE TABLE warehouse_tasks (
    id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number                 varchar(32) NOT NULL,
    warehouse_id           uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    task_type              varchar(32) NOT NULL,
    priority               varchar(32) NOT NULL DEFAULT 'NORMAL',
    status                 varchar(32) NOT NULL DEFAULT 'OPEN',
    title                  varchar(200) NOT NULL,
    description            text NOT NULL DEFAULT '',
    notes                  text NOT NULL DEFAULT '',
    assignee_employee_id   uuid REFERENCES employees (id) ON DELETE SET NULL,
    due_at                 timestamptz,
    started_at             timestamptz,
    completed_at           timestamptz,
    completed_by_user_id   uuid,
    cancelled_at           timestamptz,
    cancelled_by_user_id   uuid,
    cancel_reason          text NOT NULL DEFAULT '',
    from_location_id       uuid REFERENCES warehouse_locations (id) ON DELETE SET NULL,
    to_location_id         uuid REFERENCES warehouse_locations (id) ON DELETE SET NULL,
    zone_id                uuid REFERENCES warehouse_zones (id) ON DELETE SET NULL,
    document_type          varchar(64),
    document_id            uuid,
    reference              varchar(128),
    created_by_user_id     uuid,
    created_at             timestamptz NOT NULL DEFAULT NOW(),
    updated_at             timestamptz NOT NULL DEFAULT NOW(),
    deleted_at             timestamptz,
    CONSTRAINT warehouse_tasks_type_chk CHECK (
        task_type IN (
            'PUTAWAY', 'PICK', 'PACK', 'REPLENISH', 'RELOCATE',
            'COUNT', 'TRANSFER_PREP', 'GENERAL'
        )
    ),
    CONSTRAINT warehouse_tasks_priority_chk CHECK (
        priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')
    ),
    CONSTRAINT warehouse_tasks_status_chk CHECK (
        status IN ('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'DONE', 'CANCELLED')
    )
);

CREATE UNIQUE INDEX warehouse_tasks_number_uq
    ON warehouse_tasks (upper(number))
    WHERE deleted_at IS NULL;

CREATE INDEX warehouse_tasks_wh_status_idx
    ON warehouse_tasks (warehouse_id, status)
    WHERE deleted_at IS NULL;

CREATE INDEX warehouse_tasks_assignee_status_idx
    ON warehouse_tasks (assignee_employee_id, status)
    WHERE deleted_at IS NULL AND assignee_employee_id IS NOT NULL;

CREATE INDEX warehouse_tasks_due_at_idx
    ON warehouse_tasks (due_at)
    WHERE deleted_at IS NULL AND due_at IS NOT NULL;

CREATE TABLE warehouse_task_assignments (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id              uuid NOT NULL REFERENCES warehouse_tasks (id) ON DELETE CASCADE,
    employee_id          uuid NOT NULL REFERENCES employees (id) ON DELETE RESTRICT,
    assigned_at          timestamptz NOT NULL DEFAULT NOW(),
    unassigned_at        timestamptz,
    assigned_by_user_id  uuid,
    reason               text NOT NULL DEFAULT ''
);

CREATE INDEX warehouse_task_assignments_task_idx
    ON warehouse_task_assignments (task_id, assigned_at DESC);

CREATE INDEX warehouse_task_assignments_employee_idx
    ON warehouse_task_assignments (employee_id, assigned_at DESC);
