-- SQLite 数据库表结构

-- 评分记录表
CREATE TABLE IF NOT EXISTS rating_records (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  score INTEGER NOT NULL CHECK (score >= 1 AND score <= 10),
  rated_at TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rating_records_user_id ON rating_records(user_id);
CREATE INDEX IF NOT EXISTS idx_rating_records_rated_at ON rating_records(rated_at);

-- 视频资源表
CREATE TABLE IF NOT EXISTS video_resources (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  url_hash TEXT,
  author TEXT,
  duration TEXT,
  cover TEXT,
  source_url TEXT NOT NULL,
  source_domain TEXT NOT NULL,
  category TEXT,
  tags TEXT,
  extracted_at TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, url_hash)
);

CREATE INDEX IF NOT EXISTS idx_video_resources_user_id ON video_resources(user_id);
CREATE INDEX IF NOT EXISTS idx_video_resources_category ON video_resources(category);
CREATE INDEX IF NOT EXISTS idx_video_resources_source_domain ON video_resources(source_domain);

-- 用户画像缓存表
CREATE TABLE IF NOT EXISTS user_profiles_cache (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE,
  total_ratings INTEGER NOT NULL,
  average_score REAL NOT NULL,
  categories TEXT NOT NULL,
  domains TEXT NOT NULL,
  time_patterns TEXT NOT NULL,
  interests TEXT NOT NULL,
  sentiment TEXT NOT NULL,
  last_updated TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_cache_user_id ON user_profiles_cache(user_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_cache_last_updated ON user_profiles_cache(last_updated);
