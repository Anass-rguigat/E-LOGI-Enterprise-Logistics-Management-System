-- Ensure runtime app role can write logistics history events (V53 table).
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE logistics_request_events TO auth_app;
GRANT SELECT ON TABLE logistics_request_events TO auth_retention;
