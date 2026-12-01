-- Zone map coordinates, location occupancy, and HOLD status for quarantine/damaged workflow.

ALTER TABLE warehouse_zones
    ADD COLUMN IF NOT EXISTS map_x numeric(8, 2),
    ADD COLUMN IF NOT EXISTS map_y numeric(8, 2),
    ADD COLUMN IF NOT EXISTS map_w numeric(8, 2),
    ADD COLUMN IF NOT EXISTS map_h numeric(8, 2);

ALTER TABLE warehouse_zones
    DROP CONSTRAINT IF EXISTS warehouse_zones_map_chk;
ALTER TABLE warehouse_zones
    ADD CONSTRAINT warehouse_zones_map_chk CHECK (
        (map_x IS NULL OR map_x >= 0)
        AND (map_y IS NULL OR map_y >= 0)
        AND (map_w IS NULL OR map_w > 0)
        AND (map_h IS NULL OR map_h > 0)
    );

ALTER TABLE warehouse_locations
    ADD COLUMN IF NOT EXISTS current_weight_kg numeric(14, 3) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS current_volume_m3 numeric(14, 3) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS current_qty integer NOT NULL DEFAULT 0;

ALTER TABLE warehouse_locations
    DROP CONSTRAINT IF EXISTS warehouse_locations_occupancy_chk;
ALTER TABLE warehouse_locations
    ADD CONSTRAINT warehouse_locations_occupancy_chk CHECK (
        current_weight_kg >= 0
        AND current_volume_m3 >= 0
        AND current_qty >= 0
    );

ALTER TABLE warehouse_locations DROP CONSTRAINT IF EXISTS warehouse_locations_status_chk;
ALTER TABLE warehouse_locations
    ADD CONSTRAINT warehouse_locations_status_chk
        CHECK (status IN ('ACTIVE', 'INACTIVE', 'BLOCKED', 'HOLD'));
