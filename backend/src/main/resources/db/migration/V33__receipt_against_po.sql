-- Link goods receipts to purchase orders; track received qty on PO lines.

ALTER TABLE purchase_order_lines
    ADD COLUMN received_qty numeric(14, 3) NOT NULL DEFAULT 0;

ALTER TABLE purchase_order_lines
    ADD CONSTRAINT purchase_order_lines_received_qty_chk CHECK (received_qty >= 0);

ALTER TABLE inventory_receipts
    ADD COLUMN purchase_order_id uuid REFERENCES purchase_orders (id) ON DELETE SET NULL;

CREATE INDEX inventory_receipts_po_idx
    ON inventory_receipts (purchase_order_id)
    WHERE deleted_at IS NULL AND purchase_order_id IS NOT NULL;

ALTER TABLE inventory_receipt_lines
    ADD COLUMN purchase_order_line_id uuid REFERENCES purchase_order_lines (id) ON DELETE SET NULL;

CREATE INDEX inventory_receipt_lines_po_line_idx
    ON inventory_receipt_lines (purchase_order_line_id)
    WHERE purchase_order_line_id IS NOT NULL;
