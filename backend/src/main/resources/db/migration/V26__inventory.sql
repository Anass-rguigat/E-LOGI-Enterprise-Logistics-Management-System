-- Inventory: stock balances, movement ledger, and operational documents.

CREATE TABLE stock_balances (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    warehouse_id    uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    location_id     uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    product_id      uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    qty_on_hand     numeric(14, 3) NOT NULL DEFAULT 0,
    qty_reserved    numeric(14, 3) NOT NULL DEFAULT 0,
    updated_at      timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT stock_balances_on_hand_chk CHECK (qty_on_hand >= 0),
    CONSTRAINT stock_balances_reserved_chk CHECK (qty_reserved >= 0),
    CONSTRAINT stock_balances_reserved_le_on_hand_chk CHECK (qty_reserved <= qty_on_hand)
);

CREATE UNIQUE INDEX stock_balances_uq
    ON stock_balances (warehouse_id, location_id, product_id);

CREATE INDEX stock_balances_warehouse_idx ON stock_balances (warehouse_id);
CREATE INDEX stock_balances_product_idx ON stock_balances (product_id);
CREATE INDEX stock_balances_location_idx ON stock_balances (location_id);

CREATE TABLE stock_movements (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    movement_type       varchar(32) NOT NULL,
    warehouse_id        uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    product_id          uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    from_location_id    uuid REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    to_location_id      uuid REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    to_warehouse_id     uuid REFERENCES warehouses (id) ON DELETE RESTRICT,
    qty                 numeric(14, 3) NOT NULL,
    document_type       varchar(32) NOT NULL,
    document_id         uuid NOT NULL,
    document_number     varchar(32) NOT NULL,
    line_id             uuid,
    notes               text NOT NULL DEFAULT '',
    posted_at           timestamptz NOT NULL DEFAULT NOW(),
    posted_by_user_id   uuid REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT stock_movements_qty_chk CHECK (qty <> 0),
    CONSTRAINT stock_movements_type_chk CHECK (
        movement_type IN (
            'RECEIPT', 'INTERNAL_MOVE', 'TRANSFER_OUT', 'TRANSFER_IN',
            'ADJUSTMENT', 'COUNT_VARIANCE', 'RESERVE', 'RELEASE', 'FULFILL'
        )
    )
);

CREATE INDEX stock_movements_warehouse_idx ON stock_movements (warehouse_id, posted_at DESC);
CREATE INDEX stock_movements_product_idx ON stock_movements (product_id, posted_at DESC);
CREATE INDEX stock_movements_document_idx ON stock_movements (document_type, document_id);
CREATE INDEX stock_movements_posted_at_idx ON stock_movements (posted_at DESC);

-- ── Receipts ───────────────────────────────────────────────────────────────

CREATE TABLE inventory_receipts (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number              varchar(32) NOT NULL,
    warehouse_id        uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    status              varchar(32) NOT NULL DEFAULT 'DRAFT',
    supplier_name       varchar(200) NOT NULL DEFAULT '',
    external_reference  varchar(120) NOT NULL DEFAULT '',
    notes               text NOT NULL DEFAULT '',
    created_by_user_id  uuid REFERENCES users (id) ON DELETE SET NULL,
    validated_at        timestamptz,
    validated_by_user_id uuid REFERENCES users (id) ON DELETE SET NULL,
    posted_at           timestamptz,
    posted_by_user_id   uuid REFERENCES users (id) ON DELETE SET NULL,
    cancelled_at        timestamptz,
    created_at          timestamptz NOT NULL DEFAULT NOW(),
    updated_at          timestamptz NOT NULL DEFAULT NOW(),
    deleted_at          timestamptz,
    CONSTRAINT inventory_receipts_status_chk CHECK (
        status IN ('DRAFT', 'VALIDATED', 'POSTED', 'CANCELLED')
    )
);

CREATE UNIQUE INDEX inventory_receipts_number_uq
    ON inventory_receipts (upper(number)) WHERE deleted_at IS NULL;

CREATE INDEX inventory_receipts_warehouse_idx
    ON inventory_receipts (warehouse_id) WHERE deleted_at IS NULL;

CREATE INDEX inventory_receipts_status_idx
    ON inventory_receipts (status) WHERE deleted_at IS NULL;

CREATE TABLE inventory_receipt_lines (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_id      uuid NOT NULL REFERENCES inventory_receipts (id) ON DELETE CASCADE,
    line_no         int NOT NULL,
    product_id      uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    location_id     uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    qty             numeric(14, 3) NOT NULL,
    notes           text NOT NULL DEFAULT '',
    CONSTRAINT inventory_receipt_lines_qty_chk CHECK (qty > 0),
    CONSTRAINT inventory_receipt_lines_line_uq UNIQUE (receipt_id, line_no)
);

CREATE INDEX inventory_receipt_lines_receipt_idx ON inventory_receipt_lines (receipt_id);

-- ── Internal moves ─────────────────────────────────────────────────────────

CREATE TABLE stock_moves (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number              varchar(32) NOT NULL,
    warehouse_id        uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    status              varchar(32) NOT NULL DEFAULT 'DRAFT',
    notes               text NOT NULL DEFAULT '',
    created_by_user_id  uuid REFERENCES users (id) ON DELETE SET NULL,
    validated_at        timestamptz,
    validated_by_user_id uuid REFERENCES users (id) ON DELETE SET NULL,
    posted_at           timestamptz,
    posted_by_user_id   uuid REFERENCES users (id) ON DELETE SET NULL,
    cancelled_at        timestamptz,
    created_at          timestamptz NOT NULL DEFAULT NOW(),
    updated_at          timestamptz NOT NULL DEFAULT NOW(),
    deleted_at          timestamptz,
    CONSTRAINT stock_moves_status_chk CHECK (
        status IN ('DRAFT', 'VALIDATED', 'POSTED', 'CANCELLED')
    )
);

CREATE UNIQUE INDEX stock_moves_number_uq
    ON stock_moves (upper(number)) WHERE deleted_at IS NULL;

CREATE INDEX stock_moves_warehouse_idx ON stock_moves (warehouse_id) WHERE deleted_at IS NULL;

CREATE TABLE stock_move_lines (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    move_id             uuid NOT NULL REFERENCES stock_moves (id) ON DELETE CASCADE,
    line_no             int NOT NULL,
    product_id          uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    from_location_id    uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    to_location_id      uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    qty                 numeric(14, 3) NOT NULL,
    notes               text NOT NULL DEFAULT '',
    CONSTRAINT stock_move_lines_qty_chk CHECK (qty > 0),
    CONSTRAINT stock_move_lines_diff_loc_chk CHECK (from_location_id <> to_location_id),
    CONSTRAINT stock_move_lines_line_uq UNIQUE (move_id, line_no)
);

CREATE INDEX stock_move_lines_move_idx ON stock_move_lines (move_id);

-- ── Transfers ──────────────────────────────────────────────────────────────

CREATE TABLE stock_transfers (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number              varchar(32) NOT NULL,
    from_warehouse_id   uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    to_warehouse_id     uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    status              varchar(32) NOT NULL DEFAULT 'DRAFT',
    notes               text NOT NULL DEFAULT '',
    created_by_user_id  uuid REFERENCES users (id) ON DELETE SET NULL,
    validated_at        timestamptz,
    validated_by_user_id uuid REFERENCES users (id) ON DELETE SET NULL,
    posted_at           timestamptz,
    posted_by_user_id   uuid REFERENCES users (id) ON DELETE SET NULL,
    cancelled_at        timestamptz,
    created_at          timestamptz NOT NULL DEFAULT NOW(),
    updated_at          timestamptz NOT NULL DEFAULT NOW(),
    deleted_at          timestamptz,
    CONSTRAINT stock_transfers_status_chk CHECK (
        status IN ('DRAFT', 'VALIDATED', 'POSTED', 'CANCELLED')
    ),
    CONSTRAINT stock_transfers_warehouses_chk CHECK (from_warehouse_id <> to_warehouse_id)
);

CREATE UNIQUE INDEX stock_transfers_number_uq
    ON stock_transfers (upper(number)) WHERE deleted_at IS NULL;

CREATE INDEX stock_transfers_from_wh_idx ON stock_transfers (from_warehouse_id) WHERE deleted_at IS NULL;
CREATE INDEX stock_transfers_to_wh_idx ON stock_transfers (to_warehouse_id) WHERE deleted_at IS NULL;

CREATE TABLE stock_transfer_lines (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    transfer_id         uuid NOT NULL REFERENCES stock_transfers (id) ON DELETE CASCADE,
    line_no             int NOT NULL,
    product_id          uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    from_location_id    uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    to_location_id      uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    qty                 numeric(14, 3) NOT NULL,
    notes               text NOT NULL DEFAULT '',
    CONSTRAINT stock_transfer_lines_qty_chk CHECK (qty > 0),
    CONSTRAINT stock_transfer_lines_line_uq UNIQUE (transfer_id, line_no)
);

CREATE INDEX stock_transfer_lines_transfer_idx ON stock_transfer_lines (transfer_id);

-- ── Adjustments ────────────────────────────────────────────────────────────

CREATE TABLE stock_adjustments (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number              varchar(32) NOT NULL,
    warehouse_id        uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    status              varchar(32) NOT NULL DEFAULT 'DRAFT',
    reason_code         varchar(64) NOT NULL DEFAULT 'OTHER',
    notes               text NOT NULL DEFAULT '',
    force_negative      boolean NOT NULL DEFAULT false,
    created_by_user_id  uuid REFERENCES users (id) ON DELETE SET NULL,
    validated_at        timestamptz,
    validated_by_user_id uuid REFERENCES users (id) ON DELETE SET NULL,
    posted_at           timestamptz,
    posted_by_user_id   uuid REFERENCES users (id) ON DELETE SET NULL,
    cancelled_at        timestamptz,
    created_at          timestamptz NOT NULL DEFAULT NOW(),
    updated_at          timestamptz NOT NULL DEFAULT NOW(),
    deleted_at          timestamptz,
    CONSTRAINT stock_adjustments_status_chk CHECK (
        status IN ('DRAFT', 'VALIDATED', 'POSTED', 'CANCELLED')
    )
);

CREATE UNIQUE INDEX stock_adjustments_number_uq
    ON stock_adjustments (upper(number)) WHERE deleted_at IS NULL;

CREATE INDEX stock_adjustments_warehouse_idx
    ON stock_adjustments (warehouse_id) WHERE deleted_at IS NULL;

CREATE TABLE stock_adjustment_lines (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    adjustment_id   uuid NOT NULL REFERENCES stock_adjustments (id) ON DELETE CASCADE,
    line_no         int NOT NULL,
    product_id      uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    location_id     uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    qty_delta       numeric(14, 3) NOT NULL,
    notes           text NOT NULL DEFAULT '',
    CONSTRAINT stock_adjustment_lines_delta_chk CHECK (qty_delta <> 0),
    CONSTRAINT stock_adjustment_lines_line_uq UNIQUE (adjustment_id, line_no)
);

CREATE INDEX stock_adjustment_lines_adj_idx ON stock_adjustment_lines (adjustment_id);

-- ── Physical counts ────────────────────────────────────────────────────────

CREATE TABLE physical_counts (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number              varchar(32) NOT NULL,
    warehouse_id        uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    status              varchar(32) NOT NULL DEFAULT 'DRAFT',
    notes               text NOT NULL DEFAULT '',
    created_by_user_id  uuid REFERENCES users (id) ON DELETE SET NULL,
    validated_at        timestamptz,
    validated_by_user_id uuid REFERENCES users (id) ON DELETE SET NULL,
    posted_at           timestamptz,
    posted_by_user_id   uuid REFERENCES users (id) ON DELETE SET NULL,
    cancelled_at        timestamptz,
    created_at          timestamptz NOT NULL DEFAULT NOW(),
    updated_at          timestamptz NOT NULL DEFAULT NOW(),
    deleted_at          timestamptz,
    CONSTRAINT physical_counts_status_chk CHECK (
        status IN ('DRAFT', 'VALIDATED', 'POSTED', 'CANCELLED')
    )
);

CREATE UNIQUE INDEX physical_counts_number_uq
    ON physical_counts (upper(number)) WHERE deleted_at IS NULL;

CREATE INDEX physical_counts_warehouse_idx
    ON physical_counts (warehouse_id) WHERE deleted_at IS NULL;

CREATE TABLE physical_count_lines (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    count_id        uuid NOT NULL REFERENCES physical_counts (id) ON DELETE CASCADE,
    line_no         int NOT NULL,
    product_id      uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    location_id     uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    expected_qty    numeric(14, 3) NOT NULL DEFAULT 0,
    counted_qty     numeric(14, 3) NOT NULL,
    notes           text NOT NULL DEFAULT '',
    CONSTRAINT physical_count_lines_expected_chk CHECK (expected_qty >= 0),
    CONSTRAINT physical_count_lines_counted_chk CHECK (counted_qty >= 0),
    CONSTRAINT physical_count_lines_line_uq UNIQUE (count_id, line_no)
);

CREATE INDEX physical_count_lines_count_idx ON physical_count_lines (count_id);

-- ── Reservations ───────────────────────────────────────────────────────────

CREATE TABLE stock_reservations (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number              varchar(32) NOT NULL,
    warehouse_id        uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    status              varchar(32) NOT NULL DEFAULT 'DRAFT',
    reference           varchar(120) NOT NULL DEFAULT '',
    notes               text NOT NULL DEFAULT '',
    created_by_user_id  uuid REFERENCES users (id) ON DELETE SET NULL,
    validated_at        timestamptz,
    validated_by_user_id uuid REFERENCES users (id) ON DELETE SET NULL,
    posted_at           timestamptz,
    posted_by_user_id   uuid REFERENCES users (id) ON DELETE SET NULL,
    released_at         timestamptz,
    fulfilled_at        timestamptz,
    cancelled_at        timestamptz,
    created_at          timestamptz NOT NULL DEFAULT NOW(),
    updated_at          timestamptz NOT NULL DEFAULT NOW(),
    deleted_at          timestamptz,
    CONSTRAINT stock_reservations_status_chk CHECK (
        status IN ('DRAFT', 'VALIDATED', 'POSTED', 'RELEASED', 'FULFILLED', 'CANCELLED')
    )
);

CREATE UNIQUE INDEX stock_reservations_number_uq
    ON stock_reservations (upper(number)) WHERE deleted_at IS NULL;

CREATE INDEX stock_reservations_warehouse_idx
    ON stock_reservations (warehouse_id) WHERE deleted_at IS NULL;

CREATE TABLE stock_reservation_lines (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id  uuid NOT NULL REFERENCES stock_reservations (id) ON DELETE CASCADE,
    line_no         int NOT NULL,
    product_id      uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    location_id     uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    qty             numeric(14, 3) NOT NULL,
    notes           text NOT NULL DEFAULT '',
    CONSTRAINT stock_reservation_lines_qty_chk CHECK (qty > 0),
    CONSTRAINT stock_reservation_lines_line_uq UNIQUE (reservation_id, line_no)
);

CREATE INDEX stock_reservation_lines_res_idx ON stock_reservation_lines (reservation_id);

COMMENT ON TABLE stock_balances IS 'On-hand and reserved qty per warehouse bin and product.';
COMMENT ON TABLE stock_movements IS 'Immutable inventory ledger written on document post.';
