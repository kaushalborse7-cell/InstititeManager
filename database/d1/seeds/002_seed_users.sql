INSERT INTO users (role_id, full_name, email)
VALUES
    (1, 'Demo Admin', 'admin@example.com'),

    (2, 'Rahul Patil', 'teacher1@example.com'),
    (2, 'Priya Sharma', 'teacher2@example.com'),
    (2, 'Amit Deshmukh', 'teacher3@example.com'),

    (3, 'Aarav Patil', 'student1@example.com'),
    (3, 'Ananya Sharma', 'student2@example.com'),
    (3, 'Rohan Joshi', 'student3@example.com'),
    (3, 'Sneha More', 'student4@example.com'),
    (3, 'Aditya Pawar', 'student5@example.com')

ON CONFLICT(email) DO NOTHING;