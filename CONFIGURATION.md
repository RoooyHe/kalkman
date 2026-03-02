# 配置管理指南

Kalkman 支持灵活的配置管理，使用 **YAML + 环境变量** 的混合方案。

## 📋 配置方式

### 1. YAML 配置文件（推荐）

结构化、直观、易于维护的配置方式。

```bash
# 复制示例配置
cp config.example.yaml config.yaml

# 编辑配置
vim config.yaml
```

### 2. 环境变量

适合 Docker、CI/CD 等场景，可以覆盖 YAML 配置。

```bash
export DATABASE_TYPE=sqlite
export PORT=8733
```

### 3. .env 文件

传统的环境变量文件，与 YAML 配合使用。

```bash
cp .env.example .env
vim .env
```

## 🎯 配置优先级

```
环境变量 > YAML 配置 > 默认值
```

这意味着：
1. 环境变量可以覆盖 YAML 配置
2. YAML 配置可以覆盖默认值
3. 未配置的项使用默认值

## 📝 YAML 配置示例

### 开发环境配置

```yaml
# config.yaml
server:
  port: 8733
  cors:
    origin: http://localhost:3000

database:
  type: sqlite
  sqlite:
    path: ./data/kalkman.db
    options:
      busyTimeout: 5000
      journalMode: WAL

logging:
  level: debug
  format: pretty
  logQueries: true
```

### 生产环境配置

```yaml
# config.yaml
server:
  port: ${PORT:8733}
  cors:
    origin: ${CORS_ORIGIN}

database:
  type: supabase
  supabase:
    url: ${SUPABASE_URL}
    key: ${SUPABASE_KEY}

cache:
  profileTTL: 60
  recommendationTTL: 30

logging:
  level: info
  format: json
  logQueries: false

security:
  rateLimit:
    enabled: true
    max: 200
```

## 🔧 配置项说明

### 服务器配置 (server)

```yaml
server:
  port: 8733                              # 服务端口
  cors:
    origin: http://localhost:3000         # CORS 允许的源
    credentials: true                     # 是否允许携带凭证
```

### 数据库配置 (database)

#### 通用配置

```yaml
database:
  type: supabase  # 数据库类型: supabase | sqlite | postgres | mysql
```

#### Supabase

```yaml
database:
  type: supabase
  supabase:
    url: https://your-project.supabase.co
    key: your-service-role-key
```

#### SQLite

```yaml
database:
  type: sqlite
  sqlite:
    path: ./data/kalkman.db
    options:
      busyTimeout: 5000      # 忙碌超时（毫秒）
      journalMode: WAL       # 日志模式（WAL 提升并发性能）
```

#### PostgreSQL

```yaml
database:
  type: postgres
  postgres:
    host: localhost
    port: 5432
    database: kalkman
    username: postgres
    password: your_password
    pool:
      min: 2                 # 最小连接数
      max: 10                # 最大连接数
      idleTimeoutMillis: 30000
```

#### MySQL

```yaml
database:
  type: mysql
  mysql:
    host: localhost
    port: 3306
    database: kalkman
    username: root
    password: your_password
    pool:
      min: 2
      max: 10
      idleTimeoutMillis: 30000
    charset: utf8mb4         # 字符集
```

### 缓存配置 (cache)

```yaml
cache:
  profileTTL: 30             # 用户画像缓存时间（分钟）
  recommendationTTL: 10      # 推荐结果缓存时间（分钟）
```

### 推荐算法配置 (recommendation)

```yaml
recommendation:
  # 权重配置（总和应为 100）
  weights:
    category: 30             # 分类匹配权重
    tags: 25                 # 标签匹配权重
    author: 15               # 作者偏好权重
    domain: 10               # 平台偏好权重
    duration: 10             # 时长偏好权重
    freshness: 10            # 新鲜度权重
  
  # 推荐数量限制
  limits:
    default: 20              # 默认推荐数量
    max: 100                 # 最大推荐数量
  
  # 相似度配置
  similarity:
    minScore: 0.3            # 最低相似度分数（0-1）
    topK: 10                 # 返回 Top K 相似视频
```

### 分析配置 (analysis)

```yaml
analysis:
  # 中文分词配置
  segmentation:
    useStopWords: true       # 是否使用停用词过滤
    minWordLength: 2         # 最小词长
  
  # 兴趣标签提取
  interests:
    maxTags: 20              # 最大标签数量
    minFrequency: 2          # 最小词频
```

### 日志配置 (logging)

```yaml
logging:
  level: info                # 日志级别: debug | info | warn | error
  format: pretty             # 日志格式: json | pretty
  logQueries: false          # 是否记录 SQL 查询
```

### 安全配置 (security)

```yaml
security:
  # API 限流
  rateLimit:
    enabled: true            # 是否启用限流
    windowMs: 60000          # 时间窗口（毫秒）
    max: 100                 # 最大请求数
  
  # CORS 白名单（逗号分隔）
  corsWhitelist: http://localhost:3000,http://localhost:5173
```

## 🔐 环境变量替换

YAML 配置支持环境变量替换：

```yaml
# 必须存在的环境变量
database:
  supabase:
    url: ${SUPABASE_URL}

# 带默认值的环境变量
server:
  port: ${PORT:8733}

# 复杂示例
database:
  postgres:
    host: ${DB_HOST:localhost}
    port: ${DB_PORT:5432}
```

语法：
- `${ENV_VAR}` - 必须存在的环境变量
- `${ENV_VAR:default}` - 带默认值的环境变量

## 📦 多环境配置

### 方案 1: 不同的配置文件

```bash
# 开发环境
cp config.dev.yaml config.yaml

# 生产环境
cp config.prod.yaml config.yaml
```

### 方案 2: 环境变量覆盖

```bash
# 开发环境
export DATABASE_TYPE=sqlite
pnpm start:dev

# 生产环境
export DATABASE_TYPE=supabase
export SUPABASE_URL=...
export SUPABASE_KEY=...
pnpm start:prod
```

### 方案 3: 本地覆盖配置

```bash
# 创建本地配置（不提交到 Git）
cp config.yaml config.local.yaml

# 修改代码加载 config.local.yaml
# 或使用环境变量指定配置文件
export CONFIG_FILE=config.local.yaml
```

## 🐳 Docker 配置

### Dockerfile

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

# 复制配置文件
COPY config.yaml ./

EXPOSE 8733

CMD ["npm", "run", "start:prod"]
```

### docker-compose.yml

```yaml
version: '3.8'

services:
  kalkman:
    build: .
    ports:
      - "8733:8733"
    environment:
      - DATABASE_TYPE=postgres
      - DB_HOST=postgres
      - DB_PORT=5432
      - DB_NAME=kalkman
      - DB_USERNAME=postgres
      - DB_PASSWORD=password
    volumes:
      - ./config.yaml:/app/config.yaml
    depends_on:
      - postgres

  postgres:
    image: postgres:15-alpine
    environment:
      - POSTGRES_DB=kalkman
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=password
    volumes:
      - postgres_data:/var/lib/postgresql/data

volumes:
  postgres_data:
```

## 🔍 配置验证

启动时会自动验证配置：

```typescript
// 在代码中验证必需的配置
import { YamlConfigLoader } from './config/yaml-config.loader';

const config = YamlConfigLoader.load('config.yaml');

// 验证必需的配置项
YamlConfigLoader.validate(config, [
  'database.type',
  'server.port',
]);
```

## 🛠️ 故障排查

### 配置文件不存在

```
警告: 配置文件不存在: /path/to/config.yaml
将使用环境变量和默认值
```

**解决方案**: 复制 `config.example.yaml` 为 `config.yaml`

### 环境变量未设置

```yaml
# 如果 SUPABASE_URL 未设置，会保持原样
url: ${SUPABASE_URL}
```

**解决方案**: 
1. 设置环境变量: `export SUPABASE_URL=...`
2. 或使用默认值: `url: ${SUPABASE_URL:https://default.supabase.co}`

### 配置项缺失

```
错误: 缺少必需的配置项: database.supabase.url
```

**解决方案**: 在 YAML 或环境变量中设置该配置项

## 📚 最佳实践

1. **开发环境**: 使用 `config.yaml` 配置 SQLite
2. **生产环境**: 使用环境变量配置 Supabase/PostgreSQL
3. **敏感信息**: 使用环境变量，不要提交到 Git
4. **配置模板**: 维护 `config.example.yaml` 作为参考
5. **本地覆盖**: 使用 `config.local.yaml`（已加入 .gitignore）
6. **文档同步**: 修改配置时同步更新文档

## 🔄 迁移指南

### 从纯环境变量迁移到 YAML

1. 创建 `config.yaml`:
```bash
cp config.example.yaml config.yaml
```

2. 将 `.env` 中的配置迁移到 `config.yaml`

3. 保留敏感信息在环境变量中:
```yaml
database:
  supabase:
    url: ${SUPABASE_URL}
    key: ${SUPABASE_KEY}
```

4. 测试配置:
```bash
pnpm start:dev
```

### 保持向后兼容

现有的环境变量配置仍然有效，无需修改即可运行。
