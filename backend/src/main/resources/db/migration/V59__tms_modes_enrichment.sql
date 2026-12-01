-- Enrich transport modes for professional TMS configuration.

ALTER TABLE tms_transport_modes
    ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS category varchar(32) NOT NULL DEFAULT 'LAND',
    ADD COLUMN IF NOT EXISTS max_speed_kmh numeric(8, 2),
    ADD COLUMN IF NOT EXISTS cost_per_km numeric(12, 4) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS cost_per_hour numeric(12, 4) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS co2_g_per_km numeric(12, 3) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS default_load_minutes int NOT NULL DEFAULT 30,
    ADD COLUMN IF NOT EXISTS default_unload_minutes int NOT NULL DEFAULT 30,
    ADD COLUMN IF NOT EXISTS transit_buffer_pct numeric(6, 2) NOT NULL DEFAULT 10,
    ADD COLUMN IF NOT EXISTS requires_driver boolean NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS requires_vehicle boolean NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS hazmat_allowed boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS refrigerated_capable boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS system_mode boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS notes text NOT NULL DEFAULT '';

ALTER TABLE tms_transport_modes
    DROP CONSTRAINT IF EXISTS tms_transport_modes_category_chk;

ALTER TABLE tms_transport_modes
    ADD CONSTRAINT tms_transport_modes_category_chk CHECK (
        category IN ('LAND', 'AIR', 'SEA', 'RAIL', 'MULTIMODAL', 'OTHER')
    );

ALTER TABLE tms_transport_modes
    DROP CONSTRAINT IF EXISTS tms_transport_modes_max_speed_chk;

ALTER TABLE tms_transport_modes
    ADD CONSTRAINT tms_transport_modes_max_speed_chk CHECK (
        max_speed_kmh IS NULL OR max_speed_kmh > 0
    );

ALTER TABLE tms_transport_modes
    DROP CONSTRAINT IF EXISTS tms_transport_modes_costs_chk;

ALTER TABLE tms_transport_modes
    ADD CONSTRAINT tms_transport_modes_costs_chk CHECK (
        cost_per_km >= 0 AND cost_per_hour >= 0 AND co2_g_per_km >= 0
    );

ALTER TABLE tms_transport_modes
    DROP CONSTRAINT IF EXISTS tms_transport_modes_times_chk;

ALTER TABLE tms_transport_modes
    ADD CONSTRAINT tms_transport_modes_times_chk CHECK (
        default_load_minutes >= 0
        AND default_unload_minutes >= 0
        AND transit_buffer_pct >= 0
    );

UPDATE tms_transport_modes SET
    system_mode = true,
    description = CASE upper(code)
        WHEN 'ROAD' THEN 'Road freight by truck or van for regional and national hauls.'
        WHEN 'AIR' THEN 'Air cargo for time-critical long-distance shipments.'
        WHEN 'SEA' THEN 'Ocean / sea freight for high-volume international moves.'
        WHEN 'RAIL' THEN 'Rail freight for bulk and corridor transport.'
        ELSE description
    END,
    category = CASE upper(code)
        WHEN 'ROAD' THEN 'LAND'
        WHEN 'AIR' THEN 'AIR'
        WHEN 'SEA' THEN 'SEA'
        WHEN 'RAIL' THEN 'RAIL'
        ELSE category
    END,
    max_speed_kmh = CASE upper(code)
        WHEN 'ROAD' THEN 90
        WHEN 'AIR' THEN 850
        WHEN 'SEA' THEN 45
        WHEN 'RAIL' THEN 100
        ELSE max_speed_kmh
    END,
    cost_per_km = CASE upper(code)
        WHEN 'ROAD' THEN 1.20
        WHEN 'AIR' THEN 8.50
        WHEN 'SEA' THEN 0.35
        WHEN 'RAIL' THEN 0.55
        ELSE cost_per_km
    END,
    cost_per_hour = CASE upper(code)
        WHEN 'ROAD' THEN 45
        WHEN 'AIR' THEN 1200
        WHEN 'SEA' THEN 180
        WHEN 'RAIL' THEN 95
        ELSE cost_per_hour
    END,
    co2_g_per_km = CASE upper(code)
        WHEN 'ROAD' THEN 120
        WHEN 'AIR' THEN 500
        WHEN 'SEA' THEN 15
        WHEN 'RAIL' THEN 30
        ELSE co2_g_per_km
    END,
    default_load_minutes = CASE upper(code)
        WHEN 'ROAD' THEN 45
        WHEN 'AIR' THEN 90
        WHEN 'SEA' THEN 240
        WHEN 'RAIL' THEN 120
        ELSE default_load_minutes
    END,
    default_unload_minutes = CASE upper(code)
        WHEN 'ROAD' THEN 45
        WHEN 'AIR' THEN 60
        WHEN 'SEA' THEN 240
        WHEN 'RAIL' THEN 120
        ELSE default_unload_minutes
    END,
    transit_buffer_pct = CASE upper(code)
        WHEN 'ROAD' THEN 15
        WHEN 'AIR' THEN 10
        WHEN 'SEA' THEN 20
        WHEN 'RAIL' THEN 12
        ELSE transit_buffer_pct
    END,
    requires_driver = CASE WHEN upper(code) IN ('AIR', 'SEA', 'RAIL') THEN false ELSE true END,
    requires_vehicle = true,
    hazmat_allowed = CASE WHEN upper(code) IN ('ROAD', 'SEA', 'RAIL') THEN true ELSE false END,
    refrigerated_capable = CASE WHEN upper(code) IN ('ROAD', 'SEA', 'RAIL') THEN true ELSE false END
WHERE organisation_id IS NULL
  AND upper(code) IN ('ROAD', 'AIR', 'SEA', 'RAIL');
