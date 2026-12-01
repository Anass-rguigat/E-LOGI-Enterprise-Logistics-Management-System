-- Tracking & traceability: optional GPS, positions, geofences, public tokens, alerts.

ALTER TABLE tms_vehicles ADD COLUMN IF NOT EXISTS gps_provider varchar(32) NOT NULL DEFAULT 'NONE';
ALTER TABLE tms_vehicles ADD COLUMN IF NOT EXISTS gps_last_seen_at timestamptz;
ALTER TABLE tms_vehicles ADD COLUMN IF NOT EXISTS gps_last_lat numeric(10, 7);
ALTER TABLE tms_vehicles ADD COLUMN IF NOT EXISTS gps_last_lng numeric(10, 7);

ALTER TABLE tms_vehicles DROP CONSTRAINT IF EXISTS tms_vehicles_gps_provider_chk;
ALTER TABLE tms_vehicles ADD CONSTRAINT tms_vehicles_gps_provider_chk CHECK (
    gps_provider IN ('NONE', 'GENERIC', 'TRACCAR', 'FLEETCOMPLETE', 'OTHER')
);

CREATE TABLE IF NOT EXISTS tms_vehicle_positions (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    vehicle_id uuid NOT NULL REFERENCES tms_vehicles (id),
    trip_id uuid REFERENCES tms_trips (id) ON DELETE SET NULL,
    recorded_at timestamptz NOT NULL,
    latitude numeric(10, 7) NOT NULL,
    longitude numeric(10, 7) NOT NULL,
    speed_kmh numeric(8, 2),
    heading_deg numeric(6, 2),
    accuracy_m numeric(10, 2),
    source varchar(32) NOT NULL DEFAULT 'PROVIDER',
    raw_payload text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE tms_vehicle_positions DROP CONSTRAINT IF EXISTS tms_pos_source_chk;
ALTER TABLE tms_vehicle_positions ADD CONSTRAINT tms_pos_source_chk CHECK (
    source IN ('PROVIDER', 'MANUAL', 'MOBILE')
);

CREATE INDEX IF NOT EXISTS tms_pos_vehicle_time_idx
    ON tms_vehicle_positions (vehicle_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS tms_pos_org_time_idx
    ON tms_vehicle_positions (organisation_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS tms_pos_trip_time_idx
    ON tms_vehicle_positions (trip_id, recorded_at DESC)
    WHERE trip_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS tms_geofences (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    name varchar(200) NOT NULL,
    location_id uuid REFERENCES tms_locations (id) ON DELETE SET NULL,
    center_lat numeric(10, 7) NOT NULL,
    center_lng numeric(10, 7) NOT NULL,
    radius_m numeric(12, 2) NOT NULL DEFAULT 250,
    trigger_on varchar(16) NOT NULL DEFAULT 'BOTH',
    active boolean NOT NULL DEFAULT true,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

ALTER TABLE tms_geofences DROP CONSTRAINT IF EXISTS tms_geofence_trigger_chk;
ALTER TABLE tms_geofences ADD CONSTRAINT tms_geofence_trigger_chk CHECK (
    trigger_on IN ('ENTER', 'EXIT', 'BOTH')
);

CREATE INDEX IF NOT EXISTS tms_geofences_org_idx
    ON tms_geofences (organisation_id)
    WHERE deleted_at IS NULL AND active = true;

CREATE TABLE IF NOT EXISTS tms_geofence_events (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    geofence_id uuid NOT NULL REFERENCES tms_geofences (id) ON DELETE CASCADE,
    vehicle_id uuid NOT NULL REFERENCES tms_vehicles (id),
    trip_id uuid REFERENCES tms_trips (id) ON DELETE SET NULL,
    event_type varchar(16) NOT NULL,
    latitude numeric(10, 7) NOT NULL,
    longitude numeric(10, 7) NOT NULL,
    occurred_at timestamptz NOT NULL DEFAULT now(),
    message text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE tms_geofence_events DROP CONSTRAINT IF EXISTS tms_geofence_event_type_chk;
ALTER TABLE tms_geofence_events ADD CONSTRAINT tms_geofence_event_type_chk CHECK (
    event_type IN ('ENTER', 'EXIT')
);

CREATE INDEX IF NOT EXISTS tms_geofence_events_org_idx
    ON tms_geofence_events (organisation_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS tms_tracking_alerts (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    alert_type varchar(32) NOT NULL,
    severity varchar(16) NOT NULL DEFAULT 'WARNING',
    trip_id uuid REFERENCES tms_trips (id) ON DELETE SET NULL,
    shipment_id uuid REFERENCES tms_shipments (id) ON DELETE SET NULL,
    vehicle_id uuid REFERENCES tms_vehicles (id) ON DELETE SET NULL,
    geofence_id uuid REFERENCES tms_geofences (id) ON DELETE SET NULL,
    title varchar(200) NOT NULL,
    message text NOT NULL DEFAULT '',
    acknowledged boolean NOT NULL DEFAULT false,
    acknowledged_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE tms_tracking_alerts DROP CONSTRAINT IF EXISTS tms_tracking_alert_type_chk;
ALTER TABLE tms_tracking_alerts ADD CONSTRAINT tms_tracking_alert_type_chk CHECK (
    alert_type IN ('DELAY', 'GEOFENCE_ENTER', 'GEOFENCE_EXIT', 'DEPARTURE', 'ARRIVAL', 'GPS_OFFLINE')
);

ALTER TABLE tms_tracking_alerts DROP CONSTRAINT IF EXISTS tms_tracking_alert_sev_chk;
ALTER TABLE tms_tracking_alerts ADD CONSTRAINT tms_tracking_alert_sev_chk CHECK (
    severity IN ('INFO', 'WARNING', 'CRITICAL')
);

CREATE INDEX IF NOT EXISTS tms_tracking_alerts_org_idx
    ON tms_tracking_alerts (organisation_id, created_at DESC);

CREATE TABLE IF NOT EXISTS tms_public_tracking_tokens (
    id uuid PRIMARY KEY,
    organisation_id uuid NOT NULL,
    shipment_id uuid NOT NULL REFERENCES tms_shipments (id) ON DELETE CASCADE,
    token_hash varchar(128) NOT NULL,
    token_prefix varchar(12) NOT NULL,
    expires_at timestamptz,
    revoked_at timestamptz,
    created_by uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT tms_public_track_token_hash_uq UNIQUE (token_hash)
);

CREATE INDEX IF NOT EXISTS tms_public_track_shipment_idx
    ON tms_public_tracking_tokens (shipment_id)
    WHERE revoked_at IS NULL;
