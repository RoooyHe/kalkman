import { DatabaseClient, DatabaseConfig } from './database.interface';
import { SupabaseProvider } from './providers/supabase.provider';
import { SQLiteProvider } from './providers/sqlite.provider';
import { PostgresProvider } from './providers/postgres.provider';
import { MySQLProvider } from './providers/mysql.provider';

export class DatabaseFactory {
  static async createClient(config: DatabaseConfig): Promise<DatabaseClient> {
    let provider;

    switch (config.type) {
      case 'supabase':
        provider = new SupabaseProvider();
        break;
      case 'sqlite':
        provider = new SQLiteProvider();
        break;
      case 'postgres':
        provider = new PostgresProvider();
        break;
      case 'mysql':
        provider = new MySQLProvider();
        break;
      default:
        throw new Error(`Unsupported database type: ${config.type}`);
    }

    return provider.initialize(config);
  }
}
