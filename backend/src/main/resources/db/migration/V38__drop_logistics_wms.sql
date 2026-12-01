-- Remove logistics clients / inbound / stock (user request: no clients, inbound, stock).

DROP TABLE IF EXISTS inbound_receipt_lines CASCADE;
DROP TABLE IF EXISTS inbound_receipts CASCADE;
DROP TABLE IF EXISTS inbound_order_lines CASCADE;
DROP TABLE IF EXISTS inbound_orders CASCADE;
DROP TABLE IF EXISTS stock_movements CASCADE;
DROP TABLE IF EXISTS stock_balances CASCADE;
DROP TABLE IF EXISTS logistics_clients CASCADE;

DELETE FROM role_permissions
WHERE permission_id IN (
    SELECT id FROM permissions
    WHERE code IN (
        'CLIENT_CREATE', 'CLIENT_READ', 'CLIENT_UPDATE', 'CLIENT_DELETE',
        'INBOUND_CREATE', 'INBOUND_READ', 'INBOUND_UPDATE', 'INBOUND_CONFIRM',
        'INBOUND_RECEIVE', 'INBOUND_POST',
        'STOCK_READ'
    )
);

DELETE FROM permissions
WHERE code IN (
    'CLIENT_CREATE', 'CLIENT_READ', 'CLIENT_UPDATE', 'CLIENT_DELETE',
    'INBOUND_CREATE', 'INBOUND_READ', 'INBOUND_UPDATE', 'INBOUND_CONFIRM',
    'INBOUND_RECEIVE', 'INBOUND_POST',
    'STOCK_READ'
);
