-- Storage areas: zone → area → rack → shelf → bin

CREATE TABLE warehouse_storage_areas (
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

CREATE UNIQUE INDEX warehouse_storage_areas_zone_code_uq
    ON warehouse_storage_areas (zone_id, upper(code))
    WHERE deleted_at IS NULL;

CREATE INDEX warehouse_storage_areas_zone_idx
    ON warehouse_storage_areas (zone_id)
    WHERE deleted_at IS NULL;

CREATE INDEX warehouse_storage_areas_wh_idx
    ON warehouse_storage_areas (warehouse_id)
    WHERE deleted_at IS NULL;

COMMENT ON TABLE warehouse_storage_areas IS 'Storage areas within a warehouse zone (between zone and rack).';

-- Default area per existing zone so racks can be re-parented
INSERT INTO warehouse_storage_areas (id, warehouse_id, zone_id, code, name, active, notes, created_at, updated_at)
SELECT gen_random_uuid(), z.warehouse_id, z.id, 'A01', 'Default area', true, '', NOW(), NOW()
FROM warehouse_zones z
WHERE z.deleted_at IS NULL;

ALTER TABLE warehouse_racks
    ADD COLUMN area_id uuid REFERENCES warehouse_storage_areas (id) ON DELETE RESTRICT;

UPDATE warehouse_racks r
SET area_id = a.id
FROM warehouse_storage_areas a
WHERE a.zone_id = r.zone_id
  AND a.code = 'A01'
  AND a.deleted_at IS NULL
  AND r.area_id IS NULL;

ALTER TABLE warehouse_racks
    ALTER COLUMN area_id SET NOT NULL;

DROP INDEX IF EXISTS warehouse_racks_zone_code_uq;

CREATE UNIQUE INDEX warehouse_racks_area_code_uq
    ON warehouse_racks (area_id, upper(code))
    WHERE deleted_at IS NULL;

CREATE INDEX warehouse_racks_area_idx
    ON warehouse_racks (area_id)
    WHERE deleted_at IS NULL;

-- Rebuild full codes: zone-area-rack-shelf-bin
UPDATE warehouse_locations loc
SET full_code = z.code || '-' || a.code || '-' || r.code || '-' || s.code || '-' || loc.code,
    updated_at = NOW()
FROM warehouse_shelves s
JOIN warehouse_racks r ON r.id = s.rack_id
JOIN warehouse_storage_areas a ON a.id = r.area_id
JOIN warehouse_zones z ON z.id = a.zone_id
WHERE s.id = loc.shelf_id
  AND loc.deleted_at IS NULL;
