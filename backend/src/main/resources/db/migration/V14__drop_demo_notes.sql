-- Remove demo notes feature (table + NOTE_* permissions).

DROP TABLE IF EXISTS demo_notes;

DELETE FROM role_permissions
WHERE permission_id IN (
    SELECT id FROM permissions WHERE code LIKE 'NOTE_%'
);

DELETE FROM permissions WHERE code LIKE 'NOTE_%';
