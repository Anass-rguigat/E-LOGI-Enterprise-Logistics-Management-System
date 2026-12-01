-- Warehouse management: singleton organisation → warehouses → departments → job positions.

CREATE TABLE organisations (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code                 varchar(32) NOT NULL,
    legal_name           varchar(200) NOT NULL DEFAULT '',
    trade_name           varchar(200) NOT NULL DEFAULT '',
    logo_url             varchar(1024),
    registration_number  varchar(64),
    tax_id               varchar(64),
    email                varchar(320),
    phone                varchar(40),
    website              varchar(512),
    address_line1        varchar(200),
    address_line2        varchar(200),
    city                 varchar(100),
    region               varchar(100),
    postal_code          varchar(32),
    country_code         varchar(2),
    timezone             varchar(64) NOT NULL DEFAULT 'UTC',
    default_currency     varchar(3) NOT NULL DEFAULT 'MAD',
    status               varchar(32) NOT NULL DEFAULT 'ACTIVE',
    notes                text NOT NULL DEFAULT '',
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT organisations_code_uq UNIQUE (code),
    CONSTRAINT organisations_status_chk CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

COMMENT ON TABLE organisations IS 'Singleton company profile for the deployment (one active org row expected).';

CREATE TABLE warehouses (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id      uuid NOT NULL REFERENCES organisations (id) ON DELETE RESTRICT,
    code                 varchar(32) NOT NULL,
    name                 varchar(200) NOT NULL,
    status               varchar(32) NOT NULL DEFAULT 'ACTIVE',
    address_line1        varchar(200),
    address_line2        varchar(200),
    city                 varchar(100),
    region               varchar(100),
    postal_code          varchar(32),
    country_code         varchar(2),
    latitude             numeric(10, 7),
    longitude            numeric(10, 7),
    timezone             varchar(64) NOT NULL DEFAULT 'UTC',
    total_area_sqm       numeric(14, 2),
    storage_capacity_m3  numeric(14, 2),
    dock_door_count      integer,
    operating_hours      varchar(200),
    contact_name         varchar(120),
    contact_email        varchar(320),
    contact_phone        varchar(40),
    notes                text NOT NULL DEFAULT '',
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    deleted_at           timestamptz,
    CONSTRAINT warehouses_status_chk CHECK (status IN ('ACTIVE', 'INACTIVE', 'MAINTENANCE')),
    CONSTRAINT warehouses_org_code_uq UNIQUE (organisation_id, code)
);

CREATE INDEX idx_warehouses_organisation_id ON warehouses (organisation_id);
CREATE INDEX idx_warehouses_status ON warehouses (status);
CREATE INDEX idx_warehouses_deleted_at ON warehouses (deleted_at) WHERE deleted_at IS NOT NULL;

CREATE TABLE departments (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    warehouse_id         uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    code                 varchar(32) NOT NULL,
    name                 varchar(200) NOT NULL,
    status               varchar(32) NOT NULL DEFAULT 'ACTIVE',
    function_type        varchar(32) NOT NULL DEFAULT 'ADMIN',
    floor_zone           varchar(64),
    cost_center          varchar(64),
    manager_title        varchar(120),
    headcount_target     integer,
    notes                text NOT NULL DEFAULT '',
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    deleted_at           timestamptz,
    CONSTRAINT departments_status_chk CHECK (status IN ('ACTIVE', 'INACTIVE')),
    CONSTRAINT departments_function_chk CHECK (function_type IN (
        'RECEIVING', 'PUTAWAY', 'PICKING', 'PACKING', 'SHIPPING',
        'INVENTORY', 'QUALITY', 'RETURNS', 'ADMIN'
    )),
    CONSTRAINT departments_wh_code_uq UNIQUE (warehouse_id, code)
);

CREATE INDEX idx_departments_warehouse_id ON departments (warehouse_id);
CREATE INDEX idx_departments_status ON departments (status);

CREATE TABLE positions (
    id                              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    department_id                   uuid NOT NULL REFERENCES departments (id) ON DELETE RESTRICT,
    code                            varchar(32) NOT NULL,
    name                            varchar(200) NOT NULL,
    status                          varchar(32) NOT NULL DEFAULT 'ACTIVE',
    job_family                      varchar(32) NOT NULL DEFAULT 'OPERATIONS',
    seniority_level                 varchar(32) NOT NULL DEFAULT 'STANDARD',
    is_supervisory                  boolean NOT NULL DEFAULT FALSE,
    requires_forklift_certification boolean NOT NULL DEFAULT FALSE,
    requires_hazmat_training        boolean NOT NULL DEFAULT FALSE,
    headcount_planned               integer,
    shift_pattern                   varchar(32) NOT NULL DEFAULT 'DAY',
    description                     text NOT NULL DEFAULT '',
    created_at                      timestamptz NOT NULL DEFAULT NOW(),
    updated_at                      timestamptz NOT NULL DEFAULT NOW(),
    deleted_at                      timestamptz,
    CONSTRAINT positions_status_chk CHECK (status IN ('ACTIVE', 'INACTIVE')),
    CONSTRAINT positions_job_family_chk CHECK (job_family IN (
        'OPERATIONS', 'SUPERVISION', 'QUALITY', 'ADMIN'
    )),
    CONSTRAINT positions_seniority_chk CHECK (seniority_level IN (
        'JUNIOR', 'STANDARD', 'SENIOR', 'LEAD'
    )),
    CONSTRAINT positions_shift_chk CHECK (shift_pattern IN (
        'DAY', 'NIGHT', 'ROTATING'
    )),
    CONSTRAINT positions_dept_code_uq UNIQUE (department_id, code)
);

CREATE INDEX idx_positions_department_id ON positions (department_id);
CREATE INDEX idx_positions_status ON positions (status);

-- Singleton org seed (editable via API).
INSERT INTO organisations (id, code, legal_name, trade_name, status)
VALUES (
    'a0000000-0000-4000-8000-000000000001',
    'ELOGI',
    'E-LOGI',
    'E-LOGI',
    'ACTIVE'
);
