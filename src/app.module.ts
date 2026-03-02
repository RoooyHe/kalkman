import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { InterestAnalysisService } from './services/interest-analysis.service';
import { UserProfileService } from './services/user-profile.service';
import { ProfileCacheService } from './services/profile-cache.service';
import { ResourceService } from './services/resource.service';
import { RecommendationService } from './services/recommendation.service';
import { RatingService } from './services/rating.service';
import { AnalysisController } from './controllers/analysis.controller';
import { ProfileController } from './controllers/profile.controller';
import { ResourceController } from './controllers/resource.controller';
import { RecommendationController } from './controllers/recommendation.controller';
import { RatingController } from './controllers/rating.controller';
import { SupabaseService } from './services/supabase.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['.env.local', '.env'],
    }),
    DatabaseModule,
    AuthModule,
  ],
  controllers: [
    AnalysisController,
    ProfileController,
    ResourceController,
    RecommendationController,
    RatingController,
  ],
  providers: [
    SupabaseService,
    ProfileCacheService,
    InterestAnalysisService,
    UserProfileService,
    ResourceService,
    RecommendationService,
    RatingService,
  ],
})
export class AppModule {}
