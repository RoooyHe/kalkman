/**
 * 数据库抽象接口
 * 支持多种数据库实现（Supabase、SQLite、PostgreSQL、MySQL）
 */

export interface DatabaseConfig {
  type: 'supabase' | 'sqlite' | 'postgres' | 'mysql';
  // Supabase 配置
  supabaseUrl?: string;
  supabaseKey?: string;
  // SQLite 配置
  sqlitePath?: string;
  // PostgreSQL/MySQL 配置
  host?: string;
  port?: number;
  database?: string;
  username?: string;
  password?: string;
}

export interface QueryResult<T = any> {
  data: T | null;
  error: Error | null;
  count?: number;
}

export interface DatabaseClient {
  /**
   * 查询数据
   */
  select<T = any>(
    table: string,
    options?: {
      columns?: string[];
      where?: Record<string, any>;
      orderBy?: { column: string; ascending?: boolean };
      limit?: number;
      offset?: number;
    },
  ): Promise<QueryResult<T[]>>;

  /**
   * 查询单条数据
   */
  selectOne<T = any>(
    table: string,
    where: Record<string, any>,
  ): Promise<QueryResult<T>>;

  /**
   * 插入数据
   */
  insert<T = any>(
    table: string,
    data: any | any[],
    options?: {
      onConflict?: string; // 冲突处理字段
      returning?: boolean; // 是否返回插入的数据
    },
  ): Promise<QueryResult<T>>;

  /**
   * 更新数据
   */
  update<T = any>(
    table: string,
    data: any,
    where: Record<string, any>,
  ): Promise<QueryResult<T>>;

  /**
   * 删除数据
   */
  delete<T = any>(
    table: string,
    where: Record<string, any>,
  ): Promise<QueryResult<T>>;

  /**
   * 执行原始 SQL
   */
  raw<T = any>(sql: string, params?: any[]): Promise<QueryResult<T>>;

  /**
   * 事务支持
   */
  transaction<T = any>(
    callback: (client: DatabaseClient) => Promise<T>,
  ): Promise<T>;

  /**
   * 关闭连接
   */
  close(): Promise<void>;
}

export interface DatabaseProvider {
  /**
   * 初始化数据库连接
   */
  initialize(config: DatabaseConfig): Promise<DatabaseClient>;

  /**
   * 健康检查
   */
  healthCheck(): Promise<boolean>;
}
