import {
  DatabaseClient,
  DatabaseConfig,
  DatabaseProvider,
  QueryResult,
} from '../database.interface';
import * as fs from 'fs';
import * as path from 'path';

// Use require for better-sqlite3 to avoid ESM/CJS issues
const Database = require('better-sqlite3');

type DatabaseInstance = any;

export class SQLiteDatabaseClient implements DatabaseClient {
  constructor(private db: DatabaseInstance) {}

  async select<T = any>(
    table: string,
    options?: {
      columns?: string[];
      where?: Record<string, any>;
      orderBy?: { column: string; ascending?: boolean };
      limit?: number;
      offset?: number;
    },
  ): Promise<QueryResult<T[]>> {
    try {
      const columns = options?.columns?.join(', ') || '*';
      let sql = `SELECT ${columns} FROM ${table}`;
      const params: any[] = [];

      // WHERE 条件
      if (options?.where && Object.keys(options.where).length > 0) {
        const conditions = Object.keys(options.where).map((key) => {
          params.push(options.where![key]);
          return `${key} = ?`;
        });
        sql += ` WHERE ${conditions.join(' AND ')}`;
      }

      // ORDER BY
      if (options?.orderBy) {
        sql += ` ORDER BY ${options.orderBy.column} ${options.orderBy.ascending !== false ? 'ASC' : 'DESC'}`;
      }

      // LIMIT 和 OFFSET
      if (options?.limit) {
        sql += ` LIMIT ${options.limit}`;
      }
      if (options?.offset) {
        sql += ` OFFSET ${options.offset}`;
      }

      const stmt = this.db.prepare(sql);
      const data = stmt.all(...params);

      return {
        data: data as T[],
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  }

  async selectOne<T = any>(
    table: string,
    where: Record<string, any>,
  ): Promise<QueryResult<T>> {
    try {
      let sql = `SELECT * FROM ${table}`;
      const params: any[] = [];

      if (Object.keys(where).length > 0) {
        const conditions = Object.keys(where).map((key) => {
          params.push(where[key]);
          return `${key} = ?`;
        });
        sql += ` WHERE ${conditions.join(' AND ')}`;
      }

      sql += ' LIMIT 1';

      const stmt = this.db.prepare(sql);
      const data = stmt.get(...params);

      return {
        data: data as T,
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  }

  async insert<T = any>(
    table: string,
    data: any | any[],
    options?: {
      onConflict?: string;
      returning?: boolean;
    },
  ): Promise<QueryResult<T>> {
    try {
      const records = Array.isArray(data) ? data : [data];
      const results: any[] = [];

      for (const record of records) {
        const keys = Object.keys(record);
        const values = Object.values(record);
        const placeholders = keys.map(() => '?').join(', ');

        let sql = `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`;

        // 处理冲突
        if (options?.onConflict) {
          sql += ` ON CONFLICT(${options.onConflict}) DO UPDATE SET ${keys.map((k) => `${k} = excluded.${k}`).join(', ')}`;
        }

        const stmt = this.db.prepare(sql);
        const result = stmt.run(...values);

        if (options?.returning) {
          const selectStmt = this.db.prepare(
            `SELECT * FROM ${table} WHERE rowid = ?`,
          );
          const inserted = selectStmt.get(result.lastInsertRowid);
          results.push(inserted);
        } else {
          results.push({ id: result.lastInsertRowid });
        }
      }

      return {
        data: (Array.isArray(data) ? results : results[0]) as T,
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  }

  async update<T = any>(
    table: string,
    data: any,
    where: Record<string, any>,
  ): Promise<QueryResult<T>> {
    try {
      const setClause = Object.keys(data)
        .map((key) => `${key} = ?`)
        .join(', ');
      const setValues = Object.values(data);

      const whereClause = Object.keys(where)
        .map((key) => `${key} = ?`)
        .join(' AND ');
      const whereValues = Object.values(where);

      const sql = `UPDATE ${table} SET ${setClause} WHERE ${whereClause}`;
      const params = [...setValues, ...whereValues];

      const stmt = this.db.prepare(sql);
      stmt.run(...params);

      // 返回更新后的数据
      const updated = await this.select(table, { where });

      return {
        data: updated.data as T,
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  }

  async delete<T = any>(
    table: string,
    where: Record<string, any>,
  ): Promise<QueryResult<T>> {
    try {
      const whereClause = Object.keys(where)
        .map((key) => `${key} = ?`)
        .join(' AND ');
      const whereValues = Object.values(where);

      const sql = `DELETE FROM ${table} WHERE ${whereClause}`;

      const stmt = this.db.prepare(sql);
      stmt.run(...whereValues);

      return {
        data: null,
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  }

  async raw<T = any>(sql: string, params?: any[]): Promise<QueryResult<T>> {
    try {
      const stmt = this.db.prepare(sql);
      const data = params ? stmt.all(...params) : stmt.all();

      return {
        data: data as T,
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  }

  async transaction<T = any>(
    callback: (client: DatabaseClient) => Promise<T>,
  ): Promise<T> {
    try {
      this.db.exec('BEGIN TRANSACTION');
      const result = await callback(this);
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

export class SQLiteProvider implements DatabaseProvider {
  private db: DatabaseInstance | null = null;

  async initialize(config: DatabaseConfig): Promise<DatabaseClient> {
    const dbPath = config.sqlitePath || './data/kalkman.db';

    // 确保目录存在
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // 打开数据库
    this.db = new Database(dbPath);

    // 性能优化配置
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = NORMAL');
    this.db.pragma('cache_size = -64000'); // 64MB cache
    this.db.pragma('temp_store = MEMORY');
    this.db.pragma('busy_timeout = 5000');

    // 初始化表结构
    await this.initializeTables();

    return new SQLiteDatabaseClient(this.db);
  }

  async healthCheck(): Promise<boolean> {
    if (!this.db) {
      return false;
    }

    try {
      this.db.prepare('SELECT 1').get();
      return true;
    } catch {
      return false;
    }
  }

  private async initializeTables(): Promise<void> {
    if (!this.db) return;

    // 创建 rating_records 表
    this.db.exec(`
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
    `);

    // 创建 video_resources 表
    this.db.exec(`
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
    `);

    // 创建 user_profiles_cache 表
    this.db.exec(`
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
    `);

    // 创建 users 表（用于后端认证）
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        username TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        last_login_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    `);
  }
}
