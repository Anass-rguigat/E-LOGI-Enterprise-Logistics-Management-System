-- Logistics ops maturity: incident workflow, TRANSFER_IN task type.

ALTER TABLE logistics_incidents
    ADD COLUMN IF NOT EXISTS assignee_employee_id uuid REFERENCES employees (id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS escalated_at timestamptz,
    ADD COLUMN IF NOT EXISTS escalated_by_user_id uuid,
    ADD COLUMN IF NOT EXISTS escalate_reason text NOT NULL DEFAULT '';

ALTER TABLE logistics_incidents
    DROP CONSTRAINT IF EXISTS logistics_incidents_status_chk;

ALTER TABLE logistics_incidents
    ADD CONSTRAINT logistics_incidents_status_chk
    CHECK (status IN ('OPEN', 'ESCALATED', 'RESOLVED'));

CREATE INDEX IF NOT EXISTS logistics_incidents_status_severity_idx
    ON logistics_incidents (status, severity);

CREATE INDEX IF NOT EXISTS logistics_incidents_assignee_idx
    ON logistics_incidents (assignee_employee_id)
    WHERE assignee_employee_id IS NOT NULL;

ALTER TABLE warehouse_tasks
    DROP CONSTRAINT IF EXISTS warehouse_tasks_type_chk;

ALTER TABLE warehouse_tasks
    ADD CONSTRAINT warehouse_tasks_type_chk
    CHECK (task_type IN (
        'PUTAWAY', 'PICK', 'PACK', 'REPLENISH', 'RELOCATE',
        'COUNT', 'TRANSFER_PREP', 'TRANSFER_IN', 'GENERAL'
    ));
