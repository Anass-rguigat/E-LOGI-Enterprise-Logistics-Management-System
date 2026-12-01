-- Damaged, quarantine, and transit as zone + location types.

ALTER TABLE warehouse_zones DROP CONSTRAINT IF EXISTS warehouse_zones_type_chk;
ALTER TABLE warehouse_zones
    ADD CONSTRAINT warehouse_zones_type_chk CHECK (
        zone_type IN (
            'RECEIVING', 'STORAGE', 'PICKING', 'PACKING', 'SHIPPING',
            'STAGING', 'COLD', 'HAZMAT', 'RETURNS',
            'DAMAGED', 'QUARANTINE', 'TRANSIT',
            'OTHER'
        )
    );

ALTER TABLE warehouse_locations DROP CONSTRAINT IF EXISTS warehouse_locations_type_chk;
ALTER TABLE warehouse_locations
    ADD CONSTRAINT warehouse_locations_type_chk CHECK (
        location_type IN (
            'BIN', 'PALLET', 'FLOOR', 'STAGING',
            'DAMAGED', 'QUARANTINE', 'TRANSIT'
        )
    );
