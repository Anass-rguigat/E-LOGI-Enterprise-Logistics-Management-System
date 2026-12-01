-- Backfill auto external references for existing trips.
UPDATE tms_trips
SET external_reference = 'REF-' || number
WHERE deleted_at IS NULL
  AND (external_reference IS NULL OR btrim(external_reference) = '');
