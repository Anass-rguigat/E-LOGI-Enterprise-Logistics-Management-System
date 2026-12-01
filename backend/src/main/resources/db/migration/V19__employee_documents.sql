-- Document type catalog + employee document attachments (HR).

CREATE TABLE document_types (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code                    varchar(64) NOT NULL,
    name                    varchar(200) NOT NULL,
    description             text NOT NULL DEFAULT '',
    required                boolean NOT NULL DEFAULT false,
    max_size_bytes          bigint,
    allowed_content_types   varchar(512) NOT NULL DEFAULT 'application/pdf,image/jpeg,image/png',
    active                  boolean NOT NULL DEFAULT true,
    created_at              timestamptz NOT NULL DEFAULT NOW(),
    updated_at              timestamptz NOT NULL DEFAULT NOW(),
    deleted_at              timestamptz,
    CONSTRAINT document_types_max_size_chk CHECK (max_size_bytes IS NULL OR max_size_bytes > 0)
);

CREATE UNIQUE INDEX document_types_code_uq
    ON document_types (upper(code))
    WHERE deleted_at IS NULL;

CREATE INDEX document_types_active_idx ON document_types (active)
    WHERE deleted_at IS NULL;

COMMENT ON TABLE document_types IS 'Catalog of HR document kinds (CIN, passport, contract, …).';
COMMENT ON COLUMN document_types.max_size_bytes IS 'Optional per-type size cap; NULL uses global app.files.max-size-bytes.';
COMMENT ON COLUMN document_types.allowed_content_types IS 'Comma-separated MIME allowlist for uploads of this type.';

CREATE TABLE employee_documents (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id          uuid NOT NULL REFERENCES employees (id) ON DELETE CASCADE,
    document_type_id     uuid NOT NULL REFERENCES document_types (id) ON DELETE RESTRICT,
    file_id              uuid NOT NULL REFERENCES stored_files (id) ON DELETE RESTRICT,
    title                varchar(200),
    document_number      varchar(120),
    issued_on            date,
    expires_on           date,
    notes                text NOT NULL DEFAULT '',
    uploaded_by_user_id  uuid REFERENCES users (id) ON DELETE SET NULL,
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    deleted_at           timestamptz,
    CONSTRAINT employee_documents_dates_chk CHECK (
        issued_on IS NULL OR expires_on IS NULL OR expires_on >= issued_on
    )
);

CREATE INDEX employee_documents_employee_idx
    ON employee_documents (employee_id)
    WHERE deleted_at IS NULL;

CREATE INDEX employee_documents_type_idx
    ON employee_documents (document_type_id)
    WHERE deleted_at IS NULL;

CREATE INDEX employee_documents_file_idx ON employee_documents (file_id);

COMMENT ON TABLE employee_documents IS 'Uploaded files linked to an employee and a document type.';

-- Seed common Moroccan / logistics HR document types.
INSERT INTO document_types (id, code, name, description, required, max_size_bytes, allowed_content_types, active)
VALUES
    (gen_random_uuid(), 'CIN', 'National ID (CIN)', 'Carte d''identité nationale', true, 5242880,
     'application/pdf,image/jpeg,image/png', true),
    (gen_random_uuid(), 'PASSPORT', 'Passport', 'Passport bio page / scan', false, 5242880,
     'application/pdf,image/jpeg,image/png', true),
    (gen_random_uuid(), 'DRIVER_LICENSE', 'Driver license', 'Driving permit', false, 5242880,
     'application/pdf,image/jpeg,image/png', true),
    (gen_random_uuid(), 'CONTRACT', 'Employment contract', 'Signed employment contract', true, 10485760,
     'application/pdf', true),
    (gen_random_uuid(), 'CV', 'Curriculum vitae', 'CV / résumé', false, 5242880,
     'application/pdf', true),
    (gen_random_uuid(), 'DIPLOMA', 'Diploma / certificate', 'Education or professional certificate', false, 10485760,
     'application/pdf,image/jpeg,image/png', true),
    (gen_random_uuid(), 'RIB', 'Bank RIB', 'Bank account identity statement', false, 5242880,
     'application/pdf,image/jpeg,image/png', true),
    (gen_random_uuid(), 'OTHER', 'Other', 'Miscellaneous HR document', false, 10485760,
     'application/pdf,image/jpeg,image/png,image/webp,image/gif', true);
