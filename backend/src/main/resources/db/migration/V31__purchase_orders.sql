-- Purchase orders: from approved PR or direct; supplier + priced lines.

CREATE TABLE purchase_orders (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number                  varchar(32) NOT NULL,
    supplier_id             uuid NOT NULL REFERENCES suppliers (id) ON DELETE RESTRICT,
    warehouse_id            uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    purchase_request_id     uuid REFERENCES purchase_requests (id) ON DELETE SET NULL,
    status                  varchar(32) NOT NULL DEFAULT 'DRAFT',
    currency_code           varchar(3) NOT NULL DEFAULT 'MAD',
    expected_delivery_date  date,
    notes                   text NOT NULL DEFAULT '',
    created_by_user_id      uuid REFERENCES users (id) ON DELETE SET NULL,
    created_at              timestamptz NOT NULL DEFAULT NOW(),
    updated_at              timestamptz NOT NULL DEFAULT NOW(),
    deleted_at              timestamptz,
    CONSTRAINT purchase_orders_status_chk CHECK (
        status IN ('DRAFT', 'SUBMITTED', 'APPROVED', 'CANCELLED', 'CLOSED')
    )
);

CREATE UNIQUE INDEX purchase_orders_number_uq
    ON purchase_orders (upper(number))
    WHERE deleted_at IS NULL;

CREATE INDEX purchase_orders_supplier_idx
    ON purchase_orders (supplier_id)
    WHERE deleted_at IS NULL;

CREATE INDEX purchase_orders_warehouse_idx
    ON purchase_orders (warehouse_id)
    WHERE deleted_at IS NULL;

CREATE INDEX purchase_orders_pr_idx
    ON purchase_orders (purchase_request_id)
    WHERE deleted_at IS NULL AND purchase_request_id IS NOT NULL;

CREATE INDEX purchase_orders_status_idx
    ON purchase_orders (status)
    WHERE deleted_at IS NULL;

CREATE TABLE purchase_order_lines (
    id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_order_id        uuid NOT NULL REFERENCES purchase_orders (id) ON DELETE CASCADE,
    line_no                  int NOT NULL,
    product_id               uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    purchase_request_line_id uuid REFERENCES purchase_request_lines (id) ON DELETE SET NULL,
    qty                      numeric(14, 3) NOT NULL,
    unit_price               numeric(14, 4) NOT NULL DEFAULT 0,
    notes                    text NOT NULL DEFAULT '',
    CONSTRAINT purchase_order_lines_qty_chk CHECK (qty > 0),
    CONSTRAINT purchase_order_lines_price_chk CHECK (unit_price >= 0),
    CONSTRAINT purchase_order_lines_line_uq UNIQUE (purchase_order_id, line_no)
);

CREATE INDEX purchase_order_lines_po_idx ON purchase_order_lines (purchase_order_id);
CREATE INDEX purchase_order_lines_product_idx ON purchase_order_lines (product_id);

COMMENT ON TABLE purchase_orders IS 'Purchase order linked to supplier; optional source PR.';
