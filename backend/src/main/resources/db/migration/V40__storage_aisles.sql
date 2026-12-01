-- Aisles: zone → area → aisle → rack → shelf → bin

CREATE TABLE warehouse_aisles (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    warehouse_id  uuid NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    zone_id       uuid NOT NULL REFERENCES warehouse_zones (id) ON DELETE RESTRICT,
    area_id       uuid NOT NULL REFERENCES warehouse_storage_areas (id) ON DELETE RESTRICT,
    code          varchar(32) NOT NULL,
    name          varchar(200) NOT NULL,
    active        boolean NOT NULL DEFAULT true,
    notes         text NOT NULL DEFAULT '',
    created_at    timestamptz NOT NULL DEFAULT NOW(),
    updated_at    timestamptz NOT NULL DEFAULT NOW(),
    deleted_at    timestamptz
);

CREATE UNIQUE INDEX warehouse_aisles_area_code_uq
    ON warehouse_aisles (area_id, upper(code))
    WHERE deleted_at IS NULL;

CREATE INDEX warehouse_aisles_area_idx
    ON warehouse_aisles (area_id)
    WHERE deleted_at IS NULL;

CREATE INDEX warehouse_aisles_wh_idx
    ON warehouse_aisles (warehouse_id)
    WHERE deleted_at IS NULL;

COMMENT ON TABLE warehouse_aisles IS 'Aisles within a storage area (between area and rack).';

-- Default aisle per existing area so racks can be re-parented
INSERT INTO warehouse_aisles (id, warehouse_id, zone_id, area_id, code, name, active, notes, created_at, updated_at)
SELECT gen_random_uuid(), a.warehouse_id, a.zone_id, a.id, 'AIS01', 'Default aisle', true, '', NOW(), NOW()
FROM warehouse_storage_areas a
WHERE a.deleted_at IS NULL;

ALTER TABLE warehouse_racks
    ADD COLUMN aisle_id uuid REFERENCES warehouse_aisles (id) ON DELETE RESTRICT;

UPDATE warehouse_racks r
SET aisle_id = i.id
FROM warehouse_aisles i
WHERE i.area_id = r.area_id
  AND i.code = 'AIS01'
  AND i.deleted_at IS NULL
  AND r.aisle_id IS NULL;

ALTER TABLE warehouse_racks
    ALTER COLUMN aisle_id SET NOT NULL;

DROP INDEX IF EXISTS warehouse_racks_area_code_uq;

CREATE UNIQUE INDEX warehouse_racks_aisle_code_uq
    ON warehouse_racks (aisle_id, upper(code))
    WHERE deleted_at IS NULL;

CREATE INDEX warehouse_racks_aisle_idx
    ON warehouse_racks (aisle_id)
    WHERE deleted_at IS NULL;

-- Rebuild full codes: zone-area-aisle-rack-shelf-bin
UPDATE warehouse_locations loc
SET full_code = z.code || '-' || a.code || '-' || i.code || '-' || r.code || '-' || s.code || '-' || loc.code,
    updated_at = NOW()
FROM warehouse_shelves s
JOIN warehouse_racks r ON r.id = s.rack_id
JOIN warehouse_aisles i ON i.id = r.aisle_id
JOIN warehouse_storage_areas a ON a.id = i.area_id
JOIN warehouse_zones z ON z.id = a.zone_id
WHERE s.id = loc.shelf_id
  AND loc.deleted_at IS NULL;
