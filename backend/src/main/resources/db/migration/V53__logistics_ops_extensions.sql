-- Logistics ops extensions: planning, line→task/stock, team round-robin,
-- scheduled_at usage, request history, delayed notification dedupe.

ALTER TABLE warehouse_tasks
    ADD COLUMN IF NOT EXISTS product_id uuid REFERENCES products (id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS qty numeric(14, 3),
    ADD COLUMN IF NOT EXISTS document_line_id uuid,
    ADD COLUMN IF NOT EXISTS scheduled_at timestamptz;

CREATE INDEX IF NOT EXISTS warehouse_tasks_scheduled_at_idx
    ON warehouse_tasks (scheduled_at)
    WHERE deleted_at IS NULL AND scheduled_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS warehouse_tasks_document_line_idx
    ON warehouse_tasks (document_line_id)
    WHERE document_line_id IS NOT NULL;

ALTER TABLE logistics_request_lines
    ADD COLUMN IF NOT EXISTS spawned_task_id uuid REFERENCES warehouse_tasks (id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS stock_posted_at timestamptz;

ALTER TABLE logistics_teams
    ADD COLUMN IF NOT EXISTS last_assigned_member_id uuid REFERENCES employees (id) ON DELETE SET NULL;

ALTER TABLE logistics_requests
    ADD COLUMN IF NOT EXISTS tasks_spawned_at timestamptz,
    ADD COLUMN IF NOT EXISTS delay_notified_at timestamptz;

CREATE TABLE IF NOT EXISTS logistics_request_events (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id      uuid NOT NULL REFERENCES logistics_requests (id) ON DELETE CASCADE,
    event_type      varchar(64) NOT NULL,
    message         text NOT NULL DEFAULT '',
    actor_user_id   uuid,
    metadata        jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at      timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS logistics_request_events_request_idx
    ON logistics_request_events (request_id, created_at DESC);

CREATE INDEX IF NOT EXISTS logistics_requests_plan_scheduled_idx
    ON logistics_requests (scheduled_at)
    WHERE deleted_at IS NULL AND scheduled_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS logistics_requests_spawn_ready_idx
    ON logistics_requests (status, tasks_spawned_at, scheduled_at)
    WHERE deleted_at IS NULL;
