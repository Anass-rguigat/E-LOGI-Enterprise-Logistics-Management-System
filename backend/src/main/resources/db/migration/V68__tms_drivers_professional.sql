-- Driver working hours, documents, and shift planning.

ALTER TABLE tms_drivers
    ADD COLUMN IF NOT EXISTS max_daily_hours numeric(5, 2) NOT NULL DEFAULT 9,
    ADD COLUMN IF NOT EXISTS max_weekly_hours numeric(5, 2) NOT NULL DEFAULT 56,
    ADD COLUMN IF NOT EXISTS rest_hours_min numeric(5, 2) NOT NULL DEFAULT 11;

ALTER TABLE tms_drivers DROP CONSTRAINT IF EXISTS tms_drivers_hours_chk;
ALTER TABLE tms_drivers ADD CONSTRAINT tms_drivers_hours_chk CHECK (
    max_daily_hours >= 0
    AND max_weekly_hours >= 0
    AND rest_hours_min >= 0
);

CREATE TABLE IF NOT EXISTS tms_driver_documents (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    driver_id uuid NOT NULL REFERENCES tms_drivers (id) ON DELETE CASCADE,
    doc_type varchar(40) NOT NULL,
    title varchar(200) NOT NULL DEFAULT '',
    document_number varchar(120) NOT NULL DEFAULT '',
    issued_on date,
    expires_on date,
    file_id uuid,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

ALTER TABLE tms_driver_documents DROP CONSTRAINT IF EXISTS tms_driver_docs_type_chk;
ALTER TABLE tms_driver_documents ADD CONSTRAINT tms_driver_docs_type_chk CHECK (
    doc_type IN (
        'LICENSE',
        'MEDICAL_CERT',
        'ADR',
        'WORK_PERMIT',
        'ID_CARD',
        'OTHER'
    )
);

CREATE INDEX IF NOT EXISTS tms_driver_docs_driver_idx
    ON tms_driver_documents (driver_id)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS tms_driver_docs_expiry_idx
    ON tms_driver_documents (organisation_id, expires_on)
    WHERE deleted_at IS NULL AND expires_on IS NOT NULL;

CREATE TABLE IF NOT EXISTS tms_driver_shifts (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    driver_id uuid NOT NULL REFERENCES tms_drivers (id) ON DELETE CASCADE,
    shift_type varchar(32) NOT NULL DEFAULT 'PLANNED',
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

ALTER TABLE tms_driver_shifts DROP CONSTRAINT IF EXISTS tms_driver_shifts_type_chk;
ALTER TABLE tms_driver_shifts ADD CONSTRAINT tms_driver_shifts_type_chk CHECK (
    shift_type IN ('PLANNED', 'ON_CALL', 'OFF', 'TRAINING')
);

ALTER TABLE tms_driver_shifts DROP CONSTRAINT IF EXISTS tms_driver_shifts_range_chk;
ALTER TABLE tms_driver_shifts ADD CONSTRAINT tms_driver_shifts_range_chk CHECK (ends_at > starts_at);

CREATE INDEX IF NOT EXISTS tms_driver_shifts_driver_idx
    ON tms_driver_shifts (driver_id, starts_at)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS tms_driver_shifts_org_window_idx
    ON tms_driver_shifts (organisation_id, starts_at, ends_at)
    WHERE deleted_at IS NULL;
