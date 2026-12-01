-- Local uploaded files (logos, document images). Served via /api/v1/files/{id}.

CREATE TABLE stored_files (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    original_filename  varchar(255) NOT NULL,
    content_type       varchar(128) NOT NULL,
    size_bytes         bigint NOT NULL,
    storage_key        varchar(512) NOT NULL,
    created_at         timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT stored_files_size_chk CHECK (size_bytes >= 0),
    CONSTRAINT stored_files_storage_key_uq UNIQUE (storage_key)
);

CREATE INDEX stored_files_created_at_idx ON stored_files (created_at DESC);

COMMENT ON TABLE stored_files IS 'Metadata for files stored on disk under app.files.storage-path.';
