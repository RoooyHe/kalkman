-- 用户表（用于后端认证方案）
-- 注意：如果使用 Supabase Auth，此表可选

-- PostgreSQL
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  username VARCHAR(100),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_login_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- MySQL
-- CREATE TABLE IF NOT EXISTS users (
--   id VARCHAR(36) PRIMARY KEY,
--   email VARCHAR(255) NOT NULL UNIQUE,
--   password_hash VARCHAR(255) NOT NULL,
--   username VARCHAR(100),
--   created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
--   updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
--   last_login_at DATETIME,
--   INDEX idx_users_email (email)
-- ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- SQLite
-- CREATE TABLE IF NOT EXISTS users (
--   id TEXT PRIMARY KEY,
--   email TEXT NOT NULL UNIQUE,
--   password_hash TEXT NOT NULL,
--   username TEXT,
--   created_at TEXT DEFAULT CURRENT_TIMESTAMP,
--   updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
--   last_login_at TEXT
-- );
-- CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
