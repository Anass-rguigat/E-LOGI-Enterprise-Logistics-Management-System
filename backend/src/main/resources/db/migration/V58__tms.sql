-- Transport Management System (TMS)

CREATE TABLE tms_transport_modes (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id uuid,
    code            varchar(32) NOT NULL,
    name            varchar(120) NOT NULL,
    avg_speed_kmh   numeric(8, 2) NOT NULL DEFAULT 50,
    active          boolean NOT NULL DEFAULT true,
    created_at      timestamptz NOT NULL DEFAULT NOW(),
    updated_at      timestamptz NOT NULL DEFAULT NOW(),
    deleted_at      timestamptz,
    CONSTRAINT tms_transport_modes_speed_chk CHECK (avg_speed_kmh > 0)
);

CREATE UNIQUE INDEX tms_transport_modes_code_uq
    ON tms_transport_modes (upper(code))
    WHERE deleted_at IS NULL AND organisation_id IS NULL;

CREATE UNIQUE INDEX tms_transport_modes_org_code_uq
    ON tms_transport_modes (organisation_id, upper(code))
    WHERE deleted_at IS NULL AND organisation_id IS NOT NULL;

INSERT INTO tms_transport_modes (code, name, avg_speed_kmh) VALUES
    ('ROAD', 'Road', 60),
    ('AIR', 'Air', 700),
    ('SEA', 'Sea', 40),
    ('RAIL', 'Rail', 80);

CREATE TABLE tms_locations (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id uuid NOT NULL,
    code            varchar(32) NOT NULL,
    name            varchar(200) NOT NULL,
    location_type   varchar(32) NOT NULL DEFAULT 'SITE',
    address         text NOT NULL DEFAULT '',
    city            varchar(120) NOT NULL DEFAULT '',
    country         varchar(120) NOT NULL DEFAULT '',
    latitude        numeric(10, 7),
    longitude       numeric(10, 7),
    warehouse_id    uuid REFERENCES warehouses (id) ON DELETE SET NULL,
    active          boolean NOT NULL DEFAULT true,
    notes           text NOT NULL DEFAULT '',
    created_at      timestamptz NOT NULL DEFAULT NOW(),
    updated_at      timestamptz NOT NULL DEFAULT NOW(),
    deleted_at      timestamptz,
    CONSTRAINT tms_locations_type_chk CHECK (
        location_type IN ('WAREHOUSE', 'SITE', 'CUSTOMER', 'SUPPLIER', 'OTHER')
    )
);

CREATE UNIQUE INDEX tms_locations_org_code_uq
    ON tms_locations (organisation_id, upper(code))
    WHERE deleted_at IS NULL;

CREATE INDEX tms_locations_wh_idx
    ON tms_locations (warehouse_id)
    WHERE deleted_at IS NULL AND warehouse_id IS NOT NULL;

CREATE TABLE tms_vehicles (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id   uuid NOT NULL,
    code              varchar(32) NOT NULL,
    plate_number      varchar(64) NOT NULL,
    name              varchar(200) NOT NULL DEFAULT '',
    mode_id           uuid NOT NULL REFERENCES tms_transport_modes (id) ON DELETE RESTRICT,
    max_weight_kg     numeric(14, 3) NOT NULL DEFAULT 0,
    max_volume_m3     numeric(14, 3) NOT NULL DEFAULT 0,
    active            boolean NOT NULL DEFAULT true,
    notes             text NOT NULL DEFAULT '',
    created_at        timestamptz NOT NULL DEFAULT NOW(),
    updated_at        timestamptz NOT NULL DEFAULT NOW(),
    deleted_at        timestamptz,
    CONSTRAINT tms_vehicles_capacity_chk CHECK (max_weight_kg >= 0 AND max_volume_m3 >= 0)
);

CREATE UNIQUE INDEX tms_vehicles_org_code_uq
    ON tms_vehicles (organisation_id, upper(code))
    WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX tms_vehicles_org_plate_uq
    ON tms_vehicles (organisation_id, upper(plate_number))
    WHERE deleted_at IS NULL;

CREATE INDEX tms_vehicles_mode_idx
    ON tms_vehicles (mode_id)
    WHERE deleted_at IS NULL;

CREATE TABLE tms_drivers (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id uuid NOT NULL,
    code            varchar(32) NOT NULL,
    full_name       varchar(200) NOT NULL,
    license_no      varchar(64) NOT NULL DEFAULT '',
    phone           varchar(64) NOT NULL DEFAULT '',
    employee_id     uuid REFERENCES employees (id) ON DELETE SET NULL,
    active          boolean NOT NULL DEFAULT true,
    notes           text NOT NULL DEFAULT '',
    created_at      timestamptz NOT NULL DEFAULT NOW(),
    updated_at      timestamptz NOT NULL DEFAULT NOW(),
    deleted_at      timestamptz
);

CREATE UNIQUE INDEX tms_drivers_org_code_uq
    ON tms_drivers (organisation_id, upper(code))
    WHERE deleted_at IS NULL;

CREATE INDEX tms_drivers_employee_idx
    ON tms_drivers (employee_id)
    WHERE deleted_at IS NULL AND employee_id IS NOT NULL;

CREATE TABLE tms_transport_requests (
    id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id        uuid NOT NULL,
    number                 varchar(32) NOT NULL,
    priority               varchar(32) NOT NULL DEFAULT 'NORMAL',
    status                 varchar(32) NOT NULL DEFAULT 'DRAFT',
    title                  varchar(200) NOT NULL,
    notes                  text NOT NULL DEFAULT '',
    reference              varchar(128),
    logistics_request_id   uuid,
    origin_location_id     uuid REFERENCES tms_locations (id) ON DELETE SET NULL,
    dest_location_id       uuid REFERENCES tms_locations (id) ON DELETE SET NULL,
    requested_at           timestamptz,
    scheduled_at           timestamptz,
    due_at                 timestamptz,
    created_by_user_id     uuid,
    created_at             timestamptz NOT NULL DEFAULT NOW(),
    updated_at             timestamptz NOT NULL DEFAULT NOW(),
    deleted_at             timestamptz,
    CONSTRAINT tms_transport_requests_priority_chk CHECK (
        priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')
    ),
    CONSTRAINT tms_transport_requests_status_chk CHECK (
        status IN ('DRAFT', 'SUBMITTED', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')
    )
);

CREATE UNIQUE INDEX tms_transport_requests_number_uq
    ON tms_transport_requests (upper(number))
    WHERE deleted_at IS NULL;

CREATE INDEX tms_transport_requests_org_status_idx
    ON tms_transport_requests (organisation_id, status)
    WHERE deleted_at IS NULL;

CREATE INDEX tms_transport_requests_scheduled_idx
    ON tms_transport_requests (scheduled_at)
    WHERE deleted_at IS NULL AND scheduled_at IS NOT NULL;

CREATE TABLE tms_shipment_groups (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id uuid NOT NULL,
    code            varchar(32) NOT NULL,
    name            varchar(200) NOT NULL,
    notes           text NOT NULL DEFAULT '',
    created_at      timestamptz NOT NULL DEFAULT NOW(),
    updated_at      timestamptz NOT NULL DEFAULT NOW(),
    deleted_at      timestamptz
);

CREATE UNIQUE INDEX tms_shipment_groups_org_code_uq
    ON tms_shipment_groups (organisation_id, upper(code))
    WHERE deleted_at IS NULL;

CREATE TABLE tms_shipments (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id      uuid NOT NULL,
    number               varchar(32) NOT NULL,
    request_id           uuid REFERENCES tms_transport_requests (id) ON DELETE SET NULL,
    group_id             uuid REFERENCES tms_shipment_groups (id) ON DELETE SET NULL,
    status               varchar(32) NOT NULL DEFAULT 'DRAFT',
    title                varchar(200) NOT NULL,
    notes                text NOT NULL DEFAULT '',
    origin_location_id   uuid NOT NULL REFERENCES tms_locations (id) ON DELETE RESTRICT,
    dest_location_id     uuid NOT NULL REFERENCES tms_locations (id) ON DELETE RESTRICT,
    weight_kg            numeric(14, 3) NOT NULL DEFAULT 0,
    volume_m3            numeric(14, 3) NOT NULL DEFAULT 0,
    package_count        int NOT NULL DEFAULT 1,
    fail_reason          text NOT NULL DEFAULT '',
    delivered_at         timestamptz,
    failed_at            timestamptz,
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    deleted_at           timestamptz,
    CONSTRAINT tms_shipments_status_chk CHECK (
        status IN (
            'DRAFT', 'READY', 'GROUPED', 'ASSIGNED', 'IN_TRANSIT',
            'DELIVERED', 'FAILED', 'CANCELLED'
        )
    ),
    CONSTRAINT tms_shipments_qty_chk CHECK (
        weight_kg >= 0 AND volume_m3 >= 0 AND package_count > 0
    )
);

CREATE UNIQUE INDEX tms_shipments_number_uq
    ON tms_shipments (upper(number))
    WHERE deleted_at IS NULL;

CREATE INDEX tms_shipments_request_idx
    ON tms_shipments (request_id)
    WHERE deleted_at IS NULL AND request_id IS NOT NULL;

CREATE INDEX tms_shipments_group_idx
    ON tms_shipments (group_id)
    WHERE deleted_at IS NULL AND group_id IS NOT NULL;

CREATE INDEX tms_shipments_status_idx
    ON tms_shipments (organisation_id, status)
    WHERE deleted_at IS NULL;

CREATE TABLE tms_trips (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id      uuid NOT NULL,
    number               varchar(32) NOT NULL,
    status               varchar(32) NOT NULL DEFAULT 'PLANNED',
    title                varchar(200) NOT NULL,
    notes                text NOT NULL DEFAULT '',
    mode_id              uuid NOT NULL REFERENCES tms_transport_modes (id) ON DELETE RESTRICT,
    vehicle_id           uuid REFERENCES tms_vehicles (id) ON DELETE SET NULL,
    driver_id            uuid REFERENCES tms_drivers (id) ON DELETE SET NULL,
    origin_location_id   uuid REFERENCES tms_locations (id) ON DELETE SET NULL,
    dest_location_id     uuid REFERENCES tms_locations (id) ON DELETE SET NULL,
    scheduled_departure  timestamptz,
    scheduled_arrival    timestamptz,
    actual_departure     timestamptz,
    actual_arrival       timestamptz,
    distance_km          numeric(12, 3),
    eta_minutes          int,
    cancel_reason        text NOT NULL DEFAULT '',
    cancelled_at         timestamptz,
    cancelled_by_user_id uuid,
    completed_at         timestamptz,
    created_by_user_id   uuid,
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    deleted_at           timestamptz,
    CONSTRAINT tms_trips_status_chk CHECK (
        status IN (
            'PLANNED', 'ASSIGNED', 'LOADING', 'DISPATCHED',
            'IN_TRANSIT', 'ARRIVED', 'COMPLETED', 'CANCELLED'
        )
    )
);

CREATE UNIQUE INDEX tms_trips_number_uq
    ON tms_trips (upper(number))
    WHERE deleted_at IS NULL;

CREATE INDEX tms_trips_org_status_idx
    ON tms_trips (organisation_id, status)
    WHERE deleted_at IS NULL;

CREATE INDEX tms_trips_scheduled_idx
    ON tms_trips (scheduled_departure)
    WHERE deleted_at IS NULL AND scheduled_departure IS NOT NULL;

CREATE TABLE tms_trip_stops (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id              uuid NOT NULL REFERENCES tms_trips (id) ON DELETE CASCADE,
    seq_no               int NOT NULL,
    location_id          uuid NOT NULL REFERENCES tms_locations (id) ON DELETE RESTRICT,
    stop_type            varchar(32) NOT NULL DEFAULT 'STOP',
    status               varchar(32) NOT NULL DEFAULT 'PENDING',
    planned_arrival      timestamptz,
    actual_arrival       timestamptz,
    planned_departure    timestamptz,
    actual_departure     timestamptz,
    notes                text NOT NULL DEFAULT '',
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT tms_trip_stops_seq_uq UNIQUE (trip_id, seq_no),
    CONSTRAINT tms_trip_stops_type_chk CHECK (
        stop_type IN ('ORIGIN', 'STOP', 'DESTINATION')
    ),
    CONSTRAINT tms_trip_stops_status_chk CHECK (
        status IN ('PENDING', 'ARRIVED', 'DEPARTED', 'SKIPPED', 'FAILED')
    )
);

CREATE INDEX tms_trip_stops_location_idx
    ON tms_trip_stops (location_id);

CREATE TABLE tms_trip_shipments (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id      uuid NOT NULL REFERENCES tms_trips (id) ON DELETE CASCADE,
    shipment_id  uuid NOT NULL REFERENCES tms_shipments (id) ON DELETE RESTRICT,
    created_at   timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT tms_trip_shipments_uq UNIQUE (trip_id, shipment_id)
);

CREATE UNIQUE INDEX tms_trip_shipments_shipment_uq
    ON tms_trip_shipments (shipment_id);

CREATE INDEX tms_trip_shipments_trip_idx
    ON tms_trip_shipments (trip_id);

CREATE TABLE tms_incidents (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id      uuid NOT NULL,
    number               varchar(32) NOT NULL,
    trip_id              uuid REFERENCES tms_trips (id) ON DELETE SET NULL,
    shipment_id          uuid REFERENCES tms_shipments (id) ON DELETE SET NULL,
    severity             varchar(32) NOT NULL DEFAULT 'MEDIUM',
    status               varchar(32) NOT NULL DEFAULT 'OPEN',
    title                varchar(200) NOT NULL,
    description          text NOT NULL DEFAULT '',
    reported_by_user_id  uuid,
    assignee_employee_id uuid REFERENCES employees (id) ON DELETE SET NULL,
    escalated_at         timestamptz,
    escalated_by_user_id uuid,
    escalate_reason      text NOT NULL DEFAULT '',
    resolved_at          timestamptz,
    resolved_by_user_id  uuid,
    resolution_notes     text NOT NULL DEFAULT '',
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT tms_incidents_severity_chk CHECK (
        severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')
    ),
    CONSTRAINT tms_incidents_status_chk CHECK (
        status IN ('OPEN', 'ESCALATED', 'RESOLVED')
    )
);

CREATE UNIQUE INDEX tms_incidents_number_uq
    ON tms_incidents (upper(number));

CREATE INDEX tms_incidents_trip_idx
    ON tms_incidents (trip_id)
    WHERE trip_id IS NOT NULL;

CREATE INDEX tms_incidents_status_idx
    ON tms_incidents (organisation_id, status);

CREATE TABLE tms_trip_events (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id        uuid NOT NULL REFERENCES tms_trips (id) ON DELETE CASCADE,
    event_type     varchar(64) NOT NULL,
    message        text NOT NULL DEFAULT '',
    actor_user_id  uuid,
    metadata_json  text NOT NULL DEFAULT '{}',
    created_at     timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX tms_trip_events_trip_idx
    ON tms_trip_events (trip_id, created_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    tms_transport_modes,
    tms_locations,
    tms_vehicles,
    tms_drivers,
    tms_transport_requests,
    tms_shipment_groups,
    tms_shipments,
    tms_trips,
    tms_trip_stops,
    tms_trip_shipments,
    tms_incidents,
    tms_trip_events
TO auth_app;

GRANT SELECT ON TABLE
    tms_transport_modes,
    tms_locations,
    tms_vehicles,
    tms_drivers,
    tms_transport_requests,
    tms_shipment_groups,
    tms_shipments,
    tms_trips,
    tms_trip_stops,
    tms_trip_shipments,
    tms_incidents,
    tms_trip_events
TO auth_retention;
