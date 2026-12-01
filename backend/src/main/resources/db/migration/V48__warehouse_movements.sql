-- Unified warehouse movement documents (putaway, replenish, pick, pack, relocate, transfer).

ALTER TABLE stock_movements DROP CONSTRAINT IF EXISTS stock_movements_type_chk;
ALTER TABLE stock_movements
    ADD CONSTRAINT stock_movements_type_chk CHECK (
        movement_type IN (
            'RECEIPT', 'PUTAWAY', 'MOVE', 'ADJUST',
            'RESERVE', 'RELEASE', 'BLOCK', 'UNBLOCK',
            'DAMAGE', 'QUARANTINE', 'RELEASE_HOLD',
            'TRANSFER_OUT', 'TRANSFER_IN'
        )
    );

CREATE TABLE warehouse_movements (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number               varchar(32) NOT NULL,
    movement_type        varchar(32) NOT NULL,
    from_warehouse_id    uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    to_warehouse_id      uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    status               varchar(32) NOT NULL DEFAULT 'DRAFT',
    reason               text NOT NULL DEFAULT '',
    reference            varchar(128),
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
    CONSTRAINT warehouse_movements_type_chk CHECK (
        movement_type IN ('RELOCATE', 'PUTAWAY', 'REPLENISH', 'PICK', 'PACK', 'TRANSFER')
    ),
    CONSTRAINT warehouse_movements_status_chk CHECK (
        status IN ('DRAFT', 'VALIDATED', 'APPROVED', 'POSTED', 'CANCELLED')
    ),
    CONSTRAINT warehouse_movements_transfer_chk CHECK (
        (movement_type = 'TRANSFER' AND from_warehouse_id <> to_warehouse_id)
        OR (movement_type <> 'TRANSFER' AND from_warehouse_id = to_warehouse_id)
    )
);

CREATE UNIQUE INDEX warehouse_movements_number_uq
    ON warehouse_movements (upper(number))
    WHERE deleted_at IS NULL;

CREATE INDEX warehouse_movements_wh_status_idx
    ON warehouse_movements (from_warehouse_id, status)
    WHERE deleted_at IS NULL;

CREATE TABLE warehouse_movement_lines (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    movement_id          uuid NOT NULL REFERENCES warehouse_movements (id) ON DELETE CASCADE,
    line_no              integer NOT NULL,
    product_id           uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    lot_id               uuid REFERENCES stock_lots (id) ON DELETE SET NULL,
    from_location_id     uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    to_location_id       uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    qty                  numeric(14, 3) NOT NULL,
    serial_codes         text NOT NULL DEFAULT '',
    notes                text NOT NULL DEFAULT '',
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT warehouse_movement_lines_line_no_chk CHECK (line_no > 0),
    CONSTRAINT warehouse_movement_lines_qty_chk CHECK (qty > 0),
    CONSTRAINT warehouse_movement_lines_uq UNIQUE (movement_id, line_no)
);

CREATE INDEX warehouse_movement_lines_movement_idx ON warehouse_movement_lines (movement_id);
