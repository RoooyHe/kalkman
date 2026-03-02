import { Pool, PoolClient } from 'pg';
import {
  DatabaseClient,
  DatabaseConfig,
  DatabaseProvider,
  QueryResult,
} from '../database.interface';

export class PostgresDatabaseClient implements DatabaseClient {
  constructor(private pool: Pool) {}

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
      let paramIndex = 1;

      if (options?.where && Object.keys(options.where).length > 0) {
        const conditions = Object.keys(options.where).map((key) => {
          params.push(options.where![key]);
          return `${key} = $${paramIndex++}`;
        });
        sql += ` WHERE ${conditions.join(' AND ')}`;
      }

      if (options?.orderBy) {
        sql += ` ORDER BY ${options.orderBy.column} ${options.orderBy.ascending !== false ? 'ASC' : 'DESC'}`;
      }

      if (options?.limit) {
        sql += ` LIMIT $${paramIndex++}`;
        params.push(options.limit);
      }

      if (options?.offset) {
        sql += ` OFFSET $${paramIndex++}`;
        params.push(options.offset);
      }

      const result = await this.pool.query(sql, params);

      return {
        data: result.rows as T[],
        error: null,
        count: result.rowCount || 0,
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
      let paramIndex = 1;

      if (Object.keys(where).length > 0) {
        const conditions = Object.keys(where).map((key) => {
          params.push(where[key]);
          return `${key} = $${paramIndex++}`;
        });
        sql += ` WHERE ${conditions.join(' AND ')}`;
      }

      sql += ' LIMIT 1';

      const result = await this.pool.query(sql, params);

      return {
        data: result.rows[0] as T,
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
        const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');

        let sql = `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`;

        if (options?.onConflict) {
          sql += ` ON CONFLICT (${options.onConflict}) DO UPDATE SET ${keys.map((k, i) => `${k} = EXCLUDED.${k}`).join(', ')}`;
        }

        if (options?.returning !== false) {
          sql += ' RETURNING *';
        }

        const result = await this.pool.query(sql, values);
        results.push(result.rows[0]);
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
      const setKeys = Object.keys(data);
      const setValues = Object.values(data);
      const whereKeys = Object.keys(where);
      const whereValues = Object.values(where);

      let paramIndex = 1;
      const setClause = setKeys
        .map((key) => `${key} = $${paramIndex++}`)
        .join(', ');
      const whereClause = whereKeys
        .map((key) => `${key} = $${paramIndex++}`)
        .join(' AND ');

      const sql = `UPDATE ${table} SET ${setClause} WHERE ${whereClause} RETURNING *`;
      const params = [...setValues, ...whereValues];

      const result = await this.pool.query(sql, params);

      return {
        data: result.rows as T,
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
      const whereKeys = Object.keys(where);
      const whereValues = Object.values(where);

      let paramIndex = 1;
      const whereClause = whereKeys
        .map((key) => `${key} = $${paramIndex++}`)
        .join(' AND ');

      const sql = `DELETE FROM ${table} WHERE ${whereClause} RETURNING *`;

      const result = await this.pool.query(sql, whereValues);

      return {
        data: result.rows as T,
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
      const result = await this.pool.query(sql, params || []);

      return {
        data: result.rows as T,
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
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const transactionClient = new PostgresTransactionClient(client);
      const result = await callback(transactionClient);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

class PostgresTransactionClient implements DatabaseClient {
  constructor(private client: PoolClient) {}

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
    const dbClient = new PostgresDatabaseClient(this.client as any);
    return dbClient.select(table, options);
  }

  async selectOne<T = any>(
    table: string,
    where: Record<string, any>,
  ): Promise<QueryResult<T>> {
    const dbClient = new PostgresDatabaseClient(this.client as any);
    return dbClient.selectOne(table, where);
  }

  async insert<T = any>(
    table: string,
    data: any | any[],
    options?: { onConflict?: string; returning?: boolean },
  ): Promise<QueryResult<T>> {
    const dbClient = new PostgresDatabaseClient(this.client as any);
    return dbClient.insert(table, data, options);
  }

  async update<T = any>(
    table: string,
    data: any,
    where: Record<string, any>,
  ): Promise<QueryResult<T>> {
    const dbClient = new PostgresDatabaseClient(this.client as any);
    return dbClient.update(table, data, where);
  }

  async delete<T = any>(
    table: string,
    where: Record<string, any>,
  ): Promise<QueryResult<T>> {
    const dbClient = new PostgresDatabaseClient(this.client as any);
    return dbClient.delete(table, where);
  }

  async raw<T = any>(sql: string, params?: any[]): Promise<QueryResult<T>> {
    const dbClient = new PostgresDatabaseClient(this.client as any);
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

export class PostgresProvider implements DatabaseProvider {
  private pool: Pool | null = null;

  async initialize(config: DatabaseConfig): Promise<DatabaseClient> {
    this.pool = new Pool({
      host: config.host || 'localhost',
      port: config.port || 5432,
      database: config.database,
      user: config.username,
      password: config.password,
    });

    return new PostgresDatabaseClient(this.pool);
  }

  async healthCheck(): Promise<boolean> {
    if (!this.pool) {
      return false;
    }

    try {
      const result = await this.pool.query('SELECT 1');
      return result.rowCount === 1;
    } catch {
      return false;
    }
  }
}
