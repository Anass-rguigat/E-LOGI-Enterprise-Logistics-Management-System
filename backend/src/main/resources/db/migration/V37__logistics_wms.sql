-- 3PL logistics: cargo clients, inbound ASN, receive into client-owned stock.

CREATE TABLE logistics_clients (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code             varchar(32) NOT NULL,
    name             varchar(200) NOT NULL,
    status           varchar(32) NOT NULL DEFAULT 'ACTIVE',
    legal_name       varchar(200) NOT NULL DEFAULT '',
    tax_id           varchar(64) NOT NULL DEFAULT '',
    email            varchar(320) NOT NULL DEFAULT '',
    phone            varchar(40) NOT NULL DEFAULT '',
    website          varchar(320) NOT NULL DEFAULT '',
    contact_name     varchar(120) NOT NULL DEFAULT '',
    contact_email    varchar(320) NOT NULL DEFAULT '',
    contact_phone    varchar(40) NOT NULL DEFAULT '',
    address_line1    varchar(200) NOT NULL DEFAULT '',
    address_line2    varchar(200) NOT NULL DEFAULT '',
    city             varchar(100) NOT NULL DEFAULT '',
    region           varchar(100) NOT NULL DEFAULT '',
    postal_code      varchar(32) NOT NULL DEFAULT '',
    country_code     varchar(2) NOT NULL DEFAULT '',
    notes            text NOT NULL DEFAULT '',
    created_at       timestamptz NOT NULL DEFAULT NOW(),
    updated_at       timestamptz NOT NULL DEFAULT NOW(),
    deleted_at       timestamptz,
    CONSTRAINT logistics_clients_status_chk CHECK (status IN ('ACTIVE', 'INACTIVE', 'BLOCKED'))
);

CREATE UNIQUE INDEX logistics_clients_code_uq
    ON logistics_clients (upper(code))
    WHERE deleted_at IS NULL;

CREATE INDEX logistics_clients_status_idx
    ON logistics_clients (status)
    WHERE deleted_at IS NULL;

CREATE TABLE inbound_orders (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number              varchar(32) NOT NULL,
    client_id           uuid NOT NULL REFERENCES logistics_clients (id) ON DELETE RESTRICT,
    warehouse_id        uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    status              varchar(32) NOT NULL DEFAULT 'DRAFT',
    expected_at         date,
    external_reference  varchar(120) NOT NULL DEFAULT '',
    notes               text NOT NULL DEFAULT '',
    created_by_user_id  uuid REFERENCES users (id) ON DELETE SET NULL,
    confirmed_at        timestamptz,
    confirmed_by_user_id uuid REFERENCES users (id) ON DELETE SET NULL,
    cancelled_at        timestamptz,
    created_at          timestamptz NOT NULL DEFAULT NOW(),
    updated_at          timestamptz NOT NULL DEFAULT NOW(),
    deleted_at          timestamptz,
    CONSTRAINT inbound_orders_status_chk CHECK (
        status IN ('DRAFT', 'CONFIRMED', 'CANCELLED', 'CLOSED')
    )
);

CREATE UNIQUE INDEX inbound_orders_number_uq
    ON inbound_orders (upper(number)) WHERE deleted_at IS NULL;

CREATE INDEX inbound_orders_client_idx ON inbound_orders (client_id) WHERE deleted_at IS NULL;
CREATE INDEX inbound_orders_warehouse_idx ON inbound_orders (warehouse_id) WHERE deleted_at IS NULL;
CREATE INDEX inbound_orders_status_idx ON inbound_orders (status) WHERE deleted_at IS NULL;

CREATE TABLE inbound_order_lines (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    inbound_order_id  uuid NOT NULL REFERENCES inbound_orders (id) ON DELETE CASCADE,
    line_no           int NOT NULL,
    product_id        uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    qty_expected      numeric(14, 3) NOT NULL,
    qty_received      numeric(14, 3) NOT NULL DEFAULT 0,
    notes             text NOT NULL DEFAULT '',
    CONSTRAINT inbound_order_lines_qty_chk CHECK (qty_expected > 0 AND qty_received >= 0),
    CONSTRAINT inbound_order_lines_uq UNIQUE (inbound_order_id, line_no)
);

CREATE INDEX inbound_order_lines_product_idx ON inbound_order_lines (product_id);

CREATE TABLE inbound_receipts (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number              varchar(32) NOT NULL,
    inbound_order_id    uuid NOT NULL REFERENCES inbound_orders (id) ON DELETE RESTRICT,
    client_id           uuid NOT NULL REFERENCES logistics_clients (id) ON DELETE RESTRICT,
    warehouse_id        uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    status              varchar(32) NOT NULL DEFAULT 'DRAFT',
    external_reference  varchar(120) NOT NULL DEFAULT '',
    notes               text NOT NULL DEFAULT '',
    created_by_user_id  uuid REFERENCES users (id) ON DELETE SET NULL,
    posted_at           timestamptz,
    posted_by_user_id   uuid REFERENCES users (id) ON DELETE SET NULL,
    cancelled_at        timestamptz,
    created_at          timestamptz NOT NULL DEFAULT NOW(),
    updated_at          timestamptz NOT NULL DEFAULT NOW(),
    deleted_at          timestamptz,
    CONSTRAINT inbound_receipts_status_chk CHECK (
        status IN ('DRAFT', 'POSTED', 'CANCELLED')
    )
);

CREATE UNIQUE INDEX inbound_receipts_number_uq
    ON inbound_receipts (upper(number)) WHERE deleted_at IS NULL;

CREATE INDEX inbound_receipts_order_idx ON inbound_receipts (inbound_order_id) WHERE deleted_at IS NULL;

CREATE TABLE inbound_receipt_lines (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    inbound_receipt_id   uuid NOT NULL REFERENCES inbound_receipts (id) ON DELETE CASCADE,
    line_no              int NOT NULL,
    inbound_order_line_id uuid NOT NULL REFERENCES inbound_order_lines (id) ON DELETE RESTRICT,
    product_id           uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    location_id          uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    qty                  numeric(14, 3) NOT NULL,
    notes                text NOT NULL DEFAULT '',
    CONSTRAINT inbound_receipt_lines_qty_chk CHECK (qty > 0),
    CONSTRAINT inbound_receipt_lines_uq UNIQUE (inbound_receipt_id, line_no)
);

CREATE TABLE stock_balances (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id       uuid NOT NULL REFERENCES logistics_clients (id) ON DELETE RESTRICT,
    warehouse_id    uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    location_id     uuid NOT NULL REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    product_id      uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    qty_on_hand     numeric(14, 3) NOT NULL DEFAULT 0,
    updated_at      timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT stock_balances_on_hand_chk CHECK (qty_on_hand >= 0)
);

CREATE UNIQUE INDEX stock_balances_uq
    ON stock_balances (client_id, warehouse_id, location_id, product_id);

CREATE INDEX stock_balances_client_idx ON stock_balances (client_id);
CREATE INDEX stock_balances_warehouse_idx ON stock_balances (warehouse_id);
CREATE INDEX stock_balances_product_idx ON stock_balances (product_id);

CREATE TABLE stock_movements (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    movement_type       varchar(32) NOT NULL,
    client_id           uuid NOT NULL REFERENCES logistics_clients (id) ON DELETE RESTRICT,
    warehouse_id        uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    product_id          uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    location_id         uuid REFERENCES warehouse_locations (id) ON DELETE RESTRICT,
    qty                 numeric(14, 3) NOT NULL,
    document_type       varchar(32) NOT NULL,
    document_id         uuid NOT NULL,
    document_number     varchar(32) NOT NULL,
    line_id             uuid,
    notes               text NOT NULL DEFAULT '',
    posted_at           timestamptz NOT NULL DEFAULT NOW(),
    posted_by_user_id   uuid REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT stock_movements_qty_chk CHECK (qty <> 0),
    CONSTRAINT stock_movements_type_chk CHECK (movement_type IN ('INBOUND', 'OUTBOUND', 'ADJUSTMENT'))
);

CREATE INDEX stock_movements_client_idx ON stock_movements (client_id, posted_at DESC);
CREATE INDEX stock_movements_warehouse_idx ON stock_movements (warehouse_id, posted_at DESC);
CREATE INDEX stock_movements_document_idx ON stock_movements (document_type, document_id);
