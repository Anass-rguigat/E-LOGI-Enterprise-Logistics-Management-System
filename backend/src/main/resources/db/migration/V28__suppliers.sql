-- Supplier master data (procurement foundation).

CREATE TABLE suppliers (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code             varchar(32) NOT NULL,
    name             varchar(200) NOT NULL,
    status           varchar(32) NOT NULL DEFAULT 'ACTIVE',
    legal_name       varchar(200) NOT NULL DEFAULT '',
    tax_id           varchar(64) NOT NULL DEFAULT '',
    email            varchar(320) NOT NULL DEFAULT '',
    phone            varchar(40) NOT NULL DEFAULT '',
    website          varchar(320) NOT NULL DEFAULT '',
    contact_name     varchar(120) NOT NULL DEFAULT '',
    contact_email    varchar(320) NOT NULL DEFAULT '',
    contact_phone    varchar(40) NOT NULL DEFAULT '',
    address_line1    varchar(200) NOT NULL DEFAULT '',
    address_line2    varchar(200) NOT NULL DEFAULT '',
    city             varchar(100) NOT NULL DEFAULT '',
    region           varchar(100) NOT NULL DEFAULT '',
    postal_code      varchar(32) NOT NULL DEFAULT '',
    country_code     varchar(2) NOT NULL DEFAULT '',
    payment_terms    varchar(120) NOT NULL DEFAULT '',
    currency_code    varchar(3) NOT NULL DEFAULT 'MAD',
    notes            text NOT NULL DEFAULT '',
    created_at       timestamptz NOT NULL DEFAULT NOW(),
    updated_at       timestamptz NOT NULL DEFAULT NOW(),
    deleted_at       timestamptz,
    CONSTRAINT suppliers_status_chk CHECK (status IN ('ACTIVE', 'INACTIVE', 'BLOCKED'))
);

CREATE UNIQUE INDEX suppliers_code_uq
    ON suppliers (upper(code))
    WHERE deleted_at IS NULL;

CREATE INDEX suppliers_status_idx
    ON suppliers (status)
    WHERE deleted_at IS NULL;

CREATE INDEX suppliers_name_idx
    ON suppliers (lower(name))
    WHERE deleted_at IS NULL;

COMMENT ON TABLE suppliers IS 'Supplier master for purchasing / RFQ / PO.';
