CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    firebase_uid TEXT UNIQUE,

    role_id INTEGER NOT NULL,

    full_name TEXT NOT NULL,

    email TEXT UNIQUE,

    phone TEXT,

    profile_image_url TEXT,

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (
            status IN ('active', 'inactive', 'pending')
        ),

    last_login_at TEXT,

    created_at TEXT DEFAULT CURRENT_TIMESTAMP,

    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (role_id)
        REFERENCES roles(id)
);

CREATE INDEX IF NOT EXISTS idx_users_role_id
ON users(role_id);