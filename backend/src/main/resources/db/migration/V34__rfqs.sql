-- RFQ + supplier quotations: approved PR → invite suppliers → collect quotes → award → PO.

CREATE TABLE rfqs (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number               varchar(32) NOT NULL,
    purchase_request_id  uuid NOT NULL REFERENCES purchase_requests (id) ON DELETE RESTRICT,
    warehouse_id         uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    status               varchar(32) NOT NULL DEFAULT 'DRAFT',
    notes                text NOT NULL DEFAULT '',
    response_due_date    date,
    created_by_user_id   uuid REFERENCES users (id) ON DELETE SET NULL,
    sent_at              timestamptz,
    awarded_at           timestamptz,
    awarded_quotation_id uuid,
    created_purchase_order_id uuid REFERENCES purchase_orders (id) ON DELETE SET NULL,
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    deleted_at           timestamptz,
    CONSTRAINT rfqs_status_chk CHECK (
        status IN ('DRAFT', 'SENT', 'AWARDED', 'CANCELLED')
    )
);

CREATE UNIQUE INDEX rfqs_number_uq
    ON rfqs (upper(number))
    WHERE deleted_at IS NULL;

CREATE INDEX rfqs_pr_idx
    ON rfqs (purchase_request_id)
    WHERE deleted_at IS NULL;

CREATE INDEX rfqs_warehouse_idx
    ON rfqs (warehouse_id)
    WHERE deleted_at IS NULL;

CREATE INDEX rfqs_status_idx
    ON rfqs (status)
    WHERE deleted_at IS NULL;

CREATE TABLE rfq_quotations (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    rfq_id          uuid NOT NULL REFERENCES rfqs (id) ON DELETE CASCADE,
    supplier_id     uuid NOT NULL REFERENCES suppliers (id) ON DELETE RESTRICT,
    status          varchar(32) NOT NULL DEFAULT 'INVITED',
    currency_code   varchar(3) NOT NULL DEFAULT 'MAD',
    valid_until     date,
    notes           text NOT NULL DEFAULT '',
    submitted_at    timestamptz,
    created_at      timestamptz NOT NULL DEFAULT NOW(),
    updated_at      timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT rfq_quotations_status_chk CHECK (
        status IN ('INVITED', 'SUBMITTED', 'SELECTED', 'REJECTED')
    ),
    CONSTRAINT rfq_quotations_supplier_uq UNIQUE (rfq_id, supplier_id)
);

CREATE INDEX rfq_quotations_rfq_idx ON rfq_quotations (rfq_id);
CREATE INDEX rfq_quotations_supplier_idx ON rfq_quotations (supplier_id);

CREATE TABLE rfq_quotation_lines (
    id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    quotation_id             uuid NOT NULL REFERENCES rfq_quotations (id) ON DELETE CASCADE,
    line_no                  int NOT NULL,
    product_id               uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    purchase_request_line_id uuid REFERENCES purchase_request_lines (id) ON DELETE SET NULL,
    qty                      numeric(14, 3) NOT NULL,
    unit_price               numeric(14, 4) NOT NULL DEFAULT 0,
    notes                    text NOT NULL DEFAULT '',
    CONSTRAINT rfq_quotation_lines_qty_chk CHECK (qty > 0),
    CONSTRAINT rfq_quotation_lines_price_chk CHECK (unit_price >= 0),
    CONSTRAINT rfq_quotation_lines_line_uq UNIQUE (quotation_id, line_no)
);

CREATE INDEX rfq_quotation_lines_quote_idx ON rfq_quotation_lines (quotation_id);
CREATE INDEX rfq_quotation_lines_product_idx ON rfq_quotation_lines (product_id);

ALTER TABLE rfqs
    ADD CONSTRAINT rfqs_awarded_quotation_fk
        FOREIGN KEY (awarded_quotation_id) REFERENCES rfq_quotations (id) ON DELETE SET NULL;

COMMENT ON TABLE rfqs IS 'Request for quotation linked to an approved purchase request.';
COMMENT ON TABLE rfq_quotations IS 'Per-supplier quotation under an RFQ.';
