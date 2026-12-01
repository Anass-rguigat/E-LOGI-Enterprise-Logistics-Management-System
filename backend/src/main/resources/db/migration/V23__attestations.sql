-- HR attestations: generated professional certificates stored as PDF.

CREATE TABLE attestations (
    id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    reference              varchar(32) NOT NULL,
    attestation_type       varchar(64) NOT NULL,
    employee_id            uuid NOT NULL REFERENCES employees (id) ON DELETE CASCADE,
    issue_date             date NOT NULL,
    issue_place            varchar(120),
    purpose                varchar(500),
    payload_json           text NOT NULL DEFAULT '{}',
    file_id                uuid NOT NULL REFERENCES stored_files (id) ON DELETE RESTRICT,
    generated_by_user_id   uuid REFERENCES users (id) ON DELETE SET NULL,
    created_at             timestamptz NOT NULL DEFAULT NOW(),
    updated_at             timestamptz NOT NULL DEFAULT NOW(),
    deleted_at             timestamptz,
    CONSTRAINT attestations_type_chk CHECK (
        attestation_type IN (
            'TRAVAIL',
            'SALAIRE',
            'REMUNERATION',
            'PRESENCE',
            'STAGE',
            'FIN_TRAVAIL',
            'CESSATION_ACTIVITE',
            'FONCTION',
            'ANCIENNETE',
            'CONGE',
            'REPRISE_TRAVAIL'
        )
    )
);

CREATE UNIQUE INDEX attestations_reference_uq
    ON attestations (upper(reference))
    WHERE deleted_at IS NULL;

CREATE INDEX attestations_employee_idx
    ON attestations (employee_id)
    WHERE deleted_at IS NULL;

CREATE INDEX attestations_type_idx
    ON attestations (attestation_type)
    WHERE deleted_at IS NULL;

CREATE INDEX attestations_file_idx ON attestations (file_id);

COMMENT ON TABLE attestations IS 'Generated HR attestation PDFs (travail, salaire, congé, …).';
