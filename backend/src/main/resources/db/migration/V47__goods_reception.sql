-- Goods reception documents + expected arrivals (own-org WMS; no PO/GRN/clients).

ALTER TABLE stock_movements
    ADD COLUMN IF NOT EXISTS document_type varchar(32),
    ADD COLUMN IF NOT EXISTS document_id uuid;

CREATE INDEX IF NOT EXISTS stock_movements_document_idx
    ON stock_movements (document_type, document_id);

-- ── Expected arrivals ───────────────────────────────────────────────────────
CREATE TABLE expected_arrivals (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number              varchar(32) NOT NULL,
    warehouse_id        uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    source_type         varchar(32) NOT NULL,
    from_warehouse_id   uuid REFERENCES warehouses (id) ON DELETE RESTRICT,
    expected_at         timestamptz,
    carrier_ref         varchar(128),
    external_ref        varchar(128),
    dock_hint           varchar(128),
    zone_id             uuid REFERENCES warehouse_zones (id) ON DELETE SET NULL,
    status              varchar(32) NOT NULL DEFAULT 'PLANNED',
    notes               text NOT NULL DEFAULT '',
    created_at          timestamptz NOT NULL DEFAULT NOW(),
    updated_at          timestamptz NOT NULL DEFAULT NOW(),
    deleted_at          timestamptz,
    CONSTRAINT expected_arrivals_source_chk CHECK (source_type IN ('EXTERNAL', 'INTER_WAREHOUSE')),
    CONSTRAINT expected_arrivals_status_chk CHECK (
        status IN ('PLANNED', 'IN_PROGRESS', 'CLOSED', 'CANCELLED')
    ),
    CONSTRAINT expected_arrivals_inter_wh_chk CHECK (
        (source_type = 'INTER_WAREHOUSE' AND from_warehouse_id IS NOT NULL)
        OR (source_type = 'EXTERNAL' AND from_warehouse_id IS NULL)
    )
);

CREATE UNIQUE INDEX expected_arrivals_number_uq
    ON expected_arrivals (upper(number))
    WHERE deleted_at IS NULL;

CREATE INDEX expected_arrivals_wh_status_idx
    ON expected_arrivals (warehouse_id, status)
    WHERE deleted_at IS NULL;

CREATE TABLE expected_arrival_lines (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    expected_arrival_id  uuid NOT NULL REFERENCES expected_arrivals (id) ON DELETE CASCADE,
    product_id           uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    qty_expected         numeric(14, 3) NOT NULL,
    qty_received         numeric(14, 3) NOT NULL DEFAULT 0,
    lot_hint             varchar(64),
    notes                text NOT NULL DEFAULT '',
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT expected_arrival_lines_qty_chk CHECK (
        qty_expected > 0 AND qty_received >= 0
    )
);

CREATE INDEX expected_arrival_lines_arrival_idx ON expected_arrival_lines (expected_arrival_id);

-- ── Receptions ──────────────────────────────────────────────────────────────
CREATE TABLE receptions (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number               varchar(32) NOT NULL,
    warehouse_id         uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    source_type          varchar(32) NOT NULL,
    expected_arrival_id  uuid REFERENCES expected_arrivals (id) ON DELETE SET NULL,
    from_warehouse_id    uuid REFERENCES warehouses (id) ON DELETE RESTRICT,
    external_ref         varchar(128),
    carrier_ref          varchar(128),
    status               varchar(32) NOT NULL DEFAULT 'DRAFT',
    notes                text NOT NULL DEFAULT '',
    validated_at         timestamptz,
    validated_by_user_id uuid,
    approved_at          timestamptz,
    approved_by_user_id  uuid,
    posted_at            timestamptz,
    posted_by_user_id    uuid,
    cancelled_at         timestamptz,
    cancelled_by_user_id uuid,
    cancel_reason        text NOT NULL DEFAULT '',
    created_by_user_id   uuid,
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    deleted_at           timestamptz,
    CONSTRAINT receptions_source_chk CHECK (source_type IN ('EXTERNAL', 'INTER_WAREHOUSE')),
    CONSTRAINT receptions_status_chk CHECK (
        status IN ('DRAFT', 'VALIDATED', 'APPROVED', 'POSTED', 'CANCELLED')
    )
);

CREATE UNIQUE INDEX receptions_number_uq
    ON receptions (upper(number))
    WHERE deleted_at IS NULL;

CREATE INDEX receptions_wh_status_idx
    ON receptions (warehouse_id, status)
    WHERE deleted_at IS NULL;

CREATE TABLE reception_lines (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    reception_id         uuid NOT NULL REFERENCES receptions (id) ON DELETE CASCADE,
    line_no              integer NOT NULL,
    product_id           uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    location_id          uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    damaged_location_id  uuid REFERENCES warehouse_locations (id) ON DELETE SET NULL,
    expected_arrival_line_id uuid REFERENCES expected_arrival_lines (id) ON DELETE SET NULL,
    qty_expected         numeric(14, 3),
    qty_received         numeric(14, 3) NOT NULL DEFAULT 0,
    qty_rejected         numeric(14, 3) NOT NULL DEFAULT 0,
    qty_damaged          numeric(14, 3) NOT NULL DEFAULT 0,
    reject_reason        text NOT NULL DEFAULT '',
    lot_code             varchar(64),
    manufactured_on      date,
    expires_on           date,
    serial_codes         text NOT NULL DEFAULT '',
    discrepancy_type     varchar(32),
    notes                text NOT NULL DEFAULT '',
    posted_lot_id        uuid REFERENCES stock_lots (id) ON DELETE SET NULL,
    posted_damaged_lot_id uuid REFERENCES stock_lots (id) ON DELETE SET NULL,
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT reception_lines_line_no_chk CHECK (line_no > 0),
    CONSTRAINT reception_lines_qty_chk CHECK (
        qty_received >= 0 AND qty_rejected >= 0 AND qty_damaged >= 0
        AND (qty_expected IS NULL OR qty_expected >= 0)
    ),
    CONSTRAINT reception_lines_disc_chk CHECK (
        discrepancy_type IS NULL OR discrepancy_type IN (
            'OVER', 'SHORT', 'WRONG_SKU', 'DAMAGED', 'NONE'
        )
    ),
    CONSTRAINT reception_lines_reception_line_uq UNIQUE (reception_id, line_no)
);

CREATE INDEX reception_lines_reception_idx ON reception_lines (reception_id);

CREATE TABLE reception_documents (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    reception_id     uuid NOT NULL REFERENCES receptions (id) ON DELETE CASCADE,
    label            varchar(200) NOT NULL DEFAULT '',
    file_id          uuid REFERENCES stored_files (id) ON DELETE SET NULL,
    external_url     varchar(1024),
    notes            text NOT NULL DEFAULT '',
    created_at       timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT reception_documents_ref_chk CHECK (
        file_id IS NOT NULL OR (external_url IS NOT NULL AND external_url <> '')
        OR notes <> ''
    )
);

CREATE INDEX reception_documents_reception_idx ON reception_documents (reception_id);

CREATE TABLE reception_discrepancies (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    reception_id         uuid NOT NULL REFERENCES receptions (id) ON DELETE CASCADE,
    reception_line_id    uuid REFERENCES reception_lines (id) ON DELETE SET NULL,
    expected_arrival_line_id uuid REFERENCES expected_arrival_lines (id) ON DELETE SET NULL,
    discrepancy_type     varchar(32) NOT NULL,
    message              text NOT NULL,
    resolution_notes     text NOT NULL DEFAULT '',
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT reception_discrepancies_type_chk CHECK (
        discrepancy_type IN ('OVER', 'SHORT', 'WRONG_SKU', 'DAMAGED', 'NONE')
    )
);

CREATE INDEX reception_discrepancies_reception_idx ON reception_discrepancies (reception_id);
