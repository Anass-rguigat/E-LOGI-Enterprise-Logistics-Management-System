ALTER TABLE users
    ADD COLUMN IF NOT EXISTS system_account BOOLEAN NOT NULL DEFAULT FALSE;

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_one_system_account
    ON users (system_account)
    WHERE system_account = TRUE;
