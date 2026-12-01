-- Leave requests: reason, optional attachment, approve/reject workflow.

CREATE TABLE leave_requests (
    id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id            uuid NOT NULL REFERENCES employees (id) ON DELETE CASCADE,
    leave_type             varchar(32) NOT NULL,
    start_date             date NOT NULL,
    end_date               date NOT NULL,
    reason                 text NOT NULL,
    status                 varchar(32) NOT NULL DEFAULT 'PENDING',
    reviewer_comment       text,
    file_id                uuid REFERENCES stored_files (id) ON DELETE SET NULL,
    requested_by_user_id   uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    reviewed_by_user_id    uuid REFERENCES users (id) ON DELETE SET NULL,
    reviewed_at            timestamptz,
    created_at             timestamptz NOT NULL DEFAULT NOW(),
    updated_at             timestamptz NOT NULL DEFAULT NOW(),
    deleted_at             timestamptz,
    CONSTRAINT leave_requests_dates_chk CHECK (end_date >= start_date),
    CONSTRAINT leave_requests_type_chk CHECK (
        leave_type IN ('ANNUAL', 'SICK', 'UNPAID', 'OTHER')
    ),
    CONSTRAINT leave_requests_status_chk CHECK (
        status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')
    )
);

CREATE INDEX leave_requests_employee_idx
    ON leave_requests (employee_id)
    WHERE deleted_at IS NULL;

CREATE INDEX leave_requests_status_idx
    ON leave_requests (status)
    WHERE deleted_at IS NULL;

CREATE INDEX leave_requests_dates_idx
    ON leave_requests (start_date, end_date)
    WHERE deleted_at IS NULL;

CREATE INDEX leave_requests_file_idx ON leave_requests (file_id);

COMMENT ON TABLE leave_requests IS 'Employee leave requests with optional supporting document and approval workflow.';
