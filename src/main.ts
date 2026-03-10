import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // 从配置中获取 CORS 设置
  const configService = app.get(ConfigService);
  const corsOrigin = configService.get<string>('cors.origin');
  
  // 启用 CORS，允许前端和浏览器插件访问
  app.enableCors({
    origin: (origin, callback) => {
      // 允许浏览器插件（chrome-extension:// 或 moz-extension://）
      if (!origin || origin.startsWith('chrome-extension://') || origin.startsWith('moz-extension://')) {
        callback(null, true);
        return;
      }
      
      // 允许配置的源
      const allowedOrigins = corsOrigin ? corsOrigin.split(',').map(o => o.trim()) : ['*'];
      if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  
  const port = configService.get<number>('port') || 8733;
  await app.listen(port);
  console.log(`Application is running on: http://localhost:${port}`);
  console.log(`CORS enabled for: ${corsOrigin}`);
  console.log(`API Endpoints:`);
  console.log(`  - GET /profile/:userId - 获取用户画像`);
  console.log(`  - GET /profile - 获取所有用户画像`);
  console.log(`  - GET /profile/:userId/interests - 获取用户兴趣标签`);
  console.log(`  - GET /profile/compare/similarity?user1=xxx&user2=yyy - 比较用户相似度`);
  console.log(`  - GET /analysis/user/:userId - 旧版兴趣分析`);
  console.log(`  - GET /analysis/all - 旧版全部分析`);
}
bootstrap();
