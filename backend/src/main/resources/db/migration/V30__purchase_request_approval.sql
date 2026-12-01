-- Purchase request approval workflow metadata.

ALTER TABLE purchase_requests
    ADD COLUMN submitted_at timestamptz,
    ADD COLUMN submitted_by_user_id uuid REFERENCES users (id) ON DELETE SET NULL,
    ADD COLUMN decided_at timestamptz,
    ADD COLUMN decided_by_user_id uuid REFERENCES users (id) ON DELETE SET NULL,
    ADD COLUMN decision_comment text NOT NULL DEFAULT '';
