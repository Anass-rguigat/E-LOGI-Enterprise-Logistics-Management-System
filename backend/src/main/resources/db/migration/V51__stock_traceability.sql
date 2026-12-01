-- Stock traceability: employee actor + serial on ledger rows.

ALTER TABLE stock_movements
    ADD COLUMN created_by_employee_id uuid REFERENCES employees (id) ON DELETE SET NULL,
    ADD COLUMN serial_id uuid REFERENCES stock_serials (id) ON DELETE SET NULL;

CREATE INDEX stock_movements_lot_created_idx
    ON stock_movements (lot_id, created_at DESC)
    WHERE lot_id IS NOT NULL;

CREATE INDEX stock_movements_serial_created_idx
    ON stock_movements (serial_id, created_at DESC)
    WHERE serial_id IS NOT NULL;

CREATE INDEX stock_movements_employee_idx
    ON stock_movements (created_by_employee_id)
    WHERE created_by_employee_id IS NOT NULL;
