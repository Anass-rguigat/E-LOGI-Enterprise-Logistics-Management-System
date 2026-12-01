-- Vehicle dimensions, technical inspection, and document registry.

ALTER TABLE tms_vehicles
    ADD COLUMN IF NOT EXISTS length_m numeric(10, 3) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS width_m numeric(10, 3) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS height_m numeric(10, 3) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS technical_inspection_expiry date;

ALTER TABLE tms_vehicles DROP CONSTRAINT IF EXISTS tms_vehicles_dimensions_chk;
ALTER TABLE tms_vehicles ADD CONSTRAINT tms_vehicles_dimensions_chk CHECK (
    length_m >= 0 AND width_m >= 0 AND height_m >= 0
);

CREATE TABLE IF NOT EXISTS tms_vehicle_documents (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    vehicle_id uuid NOT NULL REFERENCES tms_vehicles (id) ON DELETE CASCADE,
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

ALTER TABLE tms_vehicle_documents DROP CONSTRAINT IF EXISTS tms_vehicle_docs_type_chk;
ALTER TABLE tms_vehicle_documents ADD CONSTRAINT tms_vehicle_docs_type_chk CHECK (
    doc_type IN (
        'INSURANCE',
        'REGISTRATION',
        'TECHNICAL_INSPECTION',
        'PERMIT',
        'OWNERSHIP',
        'OTHER'
    )
);

CREATE INDEX IF NOT EXISTS tms_vehicle_docs_vehicle_idx
    ON tms_vehicle_documents (vehicle_id)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS tms_vehicle_docs_expiry_idx
    ON tms_vehicle_documents (organisation_id, expires_on)
    WHERE deleted_at IS NULL AND expires_on IS NOT NULL;
