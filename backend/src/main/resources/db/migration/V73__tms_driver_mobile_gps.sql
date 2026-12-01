-- Allow driver phone GPS (Uber-style live localization) as a vehicle GPS provider.

ALTER TABLE tms_vehicles DROP CONSTRAINT IF EXISTS tms_vehicles_gps_provider_chk;
ALTER TABLE tms_vehicles ADD CONSTRAINT tms_vehicles_gps_provider_chk CHECK (
    gps_provider IN ('NONE', 'GENERIC', 'TRACCAR', 'FLEETCOMPLETE', 'OTHER', 'MOBILE')
);
