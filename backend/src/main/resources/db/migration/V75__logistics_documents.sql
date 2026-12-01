-- Unified logistics documents registry (PDF generation + search + archive).
-- Source of truth remains operational entities (reception, movement, trip, …).

CREATE TABLE IF NOT EXISTS logistics_documents (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    number varchar(32) NOT NULL,
    document_kind varchar(48) NOT NULL,
    source_entity_type varchar(48) NOT NULL,
    source_entity_id uuid NOT NULL,
    source_number varchar(64) NOT NULL DEFAULT '',
    title varchar(240) NOT NULL,
    status varchar(24) NOT NULL DEFAULT 'ISSUED',
    version_no int NOT NULL DEFAULT 1,
    file_id uuid REFERENCES stored_files (id) ON DELETE SET NULL,
    warehouse_id uuid REFERENCES warehouses (id) ON DELETE SET NULL,
    issued_at timestamptz NOT NULL DEFAULT now(),
    issued_by_user_id uuid,
    archived_at timestamptz,
    validated_at timestamptz,
    validated_by_user_id uuid,
    signed_at timestamptz,
    signed_by_name varchar(160) NOT NULL DEFAULT '',
    signature_note text NOT NULL DEFAULT '',
    metadata_json text NOT NULL DEFAULT '{}',
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    CONSTRAINT logistics_documents_number_uq UNIQUE (number)
);

ALTER TABLE logistics_documents DROP CONSTRAINT IF EXISTS logistics_documents_kind_chk;
ALTER TABLE logistics_documents ADD CONSTRAINT logistics_documents_kind_chk CHECK (
    document_kind IN (
        'GOODS_RECEPTION',
        'RECEPTION_DISCREPANCY',
        'STOCK_TRANSFER',
        'INTERNAL_MOVEMENT',
        'INVENTORY_COUNT_SHEET',
        'INVENTORY_ADJUSTMENT',
        'STOCK_MOVEMENT_REPORT',
        'PICKING_LIST',
        'PACKING_LIST',
        'TRANSPORT_ORDER',
        'TRIP_SHEET',
        'SHIPMENT',
        'LOADING_MANIFEST',
        'DISPATCH_NOTE',
        'DELIVERY_NOTE',
        'TRANSPORT_DOCUMENT',
        'POD',
        'DELIVERY_RECEIPT',
        'RETURN_DELIVERY',
        'TRANSPORT_INCIDENT'
    )
);

ALTER TABLE logistics_documents DROP CONSTRAINT IF EXISTS logistics_documents_status_chk;
ALTER TABLE logistics_documents ADD CONSTRAINT logistics_documents_status_chk CHECK (
    status IN ('DRAFT', 'ISSUED', 'VALIDATED', 'SIGNED', 'ARCHIVED', 'VOID')
);

CREATE UNIQUE INDEX IF NOT EXISTS logistics_documents_source_version_uq
    ON logistics_documents (organisation_id, document_kind, source_entity_type, source_entity_id, version_no)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS logistics_documents_org_idx
    ON logistics_documents (organisation_id, issued_at DESC)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS logistics_documents_kind_idx
    ON logistics_documents (organisation_id, document_kind, issued_at DESC)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS logistics_documents_source_idx
    ON logistics_documents (source_entity_type, source_entity_id)
    WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS logistics_document_templates (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    code varchar(64) NOT NULL,
    document_kind varchar(48) NOT NULL,
    name varchar(160) NOT NULL,
    description text NOT NULL DEFAULT '',
    active boolean NOT NULL DEFAULT true,
    body_template text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    CONSTRAINT logistics_document_templates_code_uq UNIQUE (organisation_id, code)
);

ALTER TABLE logistics_document_templates DROP CONSTRAINT IF EXISTS logistics_doc_tpl_kind_chk;
ALTER TABLE logistics_document_templates ADD CONSTRAINT logistics_doc_tpl_kind_chk CHECK (
    document_kind IN (
        'GOODS_RECEPTION',
        'RECEPTION_DISCREPANCY',
        'STOCK_TRANSFER',
        'INTERNAL_MOVEMENT',
        'INVENTORY_COUNT_SHEET',
        'INVENTORY_ADJUSTMENT',
        'STOCK_MOVEMENT_REPORT',
        'PICKING_LIST',
        'PACKING_LIST',
        'TRANSPORT_ORDER',
        'TRIP_SHEET',
        'SHIPMENT',
        'LOADING_MANIFEST',
        'DISPATCH_NOTE',
        'DELIVERY_NOTE',
        'TRANSPORT_DOCUMENT',
        'POD',
        'DELIVERY_RECEIPT',
        'RETURN_DELIVERY',
        'TRANSPORT_INCIDENT'
    )
);

CREATE INDEX IF NOT EXISTS logistics_doc_tpl_org_idx
    ON logistics_document_templates (organisation_id, document_kind)
    WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS logistics_document_attachments (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    document_id uuid NOT NULL REFERENCES logistics_documents (id) ON DELETE CASCADE,
    file_id uuid NOT NULL REFERENCES stored_files (id),
    label varchar(160) NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS logistics_doc_attach_doc_idx
    ON logistics_document_attachments (document_id)
    WHERE deleted_at IS NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE logistics_documents TO auth_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE logistics_document_templates TO auth_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE logistics_document_attachments TO auth_app;
GRANT SELECT ON TABLE logistics_documents TO auth_retention;
GRANT SELECT ON TABLE logistics_document_templates TO auth_retention;
GRANT SELECT ON TABLE logistics_document_attachments TO auth_retention;
