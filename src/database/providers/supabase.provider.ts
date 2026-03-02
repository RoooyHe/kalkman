import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  DatabaseClient,
  DatabaseConfig,
  DatabaseProvider,
  QueryResult,
} from '../database.interface';

export class SupabaseDatabaseClient implements DatabaseClient {
  constructor(private client: SupabaseClient) {}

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
      let query = this.client.from(table).select(options?.columns?.join(',') || '*');

      // 添加 where 条件
      if (options?.where) {
        for (const [key, value] of Object.entries(options.where)) {
          query = query.eq(key, value);
        }
      }

      // 添加排序
      if (options?.orderBy) {
        query = query.order(options.orderBy.column, {
          ascending: options.orderBy.ascending ?? true,
        });
      }

      // 添加分页
      if (options?.limit) {
        query = query.limit(options.limit);
      }
      if (options?.offset) {
        query = query.range(
          options.offset,
          options.offset + (options.limit || 50) - 1,
        );
      }

      const { data, error } = await query;

      return {
        data: data as T[],
        error: error ? new Error(error.message) : null,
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
      let query = this.client.from(table).select('*');

      for (const [key, value] of Object.entries(where)) {
        query = query.eq(key, value);
      }

      const { data, error } = await query.single();

      return {
        data: data as T,
        error: error ? new Error(error.message) : null,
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
      // 如果指定了 onConflict，使用 upsert 而不是 insert
      if (options?.onConflict) {
        const { data: result, error } = await this.client
          .from(table)
          .upsert(data, { onConflict: options.onConflict })
          .select();

        return {
          data: result as T,
          error: error ? new Error(error.message) : null,
        };
      }

      // 普通插入
      const { data: result, error } = await this.client
        .from(table)
        .insert(data)
        .select();

      return {
        data: result as T,
        error: error ? new Error(error.message) : null,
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
      let query = this.client.from(table).update(data);

      for (const [key, value] of Object.entries(where)) {
        query = query.eq(key, value);
      }

      const { data: result, error } = await query.select();

      return {
        data: result as T,
        error: error ? new Error(error.message) : null,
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
      let query = this.client.from(table).delete();

      for (const [key, value] of Object.entries(where)) {
        query = query.eq(key, value);
      }

      const { data, error } = await query.select();

      return {
        data: data as T,
        error: error ? new Error(error.message) : null,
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
      const { data, error } = await this.client.rpc('exec_sql', {
        query: sql,
        params: params || [],
      });

      return {
        data: data as T,
        error: error ? new Error(error.message) : null,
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
    // Supabase 不直接支持事务，使用 RPC 或在应用层处理
    return callback(this);
  }

  async close(): Promise<void> {
    // Supabase 客户端不需要显式关闭
  }
}

export class SupabaseProvider implements DatabaseProvider {
  private client: SupabaseClient | null = null;

  async initialize(config: DatabaseConfig): Promise<DatabaseClient> {
    if (!config.supabaseUrl || !config.supabaseKey) {
      throw new Error('Supabase URL and Key are required');
    }

    this.client = createClient(config.supabaseUrl, config.supabaseKey);

    return new SupabaseDatabaseClient(this.client);
  }

  async healthCheck(): Promise<boolean> {
    if (!this.client) {
      return false;
    }

    try {
      const { error } = await this.client.from('rating_records').select('id').limit(1);
      return !error;
    } catch {
      return false;
    }
  }
}
