-- MySQL 数据库表结构

-- 评分记录表
CREATE TABLE IF NOT EXISTS rating_records (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  score INT NOT NULL CHECK (score >= 1 AND score <= 10),
  rated_at DATETIME NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_rating_records_user_id (user_id),
  INDEX idx_rating_records_rated_at (rated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 视频资源表
CREATE TABLE IF NOT EXISTS video_resources (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  url_hash VARCHAR(64),
  author VARCHAR(255),
  duration VARCHAR(50),
  cover TEXT,
  source_url TEXT NOT NULL,
  source_domain VARCHAR(255) NOT NULL,
  category VARCHAR(100),
  tags TEXT,
  extracted_at DATETIME NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_user_url (user_id, url_hash),
  INDEX idx_video_resources_user_id (user_id),
  INDEX idx_video_resources_category (category),
  INDEX idx_video_resources_source_domain (source_domain)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 用户画像缓存表
CREATE TABLE IF NOT EXISTS user_profiles_cache (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL UNIQUE,
  total_ratings INT NOT NULL,
  average_score FLOAT NOT NULL,
  categories JSON NOT NULL,
  domains JSON NOT NULL,
  time_patterns JSON NOT NULL,
  interests JSON NOT NULL,
  sentiment JSON NOT NULL,
  last_updated DATETIME NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_profiles_cache_user_id (user_id),
  INDEX idx_user_profiles_cache_last_updated (last_updated)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
