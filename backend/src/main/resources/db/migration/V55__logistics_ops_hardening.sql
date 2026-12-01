-- Logistics ops hardening: team on tasks, grants for history reads.

ALTER TABLE warehouse_tasks
    ADD COLUMN IF NOT EXISTS team_id uuid;

CREATE INDEX IF NOT EXISTS warehouse_tasks_team_id_idx
    ON warehouse_tasks (team_id)
    WHERE deleted_at IS NULL AND team_id IS NOT NULL;

-- Status AWAITING_VALIDATION is a VARCHAR value on logistics_requests.status (no DB enum).

GRANT SELECT ON TABLE logistics_request_events TO auth_app;
