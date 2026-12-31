INSERT INTO roles (name, description)
VALUES
    ('admin', 'Manages institute operations'),
    ('teacher', 'Manages assigned academic activities'),
    ('student', 'Accesses personal academic information')
ON CONFLICT(name) DO NOTHING;