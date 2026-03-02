# Kalkman - 智能推荐分析引擎

<div align="center">

**跨平台用户画像分析与个性化推荐系统**

[![NestJS](https://img.shields.io/badge/nestjs-10.4.22-red.svg)](https://nestjs.com/)
[![TypeScript](https://img.shields.io/badge/typescript-5.3.3-blue.svg)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[English](README_EN.md) | 简体中文

</div>

---

## 🌟 项目简介

Kalkman 是 Photinia 跨平台推荐系统的核心分析引擎，负责：

- 📊 **用户画像分析** - 基于浏览行为构建多维度用户画像
- 🎯 **智能推荐** - 跨平台个性化内容推荐
- 🔄 **实时计算** - 高性能推荐算法和智能缓存
- 📈 **数据洞察** - 用户行为分析和趋势预测

---

## 🏗️ 系统架构

```
Photinia (数据采集) → 数据库 (存储) → Kalkman (分析) → Kalkweb (可视化)
                                            ↓
                                    跨平台推荐注入
```

### 数据库支持

Kalkman 支持多种数据库后端，可根据需求灵活切换：

- **Supabase** - 云端 PostgreSQL，内置认证和实时功能（推荐生产环境）
- **SQLite** - 轻量级本地数据库（推荐开发环境）
- **PostgreSQL** - 强大的开源关系型数据库
- **MySQL** - 流行的开源关系型数据库

详见 [数据库配置文档](DATABASE.md)

---

## 🎯 核心功能

### 1. 用户画像分析

#### 多维度分析
- **评分统计**: 总数、平均分、分布
- **内容分类**: 社交媒体、视频娱乐、技术开发、新闻资讯等
- **域名分析**: 访问频率、评分、最后访问时间
- **时间模式**: 小时分布、星期分布、高峰时段
- **兴趣标签**: 基于中文分词的关键词提取
- **情感分析**: 正面/中性/负面比例

#### 智能缓存
- 缓存有效期：30 分钟
- 自动缓存：首次计算后自动保存
- 手动刷新：支持强制更新
- 过期清理：定期清理过期数据

### 2. 视频资源管理

#### 资源采集
- 批量保存视频信息
- 自动去重（基于 URL 哈希）
- 智能分类和标签提取
- 多平台支持（B站、YouTube、抖音）

#### 资源查询
- 按分类筛选
- 按平台筛选
- 分页查询
- 统计信息

### 3. 跨平台推荐引擎

#### 推荐算法
基于用户画像的多因素加权推荐：

```
推荐分数 = 分类匹配(30%) + 标签匹配(25%) + 作者匹配(15%) + 
          平台匹配(10%) + 时长匹配(10%) + 新鲜度(10%)
```

#### 推荐策略
- **个性化推荐**: 基于用户完整行为历史
- **相似视频**: 基于内容相似度
- **精排优化**: 对视频列表重新排序
- **混合推荐**: 平台原生 + 个性化混合

#### 用户偏好建模
- 分类偏好权重
- 标签偏好权重
- 作者偏好权重
- 平台偏好权重
- 时长偏好范围

### 4. 用户对比分析

- 计算用户相似度（余弦相似度）
- 基于兴趣标签的匹配
- 发现相似用户
- 协同过滤推荐（计划中）

---

## 🚀 快速开始

### 环境要求

- Node.js >= 18
- npm 或 pnpm
- 数据库（Supabase / SQLite / PostgreSQL / MySQL 任选其一）

### 安装依赖

```bash
npm install
# 或
pnpm install
```

### 环境配置

Kalkman 支持两种配置方式：

#### 方式 1: YAML 配置（推荐）

```bash
# 复制配置模板
cp config.example.yaml config.yaml

# 编辑配置文件
vim config.yaml
```

YAML 配置更直观、结构化，支持注释和环境变量替换：

```yaml
server:
  port: 8733

database:
  type: sqlite  # 开发环境使用 SQLite
  sqlite:
    path: ./data/kalkman.db

logging:
  level: debug
  logQueries: true
```

#### 方式 2: 环境变量

```bash
# 复制环境变量模板
cp .env.example .env

# 编辑环境变量
vim .env
```

环境变量可以覆盖 YAML 配置，适合 Docker 和 CI/CD。

详细配置说明见 [CONFIGURATION.md](CONFIGURATION.md)

### 快速配置示例

#### 选项 1: Supabase（推荐生产环境）

```env
DATABASE_TYPE=supabase
SUPABASE_URL=your_supabase_url
SUPABASE_KEY=your_supabase_service_role_key
PORT=8733
CORS_ORIGIN=http://localhost:3000
```

⚠️ **注意**: 使用 Service Role Key，不是 Anon Key

#### 选项 2: SQLite（推荐开发环境）

```env
DATABASE_TYPE=sqlite
SQLITE_PATH=./data/kalkman.db
PORT=8733
CORS_ORIGIN=http://localhost:3000
```

SQLite 无需额外配置，表结构会自动创建。

#### 选项 3: PostgreSQL

```env
DATABASE_TYPE=postgres
DB_HOST=localhost
DB_PORT=5432
DB_NAME=kalkman
DB_USERNAME=postgres
DB_PASSWORD=your_password
PORT=8733
CORS_ORIGIN=http://localhost:3000
```

#### 选项 4: MySQL

```env
DATABASE_TYPE=mysql
DB_HOST=localhost
DB_PORT=3306
DB_NAME=kalkman
DB_USERNAME=root
DB_PASSWORD=your_password
PORT=8733
CORS_ORIGIN=http://localhost:3000
```

### 数据库初始化

#### Supabase

执行以下 SQL 脚本创建必要的表：

```bash
# 1. 用户画像缓存表
psql -f supabase-cache-table.sql

# 2. 视频资源表
psql -f supabase-video-resources-table.sql

# 3. 如果表已存在，执行迁移
psql -f supabase-video-resources-migration.sql
```

#### SQLite

无需手动初始化，应用启动时会自动创建表结构。

#### PostgreSQL

```bash
# 创建数据库
createdb kalkman

# 执行迁移脚本
psql -U postgres -d kalkman -f migrations/postgres-schema.sql
```

#### MySQL

```bash
# 创建数据库
mysql -u root -p -e "CREATE DATABASE kalkman CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# 执行迁移脚本
mysql -u root -p kalkman < migrations/mysql-schema.sql
```

更多数据库配置详见 [DATABASE.md](DATABASE.md)

### 启动服务

```bash
# 开发模式（热重载）
npm run start:dev

# 生产构建
npm run build

# 生产运行
npm run start:prod
```

服务将在 `http://localhost:8733` 启动

---

## 📡 API 文档

### 用户画像 API

#### 获取用户画像
```http
GET /profile/:userId
GET /profile/:userId?refresh=true  # 跳过缓存
```

**响应示例:**
```json
{
  "success": true,
  "data": {
    "userId": "xxx",
    "totalRatings": 50,
    "averageScore": 7.2,
    "categories": [
      {
        "category": "技术开发",
        "count": 20,
        "averageScore": 8.5,
        "weight": 0.4
      }
    ],
    "interests": [
      {
        "tag": "编程",
        "weight": 85.5,
        "frequency": 10
      }
    ],
    "sentiment": {
      "positive": 0.6,
      "neutral": 0.3,
      "negative": 0.1,
      "overallSentiment": "positive"
    }
  }
}
```

#### 获取所有用户画像
```http
GET /profile
GET /profile?refresh=true
```

#### 强制刷新画像
```http
GET /profile/:userId/refresh
```

#### 获取兴趣标签
```http
GET /profile/:userId/interests?limit=10
```

#### 比较用户相似度
```http
GET /profile/compare/similarity?user1=xxx&user2=yyy
```

### 视频资源 API

#### 批量保存视频
```http
POST /resources/batch
Content-Type: application/json

{
  "userId": "xxx",
  "videos": [
    {
      "title": "视频标题",
      "url": "https://...",
      "author": "作者",
      "duration": "10:30",
      "cover": "https://...",
      "sourceUrl": "https://...",
      "sourceDomain": "bilibili.com",
      "extractedAt": "2024-01-15T10:30:00Z"
    }
  ],
  "sourceUrl": "https://...",
  "extractedAt": "2024-01-15T10:30:00Z"
}
```

#### 获取用户视频列表
```http
GET /resources/user/:userId?limit=50&offset=0&category=教育
```

#### 获取用户视频列表（带推荐排序）
```http
GET /resources/user/:userId/ranked?limit=50
```

#### 获取视频统计
```http
GET /resources/user/:userId/stats
```

### 推荐 API

#### 获取个性化推荐
```http
GET /recommendations/user/:userId?limit=20&minScore=0.3
```

**响应示例:**
```json
{
  "success": true,
  "data": [
    {
      "id": "xxx",
      "title": "视频标题",
      "url": "https://...",
      "score": 0.85,
      "scoreBreakdown": {
        "category": 0.3,
        "tags": 0.2,
        "author": 0.15,
        "domain": 0.1,
        "duration": 0.08,
        "freshness": 0.02
      }
    }
  ],
  "count": 20
}
```

#### 获取相似视频
```http
GET /recommendations/similar/:videoId?userId=xxx&limit=10
```

#### 批量精排
```http
POST /recommendations/batch-rank
Content-Type: application/json

{
  "userId": "xxx",
  "videos": [...]
}
```

完整 API 文档: [API.md](docs/API.md)

---

## 🧮 推荐算法详解

### 用户偏好建模

系统分析用户的视频资源库，提取以下特征：

1. **分类偏好** - 统计各分类视频数量，归一化为权重
2. **标签偏好** - 基于中文分词提取标签，统计频率
3. **作者偏好** - 统计各作者视频数量
4. **平台偏好** - 统计各平台视频数量
5. **时长偏好** - 计算偏好时长范围（中位数 ± 标准差）

### 推荐评分计算

每个视频的推荐分数由以下因素加权：

```typescript
score = 
  categoryMatch * 0.30 +    // 分类匹配
  tagsMatch * 0.25 +         // 标签匹配
  authorMatch * 0.15 +       // 作者匹配
  domainMatch * 0.10 +       // 平台匹配
  durationMatch * 0.10 +     // 时长匹配
  freshness * 0.10           // 新鲜度
```

### 相似度计算

基于 Jaccard 相似度计算视频相似性：

```typescript
similarity = 
  categoryMatch * 0.30 +     // 分类相同
  tagsJaccard * 0.40 +       // 标签重叠度
  authorMatch * 0.15 +       // 作者相同
  domainMatch * 0.10 +       // 平台相同
  durationSimilarity * 0.05  // 时长相近
```

详细算法说明: [RECOMMENDATION.md](RECOMMENDATION.md)

---

## 🗄️ 数据模型

### rating_records（评分记录）
用户对网页的评分数据

### video_resources（视频资源）
采集的视频信息

### user_profiles_cache（用户画像缓存）
预计算的用户画像数据

详细数据模型: [DATABASE.md](docs/DATABASE.md)

---

## 🔧 技术栈

- **框架**: NestJS 10.4.22
- **语言**: TypeScript 5.3.3
- **数据库**: Supabase (PostgreSQL)
- **分词**: Segment (中文分词)
- **缓存**: 内存缓存 + 数据库缓存

---

## 📂 项目结构

```
kalkman/
├── src/
│   ├── controllers/           # API 控制器
│   │   ├── profile.controller.ts
│   │   ├── resource.controller.ts
│   │   ├── recommendation.controller.ts
│   │   └── analysis.controller.ts
│   ├── services/              # 业务逻辑
│   │   ├── user-profile.service.ts
│   │   ├── resource.service.ts
│   │   ├── recommendation.service.ts
│   │   ├── profile-cache.service.ts
│   │   ├── interest-analysis.service.ts
│   │   └── supabase.service.ts
│   ├── types/                 # 类型定义
│   │   ├── rating.types.ts
│   │   └── resource.types.ts
│   ├── config/                # 配置
│   │   └── configuration.ts
│   ├── app.module.ts          # 应用模块
│   └── main.ts                # 入口文件
├── supabase-*.sql             # 数据库脚本
└── package.json
```

---

## 🛣️ 开发路线图

### ✅ 已完成
- [x] 用户画像分析
- [x] 智能缓存系统
- [x] 视频资源管理
- [x] 跨平台推荐算法
- [x] 用户相似度计算

### 🚧 进行中
- [ ] 推荐效果优化
- [ ] 性能优化和压测
- [ ] API 文档完善

### 📅 计划中
- [ ] 协同过滤推荐
- [ ] 深度学习模型
- [ ] 实时推荐（WebSocket）
- [ ] 推荐解释性
- [ ] A/B 测试框架
- [ ] 数据分析报告

---

## 🧪 测试

```bash
# 单元测试
npm run test

# E2E 测试
npm run test:e2e

# 测试覆盖率
npm run test:cov
```

---

## 📊 性能指标

- **响应时间**: < 100ms (缓存命中)
- **推荐计算**: < 500ms (50 个候选)
- **并发支持**: 1000+ QPS
- **缓存命中率**: > 80%

---

## 🤝 贡献指南

欢迎贡献代码！请查看 [CONTRIBUTING.md](CONTRIBUTING.md)

---

## 📄 许可证

MIT License - 详见 [LICENSE](LICENSE)

---

## 🙏 致谢

- [NestJS](https://nestjs.com/) - 渐进式 Node.js 框架
- [Supabase](https://supabase.com/) - 开源 Firebase 替代方案
- [Segment](https://github.com/leizongmin/node-segment) - 中文分词

---

<div align="center">

**⭐ 如果觉得有用，请给个 Star！**

Made with ❤️ by [RoyHe roooyhe@163.com]

</div>

## 环境配置

1. 复制 `.env.example` 为 `.env`
2. 填入 Supabase 配置：

```env
SUPABASE_URL=your_supabase_url
SUPABASE_KEY=your_supabase_service_role_key
PORT=8733
CORS_ORIGIN=http://localhost:3000
```

## 安装和运行

```bash
# 安装依赖
npm install

# 开发模式
npm run start:dev

# 生产构建
npm run build

# 生产运行
npm run start:prod
```

## API 端点

### 用户画像

#### 获取单个用户画像
```
GET /profile/:userId
GET /profile/:userId?refresh=true  # 跳过缓存，强制重新计算
```

返回示例：
```json
{
  "success": true,
  "data": {
    "userId": "xxx",
    "totalRatings": 50,
    "averageScore": 7.2,
    "categories": [
      {
        "category": "技术开发",
        "count": 20,
        "averageScore": 8.5,
        "weight": 0.4
      }
    ],
    "domains": [
      {
        "domain": "github.com",
        "count": 15,
        "averageScore": 9.0,
        "lastVisited": "2024-01-15T10:30:00Z"
      }
    ],
    "timePatterns": {
      "hourlyDistribution": { "9": 5, "14": 8, "20": 12 },
      "weekdayDistribution": { "1": 10, "2": 8 },
      "peakHours": [14, 20, 21]
    },
    "interests": [
      {
        "tag": "编程",
        "weight": 85.5,
        "frequency": 10
      }
    ],
    "sentiment": {
      "positive": 0.6,
      "neutral": 0.3,
      "negative": 0.1,
      "overallSentiment": "positive"
    }
  }
}
```

#### 获取所有用户画像
```
GET /profile
GET /profile?refresh=true  # 跳过缓存，强制重新计算
```

#### 强制刷新用户画像
```
GET /profile/:userId/refresh  # 清除缓存并重新计算
```

#### 获取用户兴趣标签
```
GET /profile/:userId/interests?limit=10
```

#### 比较用户相似度
```
GET /profile/compare/similarity?user1=xxx&user2=yyy
```

返回示例：
```json
{
  "success": true,
  "data": {
    "user1": "xxx",
    "user2": "yyy",
    "similarity": 0.75
  }
}
```

### 旧版分析接口（兼容）

```
GET /analysis/user/:userId
GET /analysis/all
```

## 数据模型

### RatingRecord（来自 Supabase）
```typescript
{
  id: string;
  user_id: string;
  url: string;
  title: string;
  score: number;        // 1-10
  rated_at: string;     // ISO timestamp
  created_at: string;
}
```

### UserProfileCache（Supabase 缓存表）
```typescript
{
  id: string;
  user_id: string;
  total_ratings: number;
  average_score: number;
  categories: object;    // JSONB
  domains: object;       // JSONB
  time_patterns: object; // JSONB
  interests: object;     // JSONB
  sentiment: object;     // JSONB
  last_updated: string;  // 缓存更新时间
  created_at: string;
}
```

### UserProfile（分析结果）
```typescript
{
  userId: string;
  totalRatings: number;
  averageScore: number;
  categories: CategoryScore[];
  domains: DomainScore[];
  timePatterns: TimePattern;
  interests: InterestTag[];
  sentiment: SentimentAnalysis;
}
```

## 分析算法

### 缓存策略
- 缓存有效期：30 分钟
- 自动缓存：首次计算后自动保存到 Supabase
- 缓存命中：直接从数据库读取，无需重新计算
- 手动刷新：通过 `?refresh=true` 或 `/refresh` 端点强制更新
- 过期清理：可定期清理过期缓存（需配置定时任务）

### 内容分类
基于 URL 域名的规则匹配，将网站分为：
- 社交媒体
- 视频娱乐
- 新闻资讯
- 电商购物
- 技术开发
- 搜索引擎
- 文档工具
- 其他

### 兴趣标签提取
1. 使用 Segment 进行中文分词
2. 过滤停用词和单字
3. 统计词频
4. 权重 = 评分 × 出现次数
5. 按权重排序，返回 Top 20

### 情感分析
- 正面：评分 7-10
- 中性：评分 4-6
- 负面：评分 1-3

### 用户相似度
基于兴趣标签的余弦相似度计算

## 开发计划

- [ ] 添加缓存层（Redis）
- [ ] 实现实时分析（WebSocket）
- [ ] 添加机器学习模型（内容推荐）
- [ ] 支持更多语言的分词
- [ ] 添加数据可视化接口

## License

MIT
