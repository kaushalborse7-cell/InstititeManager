SELECT
    roles.name AS role,
    permissions.module,
    permissions.code,
    permissions.description
FROM role_permissions
JOIN roles
    ON role_permissions.role_id = roles.id
JOIN permissions
    ON role_permissions.permission_id = permissions.id
ORDER BY roles.name, permissions.module;
