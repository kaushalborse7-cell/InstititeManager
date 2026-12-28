SELECT
    users.id,
    users.full_name,
    users.email,
    roles.name AS role,
    users.status
FROM users
JOIN roles
    ON users.role_id = roles.id
ORDER BY users.id;