import { YamlConfigLoader } from './yaml-config.loader';

/**
 * 配置加载函数
 * 优先级: YAML 配置 > 环境变量 > 默认值
 */
export default () => {
  // 加载 YAML 配置
  const yamlConfig = YamlConfigLoader.load('config.yaml');

  // 合并配置（YAML 优先，但环境变量可以覆盖）
  const config = {
    // 服务器配置
    port: parseInt(process.env.PORT || yamlConfig.server?.port || '8733', 10),
    cors: {
      origin: process.env.CORS_ORIGIN || yamlConfig.server?.cors?.origin || 'http://localhost:3000',
      credentials: yamlConfig.server?.cors?.credentials ?? true,
    },

    // 数据库配置
    database: {
      type: process.env.DATABASE_TYPE || yamlConfig.database?.type || 'supabase',
      
      // Supabase
      supabaseUrl: process.env.SUPABASE_URL || yamlConfig.database?.supabase?.url,
      supabaseKey: process.env.SUPABASE_KEY || yamlConfig.database?.supabase?.key,
      
      // SQLite
      sqlitePath: process.env.SQLITE_PATH || yamlConfig.database?.sqlite?.path || './data/kalkman.db',
      sqliteOptions: yamlConfig.database?.sqlite?.options || {
        busyTimeout: 5000,
        journalMode: 'WAL',
      },
      
      // PostgreSQL/MySQL
      host: process.env.DB_HOST || yamlConfig.database?.postgres?.host || yamlConfig.database?.mysql?.host,
      port: parseInt(
        process.env.DB_PORT ||
        yamlConfig.database?.postgres?.port ||
        yamlConfig.database?.mysql?.port ||
        '5432',
        10,
      ),
      database: process.env.DB_NAME || yamlConfig.database?.postgres?.database || yamlConfig.database?.mysql?.database,
      username: process.env.DB_USERNAME || yamlConfig.database?.postgres?.username || yamlConfig.database?.mysql?.username,
      password: process.env.DB_PASSWORD || yamlConfig.database?.postgres?.password || yamlConfig.database?.mysql?.password,
      
      // 连接池配置
      pool: {
        min: parseInt(process.env.DB_POOL_MIN || '2', 10),
        max: parseInt(process.env.DB_POOL_MAX || '10', 10),
        idleTimeoutMillis: 30000,
        ...(yamlConfig.database?.postgres?.pool || yamlConfig.database?.mysql?.pool || {}),
      },
      
      // MySQL 字符集
      charset: yamlConfig.database?.mysql?.charset || 'utf8mb4',
    },

    // 缓存配置
    cache: {
      profileTTL: parseInt(process.env.CACHE_PROFILE_TTL || yamlConfig.cache?.profileTTL || '30', 10),
      recommendationTTL: parseInt(process.env.CACHE_RECOMMENDATION_TTL || yamlConfig.cache?.recommendationTTL || '10', 10),
    },

    // 推荐算法配置
    recommendation: {
      weights: yamlConfig.recommendation?.weights || {
        category: 30,
        tags: 25,
        author: 15,
        domain: 10,
        duration: 10,
        freshness: 10,
      },
      limits: yamlConfig.recommendation?.limits || {
        default: 20,
        max: 100,
      },
      similarity: yamlConfig.recommendation?.similarity || {
        minScore: 0.3,
        topK: 10,
      },
    },

    // 分析配置
    analysis: {
      segmentation: yamlConfig.analysis?.segmentation || {
        useStopWords: true,
        minWordLength: 2,
      },
      interests: yamlConfig.analysis?.interests || {
        maxTags: 20,
        minFrequency: 2,
      },
    },

    // 日志配置
    logging: {
      level: process.env.LOG_LEVEL || yamlConfig.logging?.level || 'info',
      format: process.env.LOG_FORMAT || yamlConfig.logging?.format || 'pretty',
      logQueries: process.env.LOG_QUERIES === 'true' || yamlConfig.logging?.logQueries || false,
    },

    // 安全配置
    security: {
      rateLimit: {
        enabled: process.env.RATE_LIMIT_ENABLED !== 'false' && (yamlConfig.security?.rateLimit?.enabled ?? true),
        windowMs: yamlConfig.security?.rateLimit?.windowMs || 60000,
        max: yamlConfig.security?.rateLimit?.max || 100,
      },
      corsWhitelist: (process.env.CORS_WHITELIST || yamlConfig.security?.corsWhitelist || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    },

    // 认证配置
    auth: {
      jwtSecret: process.env.JWT_SECRET || yamlConfig.auth?.jwtSecret || 'your-secret-key-change-in-production',
      jwtExpiresIn: process.env.JWT_EXPIRES_IN || yamlConfig.auth?.jwtExpiresIn || '7d',
      mode: process.env.AUTH_MODE || yamlConfig.auth?.mode || 'backend',
    },

    // 保留向后兼容
    supabase: {
      url: process.env.SUPABASE_URL || yamlConfig.database?.supabase?.url,
      key: process.env.SUPABASE_KEY || yamlConfig.database?.supabase?.key,
    },
  };

  return config;
};
