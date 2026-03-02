import * as mysql from 'mysql2/promise';
import {
  DatabaseClient,
  DatabaseConfig,
  DatabaseProvider,
  QueryResult,
} from '../database.interface';

export class MySQLDatabaseClient implements DatabaseClient {
  constructor(private pool: mysql.Pool) {}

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

      if (options?.where && Object.keys(options.where).length > 0) {
        const conditions = Object.keys(options.where).map((key) => {
          params.push(options.where![key]);
          return `${key} = ?`;
        });
        sql += ` WHERE ${conditions.join(' AND ')}`;
      }

      if (options?.orderBy) {
        sql += ` ORDER BY ${options.orderBy.column} ${options.orderBy.ascending !== false ? 'ASC' : 'DESC'}`;
      }

      if (options?.limit) {
        sql += ` LIMIT ?`;
        params.push(options.limit);
      }

      if (options?.offset) {
        sql += ` OFFSET ?`;
        params.push(options.offset);
      }

      const [rows] = await this.pool.execute(sql, params);

      return {
        data: rows as T[],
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

      const [rows] = await this.pool.execute(sql, params);
      const data = (rows as any[])[0];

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

        if (options?.onConflict) {
          sql += ` ON DUPLICATE KEY UPDATE ${keys.map((k) => `${k} = VALUES(${k})`).join(', ')}`;
        }

        const [result] = await this.pool.execute(sql, values as any);
        const insertResult = result as mysql.ResultSetHeader;

        if (options?.returning) {
          const [rows] = await this.pool.execute(
            `SELECT * FROM ${table} WHERE id = ?`,
            [insertResult.insertId],
          );
          results.push((rows as any[])[0]);
        } else {
          results.push({ id: insertResult.insertId });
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

      await this.pool.execute(sql, params);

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

      await this.pool.execute(sql, whereValues);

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
      const [rows] = await this.pool.execute(sql, params || []);

      return {
        data: rows as T,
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
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const transactionClient = new MySQLTransactionClient(connection);
      const result = await callback(transactionClient);
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

class MySQLTransactionClient implements DatabaseClient {
  constructor(private connection: mysql.PoolConnection) {}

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
    const pool = { execute: this.connection.execute.bind(this.connection) } as any;
    const dbClient = new MySQLDatabaseClient(pool);
    return dbClient.select(table, options);
  }

  async selectOne<T = any>(
    table: string,
    where: Record<string, any>,
  ): Promise<QueryResult<T>> {
    const pool = { execute: this.connection.execute.bind(this.connection) } as any;
    const dbClient = new MySQLDatabaseClient(pool);
    return dbClient.selectOne(table, where);
  }

  async insert<T = any>(
    table: string,
    data: any | any[],
    options?: { onConflict?: string; returning?: boolean },
  ): Promise<QueryResult<T>> {
    const pool = { execute: this.connection.execute.bind(this.connection) } as any;
    const dbClient = new MySQLDatabaseClient(pool);
    return dbClient.insert(table, data, options);
  }

  async update<T = any>(
    table: string,
    data: any,
    where: Record<string, any>,
  ): Promise<QueryResult<T>> {
    const pool = { execute: this.connection.execute.bind(this.connection) } as any;
    const dbClient = new MySQLDatabaseClient(pool);
    return dbClient.update(table, data, where);
  }

  async delete<T = any>(
    table: string,
    where: Record<string, any>,
  ): Promise<QueryResult<T>> {
    const pool = { execute: this.connection.execute.bind(this.connection) } as any;
    const dbClient = new MySQLDatabaseClient(pool);
    return dbClient.delete(table, where);
  }

  async raw<T = any>(sql: string, params?: any[]): Promise<QueryResult<T>> {
    const pool = { execute: this.connection.execute.bind(this.connection) } as any;
    const dbClient = new MySQLDatabaseClient(pool);
    return dbClient.raw(sql, params);
  }

  async transaction<T = any>(
    callback: (client: DatabaseClient) => Promise<T>,
  ): Promise<T> {
    return callback(this);
  }

  async close(): Promise<void> {
    // 事务客户端不关闭连接
  }
}

export class MySQLProvider implements DatabaseProvider {
  private pool: mysql.Pool | null = null;

  async initialize(config: DatabaseConfig): Promise<DatabaseClient> {
    this.pool = mysql.createPool({
      host: config.host || 'localhost',
      port: config.port || 3306,
      database: config.database,
      user: config.username,
      password: config.password,
    });

    return new MySQLDatabaseClient(this.pool);
  }

  async healthCheck(): Promise<boolean> {
    if (!this.pool) {
      return false;
    }

    try {
      const [rows] = await this.pool.execute('SELECT 1');
      return (rows as any[]).length === 1;
    } catch {
      return false;
    }
  }
}
