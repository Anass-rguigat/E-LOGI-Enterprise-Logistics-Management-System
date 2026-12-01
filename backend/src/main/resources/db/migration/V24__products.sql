-- Central Product & Item catalog (shared by purchasing, inventory, orders, delivery).

CREATE TABLE product_categories (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code         varchar(64) NOT NULL,
    name         varchar(200) NOT NULL,
    description  text NOT NULL DEFAULT '',
    active       boolean NOT NULL DEFAULT true,
    created_at   timestamptz NOT NULL DEFAULT NOW(),
    updated_at   timestamptz NOT NULL DEFAULT NOW(),
    deleted_at   timestamptz
);

CREATE UNIQUE INDEX product_categories_code_uq
    ON product_categories (upper(code))
    WHERE deleted_at IS NULL;

CREATE INDEX product_categories_active_idx
    ON product_categories (active)
    WHERE deleted_at IS NULL;

COMMENT ON TABLE product_categories IS 'Product classification tree leaf/list for the item catalog.';

CREATE TABLE units_of_measure (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code         varchar(32) NOT NULL,
    name         varchar(120) NOT NULL,
    description  text NOT NULL DEFAULT '',
    active       boolean NOT NULL DEFAULT true,
    created_at   timestamptz NOT NULL DEFAULT NOW(),
    updated_at   timestamptz NOT NULL DEFAULT NOW(),
    deleted_at   timestamptz
);

CREATE UNIQUE INDEX units_of_measure_code_uq
    ON units_of_measure (upper(code))
    WHERE deleted_at IS NULL;

COMMENT ON TABLE units_of_measure IS 'Units of measurement for products (PCS, KG, L, …).';

CREATE TABLE products (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    sku                     varchar(64) NOT NULL,
    name                    varchar(200) NOT NULL,
    description             text NOT NULL DEFAULT '',
    category_id             uuid REFERENCES product_categories (id) ON DELETE SET NULL,
    unit_of_measure_id      uuid NOT NULL REFERENCES units_of_measure (id) ON DELETE RESTRICT,
    barcode                 varchar(128),
    status                  varchar(32) NOT NULL DEFAULT 'ACTIVE',
    min_stock               numeric(14, 3),
    max_stock               numeric(14, 3),
    weight_kg               numeric(14, 3),
    length_cm               numeric(14, 3),
    width_cm                numeric(14, 3),
    height_cm               numeric(14, 3),
    storage_requirements    text NOT NULL DEFAULT '',
    notes                   text NOT NULL DEFAULT '',
    created_at              timestamptz NOT NULL DEFAULT NOW(),
    updated_at              timestamptz NOT NULL DEFAULT NOW(),
    deleted_at              timestamptz,
    CONSTRAINT products_status_chk CHECK (status IN ('ACTIVE', 'INACTIVE')),
    CONSTRAINT products_stock_chk CHECK (
        min_stock IS NULL OR max_stock IS NULL OR max_stock >= min_stock
    ),
    CONSTRAINT products_dims_chk CHECK (
        (weight_kg IS NULL OR weight_kg >= 0)
        AND (length_cm IS NULL OR length_cm >= 0)
        AND (width_cm IS NULL OR width_cm >= 0)
        AND (height_cm IS NULL OR height_cm >= 0)
        AND (min_stock IS NULL OR min_stock >= 0)
        AND (max_stock IS NULL OR max_stock >= 0)
    )
);

CREATE UNIQUE INDEX products_sku_uq
    ON products (upper(sku))
    WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX products_barcode_uq
    ON products (upper(barcode))
    WHERE deleted_at IS NULL AND barcode IS NOT NULL AND barcode <> '';

CREATE INDEX products_category_idx
    ON products (category_id)
    WHERE deleted_at IS NULL;

CREATE INDEX products_uom_idx
    ON products (unit_of_measure_id)
    WHERE deleted_at IS NULL;

CREATE INDEX products_status_idx
    ON products (status)
    WHERE deleted_at IS NULL;

COMMENT ON TABLE products IS 'Central product/item master used by inventory, purchasing, orders and delivery.';

-- Seed common UOMs
INSERT INTO units_of_measure (id, code, name, description, active)
VALUES
    (gen_random_uuid(), 'PCS', 'Piece', 'Individual unit / each', true),
    (gen_random_uuid(), 'BOX', 'Box', 'Carton / box', true),
    (gen_random_uuid(), 'PALLET', 'Pallet', 'Pallet load', true),
    (gen_random_uuid(), 'KG', 'Kilogram', 'Weight in kilograms', true),
    (gen_random_uuid(), 'G', 'Gram', 'Weight in grams', true),
    (gen_random_uuid(), 'L', 'Litre', 'Volume in litres', true),
    (gen_random_uuid(), 'ML', 'Millilitre', 'Volume in millilitres', true),
    (gen_random_uuid(), 'M', 'Metre', 'Length in metres', true),
    (gen_random_uuid(), 'CM', 'Centimetre', 'Length in centimetres', true);

-- Seed starter categories
INSERT INTO product_categories (id, code, name, description, active)
VALUES
    (gen_random_uuid(), 'GENERAL', 'General', 'Unclassified / general merchandise', true),
    (gen_random_uuid(), 'PACKAGING', 'Packaging', 'Packaging materials and consumables', true),
    (gen_random_uuid(), 'RAW', 'Raw materials', 'Raw materials and components', true),
    (gen_random_uuid(), 'FINISHED', 'Finished goods', 'Finished / sellable products', true),
    (gen_random_uuid(), 'SPARE', 'Spare parts', 'Maintenance and spare parts', true);
