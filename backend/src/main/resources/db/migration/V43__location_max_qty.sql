-- Location quantity capacity + support for warehouse utilization rollups.

ALTER TABLE warehouse_locations
    ADD COLUMN IF NOT EXISTS max_qty integer;

ALTER TABLE warehouse_locations
    DROP CONSTRAINT IF EXISTS warehouse_locations_max_qty_chk;

ALTER TABLE warehouse_locations
    ADD CONSTRAINT warehouse_locations_max_qty_chk
        CHECK (max_qty IS NULL OR max_qty >= 0);
