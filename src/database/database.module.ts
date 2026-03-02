import { Module, Global } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseClient } from './database.interface';
import { DatabaseFactory } from './database.factory';

export const DATABASE_CLIENT = 'DATABASE_CLIENT';

@Global()
@Module({
  providers: [
    {
      provide: DATABASE_CLIENT,
      useFactory: async (configService: ConfigService): Promise<DatabaseClient> => {
        const dbType = configService.get<string>('database.type') || 'supabase';

        const config = {
          type: dbType as any,
          // Supabase
          supabaseUrl: configService.get<string>('database.supabaseUrl'),
          supabaseKey: configService.get<string>('database.supabaseKey'),
          // SQLite
          sqlitePath: configService.get<string>('database.sqlitePath'),
          // PostgreSQL/MySQL
          host: configService.get<string>('database.host'),
          port: configService.get<number>('database.port'),
          database: configService.get<string>('database.database'),
          username: configService.get<string>('database.username'),
          password: configService.get<string>('database.password'),
        };

        return DatabaseFactory.createClient(config);
      },
      inject: [ConfigService],
    },
  ],
  exports: [DATABASE_CLIENT],
})
export class DatabaseModule {}
