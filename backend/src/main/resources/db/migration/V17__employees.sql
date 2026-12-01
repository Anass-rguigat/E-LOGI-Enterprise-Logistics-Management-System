-- HR employees: org placement + optional 1:1 link to users.

CREATE TABLE employees (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_number      varchar(32) NOT NULL,
    first_name           varchar(100) NOT NULL,
    last_name            varchar(100) NOT NULL,
    maiden_name          varchar(100),
    email                varchar(320) NOT NULL,
    personal_email       varchar(320),
    phone                varchar(40),
    mobile               varchar(40),
    date_of_birth        date,
    gender               varchar(32) NOT NULL DEFAULT 'UNSPECIFIED',
    national_id          varchar(64),
    nationality          varchar(64),
    address_line1        varchar(200),
    address_line2        varchar(200),
    city                 varchar(100),
    region               varchar(100),
    postal_code          varchar(32),
    country_code         varchar(2),
    hire_date            date,
    termination_date     date,
    contract_type        varchar(32) NOT NULL DEFAULT 'PERMANENT',
    employment_status    varchar(32) NOT NULL DEFAULT 'ACTIVE',
    warehouse_id         uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    department_id        uuid NOT NULL REFERENCES departments (id) ON DELETE RESTRICT,
    position_id          uuid NOT NULL REFERENCES positions (id) ON DELETE RESTRICT,
    manager_employee_id  uuid REFERENCES employees (id) ON DELETE SET NULL,
    shift_pattern        varchar(32) NOT NULL DEFAULT 'DAY',
    work_schedule        varchar(120),
    notes                text NOT NULL DEFAULT '',
    photo_file_id        uuid REFERENCES stored_files (id) ON DELETE SET NULL,
    user_id              uuid UNIQUE REFERENCES users (id) ON DELETE SET NULL,
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    deleted_at           timestamptz,
    CONSTRAINT employees_gender_chk CHECK (gender IN ('MALE', 'FEMALE', 'OTHER', 'UNSPECIFIED')),
    CONSTRAINT employees_contract_chk CHECK (contract_type IN (
        'PERMANENT', 'FIXED_TERM', 'TEMPORARY', 'INTERN', 'CONTRACTOR'
    )),
    CONSTRAINT employees_status_chk CHECK (employment_status IN (
        'ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED'
    )),
    CONSTRAINT employees_shift_chk CHECK (shift_pattern IN ('DAY', 'NIGHT', 'ROTATING'))
);

CREATE UNIQUE INDEX employees_number_uq
    ON employees (employee_number)
    WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX employees_email_uq
    ON employees (lower(email))
    WHERE deleted_at IS NULL;

CREATE INDEX idx_employees_warehouse_id ON employees (warehouse_id);
CREATE INDEX idx_employees_department_id ON employees (department_id);
CREATE INDEX idx_employees_position_id ON employees (position_id);
CREATE INDEX idx_employees_manager_id ON employees (manager_employee_id);
CREATE INDEX idx_employees_status ON employees (employment_status);
CREATE INDEX idx_employees_user_id ON employees (user_id);

COMMENT ON TABLE employees IS 'HR employee records; optional 1:1 link to users via user_id.';
