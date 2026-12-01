-- Professional attributes for TMS transport incidents.

ALTER TABLE tms_incidents
    ADD COLUMN IF NOT EXISTS category varchar(32) NOT NULL DEFAULT 'OTHER',
    ADD COLUMN IF NOT EXISTS location_note varchar(200) NOT NULL DEFAULT '';

ALTER TABLE tms_incidents DROP CONSTRAINT IF EXISTS tms_incidents_category_chk;
ALTER TABLE tms_incidents ADD CONSTRAINT tms_incidents_category_chk CHECK (
    category IN (
        'DELAY',
        'DAMAGE',
        'SAFETY',
        'DOCUMENTATION',
        'CUSTOMS',
        'VEHICLE',
        'DRIVER',
        'CARGO',
        'CUSTOMER',
        'OTHER'
    )
);

CREATE INDEX IF NOT EXISTS tms_incidents_shipment_idx
    ON tms_incidents (shipment_id)
    WHERE shipment_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS tms_incidents_category_idx
    ON tms_incidents (organisation_id, category);

CREATE INDEX IF NOT EXISTS tms_incidents_status_sev_idx
    ON tms_incidents (organisation_id, status, severity);
