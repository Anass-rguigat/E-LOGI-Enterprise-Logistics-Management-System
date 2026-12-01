-- Attendance management: shifts catalog, records, corrections, periods.

CREATE TABLE work_shifts (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code                 varchar(64) NOT NULL,
    name                 varchar(200) NOT NULL,
    start_time           time NOT NULL,
    end_time             time NOT NULL,
    break_minutes        int NOT NULL DEFAULT 0,
    grace_late_minutes   int NOT NULL DEFAULT 10,
    grace_early_minutes  int NOT NULL DEFAULT 10,
    crosses_midnight     boolean NOT NULL DEFAULT false,
    active               boolean NOT NULL DEFAULT true,
    notes                text NOT NULL DEFAULT '',
    created_at           timestamptz NOT NULL DEFAULT NOW(),
    updated_at           timestamptz NOT NULL DEFAULT NOW(),
    deleted_at           timestamptz,
    CONSTRAINT work_shifts_break_chk CHECK (break_minutes >= 0),
    CONSTRAINT work_shifts_grace_late_chk CHECK (grace_late_minutes >= 0),
    CONSTRAINT work_shifts_grace_early_chk CHECK (grace_early_minutes >= 0)
);

CREATE UNIQUE INDEX work_shifts_code_uq ON work_shifts (upper(code)) WHERE deleted_at IS NULL;

INSERT INTO work_shifts (id, code, name, start_time, end_time, break_minutes, grace_late_minutes, grace_early_minutes, crosses_midnight, notes)
VALUES
    (gen_random_uuid(), 'DAY', 'Day shift', '08:00', '17:00', 60, 10, 10, false, 'Default day shift'),
    (gen_random_uuid(), 'NIGHT', 'Night shift', '22:00', '06:00', 45, 10, 10, true, 'Default night shift (crosses midnight)'),
    (gen_random_uuid(), 'ROTATING', 'Rotating shift', '06:00', '14:00', 30, 10, 10, false, 'Default rotating / early shift');

ALTER TABLE employees
    ADD COLUMN default_shift_id uuid REFERENCES work_shifts (id) ON DELETE SET NULL;

UPDATE employees e
SET default_shift_id = s.id
FROM work_shifts s
WHERE e.default_shift_id IS NULL
  AND s.deleted_at IS NULL
  AND upper(s.code) = upper(e.shift_pattern);

CREATE TABLE attendance_records (
    id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id              uuid NOT NULL REFERENCES employees (id) ON DELETE RESTRICT,
    shift_id                 uuid REFERENCES work_shifts (id) ON DELETE SET NULL,
    attendance_date          date NOT NULL,
    scheduled_start_at       timestamptz,
    scheduled_end_at         timestamptz,
    check_in_at              timestamptz,
    check_out_at             timestamptz,
    break_minutes            int NOT NULL DEFAULT 0,
    worked_minutes           int NOT NULL DEFAULT 0,
    late_minutes             int NOT NULL DEFAULT 0,
    early_departure_minutes  int NOT NULL DEFAULT 0,
    overtime_minutes         int NOT NULL DEFAULT 0,
    attendance_status        varchar(32) NOT NULL DEFAULT 'INCOMPLETE',
    validation_status        varchar(32) NOT NULL DEFAULT 'DRAFT',
    source                   varchar(32) NOT NULL DEFAULT 'SELF_SERVICE',
    notes                    text NOT NULL DEFAULT '',
    manual_reason            text,
    created_by_user_id       uuid REFERENCES users (id) ON DELETE SET NULL,
    updated_by_user_id       uuid REFERENCES users (id) ON DELETE SET NULL,
    validated_by_user_id     uuid REFERENCES users (id) ON DELETE SET NULL,
    validated_at             timestamptz,
    created_at               timestamptz NOT NULL DEFAULT NOW(),
    updated_at               timestamptz NOT NULL DEFAULT NOW(),
    deleted_at               timestamptz,
    CONSTRAINT attendance_status_chk CHECK (attendance_status IN (
        'PRESENT', 'LATE', 'ABSENT', 'ON_LEAVE', 'INCOMPLETE',
        'EARLY_DEPARTURE', 'OVERTIME', 'REST_DAY', 'HOLIDAY'
    )),
    CONSTRAINT attendance_validation_chk CHECK (validation_status IN (
        'DRAFT', 'PENDING_VALIDATION', 'VALIDATED', 'REJECTED', 'CLOSED'
    )),
    CONSTRAINT attendance_source_chk CHECK (source IN (
        'SELF_SERVICE', 'MANUAL', 'CORRECTION', 'SYSTEM'
    )),
    CONSTRAINT attendance_break_chk CHECK (break_minutes >= 0),
    CONSTRAINT attendance_checkout_chk CHECK (
        check_out_at IS NULL OR check_in_at IS NULL OR check_out_at >= check_in_at
    )
);

CREATE UNIQUE INDEX attendance_employee_date_shift_uq
    ON attendance_records (employee_id, attendance_date, coalesce(shift_id, '00000000-0000-0000-0000-000000000000'))
    WHERE deleted_at IS NULL;

CREATE INDEX attendance_employee_date_idx ON attendance_records (employee_id, attendance_date DESC)
    WHERE deleted_at IS NULL;
CREATE INDEX attendance_date_idx ON attendance_records (attendance_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX attendance_status_idx ON attendance_records (attendance_status) WHERE deleted_at IS NULL;
CREATE INDEX attendance_validation_idx ON attendance_records (validation_status) WHERE deleted_at IS NULL;

CREATE TABLE attendance_corrections (
    id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    attendance_id            uuid NOT NULL REFERENCES attendance_records (id) ON DELETE CASCADE,
    requested_check_in_at    timestamptz,
    requested_check_out_at   timestamptz,
    reason                   text NOT NULL,
    status                   varchar(32) NOT NULL DEFAULT 'PENDING',
    reviewer_comment         text,
    requested_by_user_id     uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    reviewed_by_user_id      uuid REFERENCES users (id) ON DELETE SET NULL,
    reviewed_at              timestamptz,
    original_check_in_at     timestamptz,
    original_check_out_at    timestamptz,
    created_at               timestamptz NOT NULL DEFAULT NOW(),
    updated_at               timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT attendance_correction_status_chk CHECK (status IN (
        'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'
    ))
);

CREATE INDEX attendance_corrections_attendance_idx ON attendance_corrections (attendance_id);
CREATE INDEX attendance_corrections_status_idx ON attendance_corrections (status);

CREATE TABLE attendance_periods (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    year               int NOT NULL,
    month              int NOT NULL,
    status             varchar(32) NOT NULL DEFAULT 'OPEN',
    closed_at          timestamptz,
    closed_by_user_id  uuid REFERENCES users (id) ON DELETE SET NULL,
    reopen_reason      text,
    reopened_at        timestamptz,
    reopened_by_user_id uuid REFERENCES users (id) ON DELETE SET NULL,
    summary_json       text,
    created_at         timestamptz NOT NULL DEFAULT NOW(),
    updated_at         timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT attendance_period_month_chk CHECK (month BETWEEN 1 AND 12),
    CONSTRAINT attendance_period_year_chk CHECK (year BETWEEN 2000 AND 2100),
    CONSTRAINT attendance_period_status_chk CHECK (status IN ('OPEN', 'CLOSED')),
    CONSTRAINT attendance_period_ym_uq UNIQUE (year, month)
);

COMMENT ON TABLE work_shifts IS 'Shift definitions used by attendance scheduling and calculations.';
COMMENT ON TABLE attendance_records IS 'One employee attendance record per scheduled work period / day.';
COMMENT ON TABLE attendance_corrections IS 'Employee correction requests against attendance records.';
COMMENT ON TABLE attendance_periods IS 'Monthly attendance open/closed periods.';
