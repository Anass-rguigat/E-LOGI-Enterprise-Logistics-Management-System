-- Assign a warehouse manager (employee belonging to that warehouse).

ALTER TABLE warehouses
    ADD COLUMN IF NOT EXISTS manager_employee_id uuid;

ALTER TABLE warehouses
    DROP CONSTRAINT IF EXISTS warehouses_manager_employee_fk;

ALTER TABLE warehouses
    ADD CONSTRAINT warehouses_manager_employee_fk
        FOREIGN KEY (manager_employee_id) REFERENCES employees (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_warehouses_manager_employee_id
    ON warehouses (manager_employee_id)
    WHERE manager_employee_id IS NOT NULL;
