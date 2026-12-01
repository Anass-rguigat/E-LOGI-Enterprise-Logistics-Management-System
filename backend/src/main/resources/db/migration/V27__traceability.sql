-- Traceability & control: lots, serials, balance grain, alerts, audit.

ALTER TABLE products
    ADD COLUMN tracking_mode varchar(16) NOT NULL DEFAULT 'NONE',
    ADD COLUMN shelf_life_days int;

ALTER TABLE products
    ADD CONSTRAINT products_tracking_mode_chk CHECK (tracking_mode IN ('NONE', 'LOT', 'SERIAL')),
    ADD CONSTRAINT products_shelf_life_days_chk CHECK (shelf_life_days IS NULL OR shelf_life_days > 0);

CREATE TABLE stock_lots (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id       uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    lot_code         varchar(64) NOT NULL,
    manufactured_on  date,
    expires_on       date,
    notes            text NOT NULL DEFAULT '',
    created_at       timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT stock_lots_code_uq UNIQUE (product_id, lot_code)
);

CREATE INDEX stock_lots_product_idx ON stock_lots (product_id);
CREATE INDEX stock_lots_expires_idx ON stock_lots (expires_on) WHERE expires_on IS NOT NULL;

CREATE TABLE stock_serials (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id    uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    serial_code   varchar(128) NOT NULL,
    lot_id        uuid REFERENCES stock_lots (id) ON DELETE SET NULL,
    warehouse_id  uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    location_id   uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    status        varchar(16) NOT NULL DEFAULT 'AVAILABLE',
    created_at    timestamptz NOT NULL DEFAULT NOW(),
    updated_at    timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT stock_serials_code_uq UNIQUE (product_id, serial_code),
    CONSTRAINT stock_serials_status_chk CHECK (status IN ('AVAILABLE', 'RESERVED', 'CONSUMED'))
);

CREATE INDEX stock_serials_product_idx ON stock_serials (product_id);
CREATE INDEX stock_serials_location_idx ON stock_serials (warehouse_id, location_id);
CREATE INDEX stock_serials_status_idx ON stock_serials (status);

-- Balance grain: add lot_id
ALTER TABLE stock_balances ADD COLUMN lot_id uuid REFERENCES stock_lots (id) ON DELETE RESTRICT;

DROP INDEX stock_balances_uq;
CREATE UNIQUE INDEX stock_balances_uq
    ON stock_balances (
        warehouse_id,
        location_id,
        product_id,
        COALESCE(lot_id, '00000000-0000-0000-0000-000000000000')
    );

CREATE INDEX stock_balances_lot_idx ON stock_balances (lot_id) WHERE lot_id IS NOT NULL;

ALTER TABLE stock_movements
    ADD COLUMN lot_id uuid REFERENCES stock_lots (id) ON DELETE SET NULL,
    ADD COLUMN serial_id uuid REFERENCES stock_serials (id) ON DELETE SET NULL;

CREATE INDEX stock_movements_lot_idx ON stock_movements (lot_id) WHERE lot_id IS NOT NULL;
CREATE INDEX stock_movements_serial_idx ON stock_movements (serial_id) WHERE serial_id IS NOT NULL;

-- Document lines: lot_id
ALTER TABLE inventory_receipt_lines ADD COLUMN lot_id uuid REFERENCES stock_lots (id) ON DELETE RESTRICT;
ALTER TABLE stock_move_lines ADD COLUMN lot_id uuid REFERENCES stock_lots (id) ON DELETE RESTRICT;
ALTER TABLE stock_transfer_lines ADD COLUMN lot_id uuid REFERENCES stock_lots (id) ON DELETE RESTRICT;
ALTER TABLE stock_adjustment_lines ADD COLUMN lot_id uuid REFERENCES stock_lots (id) ON DELETE RESTRICT;
ALTER TABLE physical_count_lines ADD COLUMN lot_id uuid REFERENCES stock_lots (id) ON DELETE RESTRICT;
ALTER TABLE stock_reservation_lines ADD COLUMN lot_id uuid REFERENCES stock_lots (id) ON DELETE RESTRICT;

-- Serial codes attached to document lines (polymorphic by document_type + line_id)
CREATE TABLE inventory_line_serials (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    document_type   varchar(32) NOT NULL,
    line_id         uuid NOT NULL,
    serial_code     varchar(128) NOT NULL,
    CONSTRAINT inventory_line_serials_uq UNIQUE (document_type, line_id, serial_code),
    CONSTRAINT inventory_line_serials_doc_chk CHECK (
        document_type IN ('RECEIPT', 'MOVE', 'TRANSFER', 'ADJUSTMENT', 'COUNT', 'RESERVATION')
    )
);

CREATE INDEX inventory_line_serials_line_idx ON inventory_line_serials (document_type, line_id);

CREATE TABLE stock_alerts (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    alert_type         varchar(32) NOT NULL,
    severity           varchar(16) NOT NULL DEFAULT 'WARNING',
    warehouse_id       uuid NOT NULL REFERENCES warehouses (id) ON DELETE CASCADE,
    product_id         uuid NOT NULL REFERENCES products (id) ON DELETE CASCADE,
    location_id        uuid REFERENCES warehouse_locations (id) ON DELETE SET NULL,
    lot_id             uuid REFERENCES stock_lots (id) ON DELETE SET NULL,
    qty_on_hand        numeric(14, 3),
    threshold_value    numeric(14, 3),
    expires_on         date,
    status             varchar(16) NOT NULL DEFAULT 'OPEN',
    message            text NOT NULL DEFAULT '',
    detected_at        timestamptz NOT NULL DEFAULT NOW(),
    acknowledged_at    timestamptz,
    acknowledged_by    uuid REFERENCES users (id) ON DELETE SET NULL,
    resolved_at        timestamptz,
    CONSTRAINT stock_alerts_type_chk CHECK (
        alert_type IN ('BELOW_MIN', 'ABOVE_MAX', 'EXPIRING', 'EXPIRED')
    ),
    CONSTRAINT stock_alerts_severity_chk CHECK (severity IN ('INFO', 'WARNING', 'CRITICAL')),
    CONSTRAINT stock_alerts_status_chk CHECK (status IN ('OPEN', 'ACKNOWLEDGED', 'RESOLVED'))
);

CREATE UNIQUE INDEX stock_alerts_open_uq
    ON stock_alerts (
        alert_type,
        warehouse_id,
        product_id,
        COALESCE(location_id, '00000000-0000-0000-0000-000000000000'),
        COALESCE(lot_id, '00000000-0000-0000-0000-000000000000')
    )
    WHERE status = 'OPEN';

CREATE INDEX stock_alerts_status_idx ON stock_alerts (status, detected_at DESC);
CREATE INDEX stock_alerts_warehouse_idx ON stock_alerts (warehouse_id);

CREATE TABLE inventory_audit_events (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    occurred_at      timestamptz NOT NULL DEFAULT NOW(),
    actor_user_id    uuid REFERENCES users (id) ON DELETE SET NULL,
    action           varchar(64) NOT NULL,
    entity_type      varchar(64) NOT NULL,
    entity_id        uuid NOT NULL,
    document_type    varchar(32),
    document_number  varchar(32),
    warehouse_id     uuid,
    product_id       uuid,
    payload          jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX inventory_audit_events_occurred_idx ON inventory_audit_events (occurred_at DESC);
CREATE INDEX inventory_audit_events_entity_idx ON inventory_audit_events (entity_type, entity_id);
CREATE INDEX inventory_audit_events_action_idx ON inventory_audit_events (action);
CREATE INDEX inventory_audit_events_product_idx ON inventory_audit_events (product_id) WHERE product_id IS NOT NULL;
CREATE INDEX inventory_audit_events_warehouse_idx ON inventory_audit_events (warehouse_id) WHERE warehouse_id IS NOT NULL;
