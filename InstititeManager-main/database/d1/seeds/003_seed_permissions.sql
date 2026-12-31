INSERT INTO permissions (code, module, description)
VALUES
    ('users.manage', 'Users', 'Manage users'),
    ('students.manage', 'Students', 'Manage students'),
    ('admissions.manage', 'Admissions', 'Manage admissions'),

    ('fees.manage', 'Fees', 'Manage fee records'),
    ('fees.view_own', 'Fees', 'View personal fee records'),

    ('academic.manage', 'Academic', 'Manage academic structure'),
    ('timetable.view', 'Academic', 'View authorized timetable'),

    ('attendance.mark', 'Attendance', 'Mark attendance'),
    ('attendance.view', 'Attendance', 'View authorized attendance'),

    ('materials.manage', 'Learning', 'Manage study materials'),
    ('materials.view', 'Learning', 'View published materials'),

    ('homework.manage', 'Learning', 'Manage homework'),
    ('homework.view', 'Learning', 'View assigned homework'),
    ('homework.submit', 'Learning', 'Submit own homework'),

    ('exams.manage', 'Examination', 'Manage examinations'),
    ('marks.enter', 'Examination', 'Enter marks'),
    ('results.publish', 'Examination', 'Publish results'),
    ('results.view', 'Examination', 'View authorized results'),

    ('performance.view', 'Performance', 'View authorized progress'),

    ('notices.manage', 'Communication', 'Manage notices'),
    ('notices.view', 'Communication', 'View notices'),

    ('reports.view', 'Reports', 'View management reports'),
    ('settings.manage', 'Settings', 'Manage system settings')

ON CONFLICT(code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT roles.id, permissions.id
FROM roles
CROSS JOIN permissions
WHERE roles.name = 'admin'
AND permissions.code NOT IN (
    'homework.submit',
    'fees.view_own'
)
ON CONFLICT(role_id, permission_id) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT roles.id, permissions.id
FROM roles
CROSS JOIN permissions
WHERE roles.name = 'teacher'
AND permissions.code IN (
    'timetable.view',
    'attendance.mark',
    'attendance.view',
    'materials.manage',
    'materials.view',
    'homework.manage',
    'homework.view',
    'exams.manage',
    'marks.enter',
    'results.publish',
    'results.view',
    'performance.view',
    'notices.view'
)
ON CONFLICT(role_id, permission_id) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT roles.id, permissions.id
FROM roles
CROSS JOIN permissions
WHERE roles.name = 'student'
AND permissions.code IN (
    'fees.view_own',
    'timetable.view',
    'attendance.view',
    'materials.view',
    'homework.view',
    'homework.submit',
    'results.view',
    'performance.view',
    'notices.view'
)
ON CONFLICT(role_id, permission_id) DO NOTHING;