-- Supplier invoices: 3-way match vs PO + posted GRN (received_qty).

ALTER TABLE purchase_order_lines
    ADD COLUMN invoiced_qty numeric(14, 3) NOT NULL DEFAULT 0;

ALTER TABLE purchase_order_lines
    ADD CONSTRAINT purchase_order_lines_invoiced_qty_chk CHECK (invoiced_qty >= 0);

CREATE TABLE supplier_invoices (
    id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number                 varchar(32) NOT NULL,
    supplier_id            uuid NOT NULL REFERENCES suppliers (id) ON DELETE RESTRICT,
    purchase_order_id      uuid NOT NULL REFERENCES purchase_orders (id) ON DELETE RESTRICT,
    status                 varchar(32) NOT NULL DEFAULT 'DRAFT',
    currency_code          varchar(3) NOT NULL DEFAULT 'MAD',
    invoice_date           date,
    supplier_invoice_ref   varchar(120) NOT NULL DEFAULT '',
    notes                  text NOT NULL DEFAULT '',
    match_notes            text NOT NULL DEFAULT '',
    created_by_user_id     uuid REFERENCES users (id) ON DELETE SET NULL,
    submitted_at           timestamptz,
    matched_at             timestamptz,
    paid_at                timestamptz,
    created_at             timestamptz NOT NULL DEFAULT NOW(),
    updated_at             timestamptz NOT NULL DEFAULT NOW(),
    deleted_at             timestamptz,
    CONSTRAINT supplier_invoices_status_chk CHECK (
        status IN ('DRAFT', 'SUBMITTED', 'MATCHED', 'DISPUTED', 'CANCELLED', 'PAID')
    )
);

CREATE UNIQUE INDEX supplier_invoices_number_uq
    ON supplier_invoices (upper(number))
    WHERE deleted_at IS NULL;

CREATE INDEX supplier_invoices_supplier_idx
    ON supplier_invoices (supplier_id)
    WHERE deleted_at IS NULL;

CREATE INDEX supplier_invoices_po_idx
    ON supplier_invoices (purchase_order_id)
    WHERE deleted_at IS NULL;

CREATE INDEX supplier_invoices_status_idx
    ON supplier_invoices (status)
    WHERE deleted_at IS NULL;

CREATE TABLE supplier_invoice_lines (
    id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    supplier_invoice_id   uuid NOT NULL REFERENCES supplier_invoices (id) ON DELETE CASCADE,
    line_no               int NOT NULL,
    product_id            uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    purchase_order_line_id uuid NOT NULL REFERENCES purchase_order_lines (id) ON DELETE RESTRICT,
    qty                   numeric(14, 3) NOT NULL,
    unit_price            numeric(14, 4) NOT NULL DEFAULT 0,
    notes                 text NOT NULL DEFAULT '',
    CONSTRAINT supplier_invoice_lines_qty_chk CHECK (qty > 0),
    CONSTRAINT supplier_invoice_lines_price_chk CHECK (unit_price >= 0),
    CONSTRAINT supplier_invoice_lines_line_uq UNIQUE (supplier_invoice_id, line_no)
);

CREATE INDEX supplier_invoice_lines_inv_idx ON supplier_invoice_lines (supplier_invoice_id);
CREATE INDEX supplier_invoice_lines_po_line_idx ON supplier_invoice_lines (purchase_order_line_id);

COMMENT ON TABLE supplier_invoices IS 'Supplier invoice matched against PO and posted receipts.';
