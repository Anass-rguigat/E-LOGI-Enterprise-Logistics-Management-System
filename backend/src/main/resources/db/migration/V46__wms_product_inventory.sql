-- Product master gaps + logistics WMS stock ledger (own-org, no commerce PO/GRN).

-- ── Product master extensions ───────────────────────────────────────────────
ALTER TABLE products
    ADD COLUMN IF NOT EXISTS internal_ref varchar(64),
    ADD COLUMN IF NOT EXISTS qr_payload varchar(512),
    ADD COLUMN IF NOT EXISTS standard_cost numeric(14, 4),
    ADD COLUMN IF NOT EXISTS currency varchar(3) NOT NULL DEFAULT 'MAD';

ALTER TABLE products
    DROP CONSTRAINT IF EXISTS products_standard_cost_chk;
ALTER TABLE products
    ADD CONSTRAINT products_standard_cost_chk
        CHECK (standard_cost IS NULL OR standard_cost >= 0);

CREATE UNIQUE INDEX IF NOT EXISTS products_internal_ref_uq
    ON products (upper(internal_ref))
    WHERE deleted_at IS NULL AND internal_ref IS NOT NULL AND internal_ref <> '';

UPDATE products
SET qr_payload = coalesce(nullif(barcode, ''), sku)
WHERE qr_payload IS NULL OR qr_payload = '';

CREATE TABLE unit_conversions (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    from_uom_id     uuid NOT NULL REFERENCES units_of_measure (id) ON DELETE RESTRICT,
    to_uom_id       uuid NOT NULL REFERENCES units_of_measure (id) ON DELETE RESTRICT,
    factor          numeric(18, 6) NOT NULL,
    description     text NOT NULL DEFAULT '',
    active          boolean NOT NULL DEFAULT true,
    created_at      timestamptz NOT NULL DEFAULT NOW(),
    updated_at      timestamptz NOT NULL DEFAULT NOW(),
    deleted_at      timestamptz,
    CONSTRAINT unit_conversions_factor_chk CHECK (factor > 0),
    CONSTRAINT unit_conversions_distinct_chk CHECK (from_uom_id <> to_uom_id)
);

CREATE UNIQUE INDEX unit_conversions_pair_uq
    ON unit_conversions (from_uom_id, to_uom_id)
    WHERE deleted_at IS NULL;

-- ── Stock lots / serials ────────────────────────────────────────────────────
CREATE TABLE stock_lots (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id       uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    lot_code         varchar(64) NOT NULL,
    manufactured_on  date,
    expires_on       date,
    status           varchar(32) NOT NULL DEFAULT 'ACTIVE',
    notes            text NOT NULL DEFAULT '',
    created_at       timestamptz NOT NULL DEFAULT NOW(),
    updated_at       timestamptz NOT NULL DEFAULT NOW(),
    deleted_at       timestamptz,
    CONSTRAINT stock_lots_status_chk CHECK (status IN ('ACTIVE', 'EXPIRED', 'CLOSED'))
);

CREATE UNIQUE INDEX stock_lots_product_code_uq
    ON stock_lots (product_id, upper(lot_code))
    WHERE deleted_at IS NULL;

CREATE INDEX stock_lots_product_idx ON stock_lots (product_id) WHERE deleted_at IS NULL;
CREATE INDEX stock_lots_expires_idx ON stock_lots (expires_on) WHERE deleted_at IS NULL;

CREATE TABLE stock_serials (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id       uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    lot_id           uuid REFERENCES stock_lots (id) ON DELETE SET NULL,
    serial_code      varchar(128) NOT NULL,
    status           varchar(32) NOT NULL DEFAULT 'AVAILABLE',
    location_id      uuid REFERENCES warehouse_locations (id) ON DELETE SET NULL,
    notes            text NOT NULL DEFAULT '',
    created_at       timestamptz NOT NULL DEFAULT NOW(),
    updated_at       timestamptz NOT NULL DEFAULT NOW(),
    deleted_at       timestamptz,
    CONSTRAINT stock_serials_status_chk CHECK (
        status IN ('AVAILABLE', 'RESERVED', 'BLOCKED', 'SHIPPED', 'SCRAPPED')
    )
);

CREATE UNIQUE INDEX stock_serials_product_code_uq
    ON stock_serials (product_id, upper(serial_code))
    WHERE deleted_at IS NULL;

CREATE INDEX stock_serials_product_idx ON stock_serials (product_id) WHERE deleted_at IS NULL;
CREATE INDEX stock_serials_location_idx ON stock_serials (location_id) WHERE deleted_at IS NULL;

-- ── Balances / movements / reservations / alerts ────────────────────────────
CREATE TABLE stock_balances (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    warehouse_id     uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    location_id      uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    product_id       uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    lot_id           uuid REFERENCES stock_lots (id) ON DELETE RESTRICT,
    qty_on_hand      numeric(14, 3) NOT NULL DEFAULT 0,
    qty_reserved     numeric(14, 3) NOT NULL DEFAULT 0,
    qty_blocked      numeric(14, 3) NOT NULL DEFAULT 0,
    created_at       timestamptz NOT NULL DEFAULT NOW(),
    updated_at       timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT stock_balances_qty_chk CHECK (
        qty_on_hand >= 0 AND qty_reserved >= 0 AND qty_blocked >= 0
        AND qty_reserved + qty_blocked <= qty_on_hand
    )
);

CREATE UNIQUE INDEX stock_balances_grain_uq
    ON stock_balances (
        warehouse_id,
        location_id,
        product_id,
        coalesce(lot_id, '00000000-0000-0000-0000-000000000000'::uuid)
    );

CREATE INDEX stock_balances_product_wh_idx ON stock_balances (product_id, warehouse_id);
CREATE INDEX stock_balances_location_idx ON stock_balances (location_id);

CREATE TABLE stock_movements (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    movement_type        varchar(32) NOT NULL,
    warehouse_id         uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    product_id           uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    lot_id               uuid REFERENCES stock_lots (id) ON DELETE SET NULL,
    from_location_id     uuid REFERENCES warehouse_locations (id) ON DELETE SET NULL,
    to_location_id       uuid REFERENCES warehouse_locations (id) ON DELETE SET NULL,
    qty                  numeric(14, 3) NOT NULL,
    reason               text NOT NULL DEFAULT '',
    reference            varchar(128),
    created_by_user_id   uuid,
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT stock_movements_type_chk CHECK (
        movement_type IN (
            'RECEIPT', 'PUTAWAY', 'MOVE', 'ADJUST',
            'RESERVE', 'RELEASE', 'BLOCK', 'UNBLOCK',
            'DAMAGE', 'QUARANTINE', 'RELEASE_HOLD'
        )
    ),
    CONSTRAINT stock_movements_qty_chk CHECK (qty > 0)
);

CREATE INDEX stock_movements_wh_created_idx ON stock_movements (warehouse_id, created_at DESC);
CREATE INDEX stock_movements_product_idx ON stock_movements (product_id, created_at DESC);

CREATE TABLE stock_reservations (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    warehouse_id     uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    location_id      uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    product_id       uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    lot_id           uuid REFERENCES stock_lots (id) ON DELETE SET NULL,
    balance_id       uuid NOT NULL REFERENCES stock_balances (id) ON DELETE RESTRICT,
    qty              numeric(14, 3) NOT NULL,
    status           varchar(32) NOT NULL DEFAULT 'OPEN',
    reference        varchar(128),
    notes            text NOT NULL DEFAULT '',
    created_at       timestamptz NOT NULL DEFAULT NOW(),
    updated_at       timestamptz NOT NULL DEFAULT NOW(),
    released_at      timestamptz,
    CONSTRAINT stock_reservations_qty_chk CHECK (qty > 0),
    CONSTRAINT stock_reservations_status_chk CHECK (status IN ('OPEN', 'RELEASED', 'CONSUMED'))
);

CREATE INDEX stock_reservations_open_idx
    ON stock_reservations (warehouse_id, product_id)
    WHERE status = 'OPEN';

CREATE TABLE stock_alerts (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    alert_type       varchar(32) NOT NULL,
    warehouse_id     uuid REFERENCES warehouses (id) ON DELETE CASCADE,
    product_id       uuid NOT NULL REFERENCES products (id) ON DELETE CASCADE,
    lot_id           uuid REFERENCES stock_lots (id) ON DELETE SET NULL,
    message          text NOT NULL,
    severity         varchar(16) NOT NULL DEFAULT 'WARN',
    acknowledged     boolean NOT NULL DEFAULT false,
    created_at       timestamptz NOT NULL DEFAULT NOW(),
    updated_at       timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT stock_alerts_type_chk CHECK (
        alert_type IN ('BELOW_MIN', 'ABOVE_MAX', 'EXPIRING')
    ),
    CONSTRAINT stock_alerts_severity_chk CHECK (severity IN ('INFO', 'WARN', 'CRITICAL'))
);

CREATE INDEX stock_alerts_open_idx
    ON stock_alerts (product_id, warehouse_id)
    WHERE acknowledged = false;
