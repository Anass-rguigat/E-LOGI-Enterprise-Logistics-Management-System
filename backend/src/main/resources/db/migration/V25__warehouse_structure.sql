-- Warehouse storage structure: zones → racks → shelves → bin/locations.

CREATE TABLE warehouse_zones (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    warehouse_id  uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    code          varchar(32) NOT NULL,
    name          varchar(200) NOT NULL,
    zone_type     varchar(32) NOT NULL DEFAULT 'STORAGE',
    active        boolean NOT NULL DEFAULT true,
    notes         text NOT NULL DEFAULT '',
    created_at    timestamptz NOT NULL DEFAULT NOW(),
    updated_at    timestamptz NOT NULL DEFAULT NOW(),
    deleted_at    timestamptz,
    CONSTRAINT warehouse_zones_type_chk CHECK (
        zone_type IN (
            'RECEIVING', 'STORAGE', 'PICKING', 'SHIPPING',
            'STAGING', 'COLD', 'HAZMAT', 'RETURNS', 'OTHER'
        )
    )
);

CREATE UNIQUE INDEX warehouse_zones_wh_code_uq
    ON warehouse_zones (warehouse_id, upper(code))
    WHERE deleted_at IS NULL;

CREATE INDEX warehouse_zones_wh_idx
    ON warehouse_zones (warehouse_id)
    WHERE deleted_at IS NULL;

COMMENT ON TABLE warehouse_zones IS 'Top-level storage zones inside a warehouse.';

CREATE TABLE warehouse_racks (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    warehouse_id  uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    zone_id       uuid NOT NULL REFERENCES warehouse_zones (id) ON DELETE RESTRICT,
    code          varchar(32) NOT NULL,
    name          varchar(200) NOT NULL,
    active        boolean NOT NULL DEFAULT true,
    notes         text NOT NULL DEFAULT '',
    created_at    timestamptz NOT NULL DEFAULT NOW(),
    updated_at    timestamptz NOT NULL DEFAULT NOW(),
    deleted_at    timestamptz
);

CREATE UNIQUE INDEX warehouse_racks_zone_code_uq
    ON warehouse_racks (zone_id, upper(code))
    WHERE deleted_at IS NULL;

CREATE INDEX warehouse_racks_zone_idx
    ON warehouse_racks (zone_id)
    WHERE deleted_at IS NULL;

CREATE INDEX warehouse_racks_wh_idx
    ON warehouse_racks (warehouse_id)
    WHERE deleted_at IS NULL;

COMMENT ON TABLE warehouse_racks IS 'Racks within a storage zone.';

CREATE TABLE warehouse_shelves (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    warehouse_id  uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    rack_id       uuid NOT NULL REFERENCES warehouse_racks (id) ON DELETE RESTRICT,
    code          varchar(32) NOT NULL,
    name          varchar(200) NOT NULL,
    level_no      int,
    active        boolean NOT NULL DEFAULT true,
    notes         text NOT NULL DEFAULT '',
    created_at    timestamptz NOT NULL DEFAULT NOW(),
    updated_at    timestamptz NOT NULL DEFAULT NOW(),
    deleted_at    timestamptz,
    CONSTRAINT warehouse_shelves_level_chk CHECK (level_no IS NULL OR level_no >= 0)
);

CREATE UNIQUE INDEX warehouse_shelves_rack_code_uq
    ON warehouse_shelves (rack_id, upper(code))
    WHERE deleted_at IS NULL;

CREATE INDEX warehouse_shelves_rack_idx
    ON warehouse_shelves (rack_id)
    WHERE deleted_at IS NULL;

CREATE INDEX warehouse_shelves_wh_idx
    ON warehouse_shelves (warehouse_id)
    WHERE deleted_at IS NULL;

COMMENT ON TABLE warehouse_shelves IS 'Shelf levels within a rack.';

CREATE TABLE warehouse_locations (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    warehouse_id    uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    shelf_id        uuid NOT NULL REFERENCES warehouse_shelves (id) ON DELETE RESTRICT,
    code            varchar(32) NOT NULL,
    full_code       varchar(128) NOT NULL,
    barcode         varchar(128),
    name            varchar(200) NOT NULL DEFAULT '',
    location_type   varchar(32) NOT NULL DEFAULT 'BIN',
    status          varchar(32) NOT NULL DEFAULT 'ACTIVE',
    max_weight_kg   numeric(14, 3),
    max_volume_m3   numeric(14, 3),
    notes           text NOT NULL DEFAULT '',
    created_at      timestamptz NOT NULL DEFAULT NOW(),
    updated_at      timestamptz NOT NULL DEFAULT NOW(),
    deleted_at      timestamptz,
    CONSTRAINT warehouse_locations_type_chk CHECK (
        location_type IN ('BIN', 'PALLET', 'FLOOR', 'STAGING')
    ),
    CONSTRAINT warehouse_locations_status_chk CHECK (
        status IN ('ACTIVE', 'INACTIVE', 'BLOCKED')
    ),
    CONSTRAINT warehouse_locations_weight_chk CHECK (max_weight_kg IS NULL OR max_weight_kg >= 0),
    CONSTRAINT warehouse_locations_volume_chk CHECK (max_volume_m3 IS NULL OR max_volume_m3 >= 0)
);

CREATE UNIQUE INDEX warehouse_locations_shelf_code_uq
    ON warehouse_locations (shelf_id, upper(code))
    WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX warehouse_locations_wh_full_code_uq
    ON warehouse_locations (warehouse_id, upper(full_code))
    WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX warehouse_locations_barcode_uq
    ON warehouse_locations (upper(barcode))
    WHERE deleted_at IS NULL AND barcode IS NOT NULL AND barcode <> '';

CREATE INDEX warehouse_locations_shelf_idx
    ON warehouse_locations (shelf_id)
    WHERE deleted_at IS NULL;

CREATE INDEX warehouse_locations_wh_idx
    ON warehouse_locations (warehouse_id)
    WHERE deleted_at IS NULL;

CREATE INDEX warehouse_locations_status_idx
    ON warehouse_locations (status)
    WHERE deleted_at IS NULL;

COMMENT ON TABLE warehouse_locations IS 'Addressable bin/locations (leaf of zone → rack → shelf).';
