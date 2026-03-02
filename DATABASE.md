# 数据库抽象层

Kalkman 支持多种数据库后端，通过统一的抽象层实现无缝切换。

## 支持的数据库

- **Supabase** - 云端 PostgreSQL，内置认证和实时功能
- **SQLite** - 轻量级本地数据库，适合开发和小规模部署
- **PostgreSQL** - 强大的开源关系型数据库
- **MySQL** - 流行的开源关系型数据库

## 配置

### 环境变量

在 `.env` 文件中配置数据库类型和连接信息：

```bash
# 数据库类型选择
DATABASE_TYPE=supabase  # 可选: supabase | sqlite | postgres | mysql
```

### Supabase 配置

```bash
DATABASE_TYPE=supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-service-role-key
```

### SQLite 配置

```bash
DATABASE_TYPE=sqlite
SQLITE_PATH=./data/kalkman.db  # 可选，默认为此路径
```

SQLite 数据库文件会自动创建，表结构会在首次启动时初始化。

### PostgreSQL 配置

```bash
DATABASE_TYPE=postgres
DB_HOST=localhost
DB_PORT=5432
DB_NAME=kalkman
DB_USERNAME=postgres
DB_PASSWORD=your_password
```

运行迁移脚本创建表结构：

```bash
psql -U postgres -d kalkman -f migrations/postgres-schema.sql
```

### MySQL 配置

```bash
DATABASE_TYPE=mysql
DB_HOST=localhost
DB_PORT=3306
DB_NAME=kalkman
DB_USERNAME=root
DB_PASSWORD=your_password
```

运行迁移脚本创建表结构：

```bash
mysql -u root -p kalkman < migrations/mysql-schema.sql
```

## 安装依赖

```bash
# 安装所有数据库驱动
pnpm install

# 或者只安装需要的驱动
pnpm add sqlite sqlite3        # SQLite
pnpm add pg                    # PostgreSQL
pnpm add mysql2                # MySQL
```

## 数据库抽象接口

### DatabaseClient

所有数据库操作通过统一的 `DatabaseClient` 接口：

```typescript
interface DatabaseClient {
  // 查询多条数据
  select<T>(table: string, options?: SelectOptions): Promise<QueryResult<T[]>>;
  
  // 查询单条数据
  selectOne<T>(table: string, where: Record<string, any>): Promise<QueryResult<T>>;
  
  // 插入数据
  insert<T>(table: string, data: any | any[], options?: InsertOptions): Promise<QueryResult<T>>;
  
  // 更新数据
  update<T>(table: string, data: any, where: Record<string, any>): Promise<QueryResult<T>>;
  
  // 删除数据
  delete<T>(table: string, where: Record<string, any>): Promise<QueryResult<T>>;
  
  // 执行原始 SQL
  raw<T>(sql: string, params?: any[]): Promise<QueryResult<T>>;
  
  // 事务支持
  transaction<T>(callback: (client: DatabaseClient) => Promise<T>): Promise<T>;
  
  // 关闭连接
  close(): Promise<void>;
}
```

### 使用示例

在服务中注入 `DATABASE_CLIENT`：

```typescript
import { Injectable, Inject } from '@nestjs/common';
import { DATABASE_CLIENT } from './database/database.module';
import { DatabaseClient } from './database/database.interface';

@Injectable()
export class MyService {
  constructor(
    @Inject(DATABASE_CLIENT) private db: DatabaseClient,
  ) {}

  async getUserRatings(userId: string) {
    const result = await this.db.select('rating_records', {
      where: { user_id: userId },
      orderBy: { column: 'rated_at', ascending: false },
      limit: 10,
    });

    if (result.error) {
      throw result.error;
    }

    return result.data;
  }

  async saveRating(rating: any) {
    const result = await this.db.insert('rating_records', rating, {
      returning: true,
    });

    if (result.error) {
      throw result.error;
    }

    return result.data;
  }

  async updateRating(id: string, score: number) {
    const result = await this.db.update(
      'rating_records',
      { score },
      { id },
    );

    if (result.error) {
      throw result.error;
    }

    return result.data;
  }

  async deleteRating(id: string) {
    const result = await this.db.delete('rating_records', { id });

    if (result.error) {
      throw result.error;
    }

    return result.data;
  }

  // 事务示例
  async transferData(fromUserId: string, toUserId: string) {
    return this.db.transaction(async (tx) => {
      // 查询源用户数据
      const { data: ratings } = await tx.select('rating_records', {
        where: { user_id: fromUserId },
      });

      // 更新用户 ID
      for (const rating of ratings) {
        await tx.update(
          'rating_records',
          { user_id: toUserId },
          { id: rating.id },
        );
      }

      return ratings.length;
    });
  }
}
```

## 数据库特性对比

| 特性 | Supabase | SQLite | PostgreSQL | MySQL |
|------|----------|--------|------------|-------|
| 部署复杂度 | 低（云端） | 极低（本地文件） | 中等 | 中等 |
| 性能 | 高 | 中（单线程） | 高 | 高 |
| 并发支持 | 优秀 | 有限 | 优秀 | 优秀 |
| 事务支持 | ✅ | ✅ | ✅ | ✅ |
| JSON 支持 | ✅ (JSONB) | ✅ (JSON1) | ✅ (JSONB) | ✅ (JSON) |
| 全文搜索 | ✅ | 有限 | ✅ | ✅ |
| 适用场景 | 生产环境 | 开发/小规模 | 生产环境 | 生产环境 |

## 迁移指南

### 从 Supabase 迁移到 PostgreSQL

1. 导出 Supabase 数据：
```bash
# 使用 Supabase CLI 或 pg_dump
pg_dump -h db.your-project.supabase.co -U postgres -d postgres > backup.sql
```

2. 更新 `.env` 配置：
```bash
DATABASE_TYPE=postgres
DB_HOST=localhost
DB_PORT=5432
DB_NAME=kalkman
DB_USERNAME=postgres
DB_PASSWORD=your_password
```

3. 导入数据到 PostgreSQL：
```bash
psql -U postgres -d kalkman < backup.sql
```

### 从 Supabase 迁移到 SQLite

1. 导出数据为 JSON：
```typescript
// 使用 Supabase 客户端导出
const { data } = await supabase.from('rating_records').select('*');
fs.writeFileSync('ratings.json', JSON.stringify(data));
```

2. 更新 `.env` 配置：
```bash
DATABASE_TYPE=sqlite
SQLITE_PATH=./data/kalkman.db
```

3. 导入数据到 SQLite：
```typescript
// 使用数据库抽象层导入
const ratings = JSON.parse(fs.readFileSync('ratings.json'));
await db.insert('rating_records', ratings);
```

## 性能优化

### 索引优化

所有数据库都已创建必要的索引：

- `rating_records`: user_id, rated_at
- `video_resources`: user_id, category, source_domain
- `user_profiles_cache`: user_id, last_updated

### 连接池配置

PostgreSQL 和 MySQL 使用连接池，可通过环境变量调整：

```bash
# PostgreSQL
DB_POOL_MIN=2
DB_POOL_MAX=10

# MySQL
DB_POOL_MIN=2
DB_POOL_MAX=10
```

### SQLite 优化

SQLite 在高并发场景下性能有限，建议：

- 开发环境使用
- 单用户场景
- 读多写少的场景

生产环境推荐使用 Supabase、PostgreSQL 或 MySQL。

## 故障排查

### 连接失败

检查数据库服务是否运行：

```bash
# PostgreSQL
pg_isready -h localhost -p 5432

# MySQL
mysqladmin ping -h localhost -P 3306

# SQLite
ls -la ./data/kalkman.db
```

### 表不存在

运行迁移脚本创建表结构：

```bash
# PostgreSQL
psql -U postgres -d kalkman -f migrations/postgres-schema.sql

# MySQL
mysql -u root -p kalkman < migrations/mysql-schema.sql

# SQLite (自动创建)
# 删除数据库文件重新启动应用
rm ./data/kalkman.db
pnpm start
```

### 权限错误

确保数据库用户有足够权限：

```sql
-- PostgreSQL
GRANT ALL PRIVILEGES ON DATABASE kalkman TO your_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO your_user;

-- MySQL
GRANT ALL PRIVILEGES ON kalkman.* TO 'your_user'@'localhost';
FLUSH PRIVILEGES;
```

## 开发建议

1. **开发环境**: 使用 SQLite，快速启动，无需额外配置
2. **测试环境**: 使用 PostgreSQL 或 MySQL，与生产环境保持一致
3. **生产环境**: 使用 Supabase（云端）或自托管 PostgreSQL/MySQL
4. **数据迁移**: 使用统一的抽象层，确保代码兼容所有数据库
5. **性能测试**: 在目标数据库上进行性能测试，避免意外

## 扩展支持

如需支持其他数据库（如 MongoDB、Redis），可实现 `DatabaseProvider` 接口：

```typescript
export class MongoDBProvider implements DatabaseProvider {
  async initialize(config: DatabaseConfig): Promise<DatabaseClient> {
    // 实现 MongoDB 连接逻辑
  }

  async healthCheck(): Promise<boolean> {
    // 实现健康检查
  }
}
```

然后在 `database.factory.ts` 中注册新的提供者。
