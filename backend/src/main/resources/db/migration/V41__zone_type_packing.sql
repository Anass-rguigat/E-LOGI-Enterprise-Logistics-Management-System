-- Add PACKING as a warehouse zone type (alongside PICKING).

ALTER TABLE warehouse_zones DROP CONSTRAINT IF EXISTS warehouse_zones_type_chk;

ALTER TABLE warehouse_zones
    ADD CONSTRAINT warehouse_zones_type_chk CHECK (
        zone_type IN (
            'RECEIVING', 'STORAGE', 'PICKING', 'PACKING', 'SHIPPING',
            'STAGING', 'COLD', 'HAZMAT', 'RETURNS', 'OTHER'
        )
    );
