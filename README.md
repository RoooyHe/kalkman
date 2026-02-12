# Kalkman - 用户画像分析后端

Kalkman 是一个基于 NestJS 的用户画像分析服务，用于分析 Photinia 浏览器扩展收集的用户评分数据。

## 系统架构

```
Photinia (数据收集) → Supabase (存储) → Kalkman (分析) → Kalkweb (可视化)
```

## 功能特性

### 用户画像分析
- 📊 评分统计（总数、平均分）
- 🏷️ 内容分类分析（社交媒体、视频娱乐、技术开发等）
- 🌐 域名访问分析（访问频率、评分）
- ⏰ 时间模式分析（小时分布、星期分布、高峰时段）
- 🎯 兴趣标签提取（基于中文分词）
- 😊 情感分析（正面/中性/负面比例）
- 💾 智能缓存（30分钟 TTL，自动刷新）

### 用户比较
- 👥 计算用户相似度（基于兴趣标签的余弦相似度）

## 技术栈

- **NestJS** - Node.js 框架
- **TypeScript** - 类型安全
- **Supabase** - 数据库和认证
- **Segment** - 中文分词库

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
