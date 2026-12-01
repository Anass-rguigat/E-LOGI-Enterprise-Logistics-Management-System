-- Allow post-execution confirmation status on logistics requests.

ALTER TABLE logistics_requests
    DROP CONSTRAINT IF EXISTS logistics_requests_status_chk;

ALTER TABLE logistics_requests
    ADD CONSTRAINT logistics_requests_status_chk
    CHECK (status::text = ANY (ARRAY[
        'DRAFT'::character varying,
        'VALIDATED'::character varying,
        'APPROVED'::character varying,
        'IN_PROGRESS'::character varying,
        'AWAITING_VALIDATION'::character varying,
        'COMPLETED'::character varying,
        'CANCELLED'::character varying
    ]::text[]));
