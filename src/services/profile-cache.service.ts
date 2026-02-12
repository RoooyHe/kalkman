import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from './supabase.service';
import { UserProfile } from '../types/rating.types';

@Injectable()
export class ProfileCacheService {
  private readonly logger = new Logger(ProfileCacheService.name);
  private readonly CACHE_TTL_MINUTES = 30; // 缓存有效期 30 分钟

  constructor(private readonly supabaseService: SupabaseService) {}

  /**
   * 获取缓存的用户画像
   */
  async getCachedProfile(userId: string): Promise<UserProfile | null> {
    try {
      const { data, error } = await this.supabaseService.client
        .from('user_profiles_cache')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error || !data) {
        return null;
      }

      // 检查缓存是否过期
      const lastUpdated = new Date(data.last_updated);
      const now = new Date();
      const diffMinutes = (now.getTime() - lastUpdated.getTime()) / (1000 * 60);

      if (diffMinutes > this.CACHE_TTL_MINUTES) {
        this.logger.log(`Cache expired for user ${userId}`);
        return null;
      }

      // 转换为 UserProfile 格式
      return {
        userId: data.user_id,
        totalRatings: data.total_ratings,
        averageScore: parseFloat(data.average_score),
        categories: data.categories,
        domains: data.domains,
        timePatterns: data.time_patterns,
        interests: data.interests,
        sentiment: data.sentiment,
      };
    } catch (error) {
      this.logger.error(`Error getting cached profile: ${error.message}`);
      return null;
    }
  }

  /**
   * 保存用户画像到缓存
   */
  async saveProfile(profile: UserProfile): Promise<void> {
    try {
      const { error } = await this.supabaseService.client
        .from('user_profiles_cache')
        .upsert({
          user_id: profile.userId,
          total_ratings: profile.totalRatings,
          average_score: profile.averageScore,
          categories: profile.categories,
          domains: profile.domains,
          time_patterns: profile.timePatterns,
          interests: profile.interests,
          sentiment: profile.sentiment,
          last_updated: new Date().toISOString(),
        }, {
          onConflict: 'user_id'
        });

      if (error) {
        this.logger.error(`Error saving profile cache: ${error.message}`);
      } else {
        this.logger.log(`Profile cached for user ${profile.userId}`);
      }
    } catch (error) {
      this.logger.error(`Error saving profile: ${error.message}`);
    }
  }

  /**
   * 批量保存用户画像
   */
  async saveProfiles(profiles: Record<string, UserProfile>): Promise<void> {
    try {
      const records = Object.values(profiles).map(profile => ({
        user_id: profile.userId,
        total_ratings: profile.totalRatings,
        average_score: profile.averageScore,
        categories: profile.categories,
        domains: profile.domains,
        time_patterns: profile.timePatterns,
        interests: profile.interests,
        sentiment: profile.sentiment,
        last_updated: new Date().toISOString(),
      }));

      const { error } = await this.supabaseService.client
        .from('user_profiles_cache')
        .upsert(records, {
          onConflict: 'user_id'
        });

      if (error) {
        this.logger.error(`Error batch saving profiles: ${error.message}`);
      } else {
        this.logger.log(`Cached ${records.length} profiles`);
      }
    } catch (error) {
      this.logger.error(`Error batch saving profiles: ${error.message}`);
    }
  }

  /**
   * 清除用户缓存
   */
  async clearCache(userId: string): Promise<void> {
    try {
      await this.supabaseService.client
        .from('user_profiles_cache')
        .delete()
        .eq('user_id', userId);

      this.logger.log(`Cache cleared for user ${userId}`);
    } catch (error) {
      this.logger.error(`Error clearing cache: ${error.message}`);
    }
  }

  /**
   * 清除所有过期缓存
   */
  async clearExpiredCache(): Promise<void> {
    try {
      const expiryTime = new Date();
      expiryTime.setMinutes(expiryTime.getMinutes() - this.CACHE_TTL_MINUTES);

      const { error } = await this.supabaseService.client
        .from('user_profiles_cache')
        .delete()
        .lt('last_updated', expiryTime.toISOString());

      if (error) {
        this.logger.error(`Error clearing expired cache: ${error.message}`);
      } else {
        this.logger.log('Expired cache cleared');
      }
    } catch (error) {
      this.logger.error(`Error clearing expired cache: ${error.message}`);
    }
  }
}
