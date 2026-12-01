-- Scope work shifts to warehouse (required) with optional department / position.

ALTER TABLE work_shifts
    ADD COLUMN warehouse_id uuid REFERENCES warehouses (id) ON DELETE RESTRICT,
    ADD COLUMN department_id uuid REFERENCES departments (id) ON DELETE SET NULL,
    ADD COLUMN position_id uuid REFERENCES positions (id) ON DELETE SET NULL;

-- Attach existing global shifts to every active warehouse (duplicate per warehouse).
WITH wh AS (
    SELECT id FROM warehouses WHERE deleted_at IS NULL
),
src AS (
    SELECT *
    FROM work_shifts
    WHERE deleted_at IS NULL
      AND warehouse_id IS NULL
),
first_wh AS (
    SELECT id FROM wh ORDER BY id LIMIT 1
)
UPDATE work_shifts s
SET warehouse_id = (SELECT id FROM first_wh)
WHERE s.warehouse_id IS NULL
  AND EXISTS (SELECT 1 FROM first_wh);

INSERT INTO work_shifts (
    id, code, name, start_time, end_time, break_minutes, grace_late_minutes, grace_early_minutes,
    crosses_midnight, active, notes, created_at, updated_at, deleted_at,
    warehouse_id, department_id, position_id
)
SELECT
    gen_random_uuid(),
    s.code,
    s.name,
    s.start_time,
    s.end_time,
    s.break_minutes,
    s.grace_late_minutes,
    s.grace_early_minutes,
    s.crosses_midnight,
    s.active,
    s.notes,
    NOW(),
    NOW(),
    NULL,
    w.id,
    NULL,
    NULL
FROM work_shifts s
CROSS JOIN warehouses w
WHERE s.deleted_at IS NULL
  AND s.warehouse_id IS NOT NULL
  AND w.deleted_at IS NULL
  AND w.id <> s.warehouse_id
  AND NOT EXISTS (
      SELECT 1
      FROM work_shifts x
      WHERE x.deleted_at IS NULL
        AND x.warehouse_id = w.id
        AND upper(x.code) = upper(s.code)
  );

-- Remap employee default_shift_id to the shift in their warehouse with the same code.
UPDATE employees e
SET default_shift_id = matched.id
FROM work_shifts old, work_shifts matched
WHERE e.default_shift_id = old.id
  AND e.warehouse_id IS NOT NULL
  AND matched.deleted_at IS NULL
  AND matched.warehouse_id = e.warehouse_id
  AND upper(matched.code) = upper(old.code)
  AND (old.warehouse_id IS DISTINCT FROM e.warehouse_id OR old.deleted_at IS NOT NULL);

ALTER TABLE work_shifts
    ALTER COLUMN warehouse_id SET NOT NULL;

DROP INDEX IF EXISTS work_shifts_code_uq;

CREATE UNIQUE INDEX work_shifts_wh_code_uq
    ON work_shifts (warehouse_id, upper(code))
    WHERE deleted_at IS NULL;

CREATE INDEX work_shifts_warehouse_idx ON work_shifts (warehouse_id) WHERE deleted_at IS NULL;
CREATE INDEX work_shifts_department_idx ON work_shifts (department_id) WHERE deleted_at IS NULL;
CREATE INDEX work_shifts_position_idx ON work_shifts (position_id) WHERE deleted_at IS NULL;
