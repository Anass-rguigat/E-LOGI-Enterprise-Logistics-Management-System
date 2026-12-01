-- Purchase requests (PR): header + product lines.

CREATE TABLE purchase_requests (
    id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number                varchar(32) NOT NULL,
    warehouse_id          uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    requested_by_user_id  uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    status                varchar(32) NOT NULL DEFAULT 'DRAFT',
    needed_by             date,
    reason                text NOT NULL DEFAULT '',
    notes                 text NOT NULL DEFAULT '',
    created_at            timestamptz NOT NULL DEFAULT NOW(),
    updated_at            timestamptz NOT NULL DEFAULT NOW(),
    deleted_at            timestamptz,
    CONSTRAINT purchase_requests_status_chk CHECK (
        status IN ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELLED')
    )
);

CREATE UNIQUE INDEX purchase_requests_number_uq
    ON purchase_requests (upper(number))
    WHERE deleted_at IS NULL;

CREATE INDEX purchase_requests_warehouse_idx
    ON purchase_requests (warehouse_id)
    WHERE deleted_at IS NULL;

CREATE INDEX purchase_requests_status_idx
    ON purchase_requests (status)
    WHERE deleted_at IS NULL;

CREATE INDEX purchase_requests_requester_idx
    ON purchase_requests (requested_by_user_id)
    WHERE deleted_at IS NULL;

CREATE TABLE purchase_request_lines (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_request_id  uuid NOT NULL REFERENCES purchase_requests (id) ON DELETE CASCADE,
    line_no              int NOT NULL,
    product_id           uuid NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    qty                  numeric(14, 3) NOT NULL,
    notes                text NOT NULL DEFAULT '',
    CONSTRAINT purchase_request_lines_qty_chk CHECK (qty > 0),
    CONSTRAINT purchase_request_lines_line_uq UNIQUE (purchase_request_id, line_no)
);

CREATE INDEX purchase_request_lines_pr_idx ON purchase_request_lines (purchase_request_id);
CREATE INDEX purchase_request_lines_product_idx ON purchase_request_lines (product_id);

COMMENT ON TABLE purchase_requests IS 'Internal purchase request before PO / RFQ.';
