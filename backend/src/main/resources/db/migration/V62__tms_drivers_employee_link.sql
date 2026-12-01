-- Drivers are employees: keep only drive-specific attributes, require employee link.

-- Remove drivers never linked to an employee (cannot satisfy NOT NULL, including soft-deleted).
DELETE FROM tms_drivers WHERE employee_id IS NULL;

-- Drop duplicated personal columns (already on employees).
ALTER TABLE tms_drivers
    DROP COLUMN IF EXISTS full_name,
    DROP COLUMN IF EXISTS email,
    DROP COLUMN IF EXISTS phone,
    DROP COLUMN IF EXISTS date_of_birth,
    DROP COLUMN IF EXISTS hired_at,
    DROP COLUMN IF EXISTS emergency_contact_name,
    DROP COLUMN IF EXISTS emergency_contact_phone;

ALTER TABLE tms_drivers
    ALTER COLUMN employee_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS tms_drivers_employee_uq
    ON tms_drivers (employee_id)
    WHERE deleted_at IS NULL;
