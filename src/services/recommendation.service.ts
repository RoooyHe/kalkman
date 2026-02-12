import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from './supabase.service';
import { UserProfileService } from './user-profile.service';
import { VideoResourceRecord } from '../types/resource.types';
const Segment = require('segment');

export interface UserPreference {
  userId: string;
  categoryWeights: Record<string, number>; // 分类权重
  tagWeights: Record<string, number>; // 标签权重
  authorWeights: Record<string, number>; // 作者权重
  domainWeights: Record<string, number>; // 域名权重
  timePreference: number[]; // 时长偏好 [min, max]
}

export interface ScoredVideo extends VideoResourceRecord {
  score: number;
  scoreBreakdown: {
    category: number;
    tags: number;
    author: number;
    domain: number;
    duration: number;
    freshness: number;
  };
}

@Injectable()
export class RecommendationService {
  private readonly logger = new Logger(RecommendationService.name);
  private segment: any;

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly profileService: UserProfileService,
  ) {
    this.segment = new Segment();
    this.segment.useDefault();
  }

  /**
   * 为用户推荐视频（基于资源库）
   */
  async recommendVideos(
    userId: string,
    options?: {
      limit?: number;
      excludeViewed?: boolean;
      minScore?: number;
    },
  ): Promise<ScoredVideo[]> {
    try {
      const limit = options?.limit || 20;
      const minScore = options?.minScore || 0.3;

      // 1. 获取用户偏好
      const preference = await this.getUserPreference(userId);

      // 2. 获取候选视频（用户资源库中的视频）
      const candidates = await this.getCandidateVideos(userId);

      if (candidates.length === 0) {
        this.logger.log(`用户 ${userId} 资源库为空，无法推荐`);
        return [];
      }

      // 3. 计算每个视频的推荐分数
      const scoredVideos = candidates.map((video) =>
        this.scoreVideo(video, preference),
      );

      // 4. 过滤低分视频
      const filtered = scoredVideos.filter((v) => v.score >= minScore);

      // 5. 按分数排序
      const sorted = filtered.sort((a, b) => b.score - a.score);

      // 6. 返回 Top N
      return sorted.slice(0, limit);
    } catch (error) {
      this.logger.error(`推荐视频失败: ${error.message}`);
      throw error;
    }
  }

  /**
   * 精排视频列表（对已有列表进行重新排序）
   */
  async rankVideos(
    userId: string,
    videos: VideoResourceRecord[],
  ): Promise<ScoredVideo[]> {
    try {
      // 获取用户偏好
      const preference = await this.getUserPreference(userId);

      // 计算分数
      const scoredVideos = videos.map((video) =>
        this.scoreVideo(video, preference),
      );

      // 按分数排序
      return scoredVideos.sort((a, b) => b.score - a.score);
    } catch (error) {
      this.logger.error(`精排视频失败: ${error.message}`);
      throw error;
    }
  }

  /**
   * 获取相似视频推荐
   */
  async getSimilarVideos(
    userId: string,
    videoId: string,
    limit: number = 10,
  ): Promise<ScoredVideo[]> {
    try {
      // 获取目标视频
      const { data: targetVideo, error } = await this.supabaseService.client
        .from('video_resources')
        .select('*')
        .eq('id', videoId)
        .single();

      if (error || !targetVideo) {
        throw new Error('视频不存在');
      }

      // 获取候选视频
      const candidates = await this.getCandidateVideos(userId);

      // 计算相似度
      const scoredVideos = candidates
        .filter((v) => v.id !== videoId)
        .map((video) => ({
          ...video,
          score: this.calculateSimilarity(targetVideo, video),
          scoreBreakdown: {
            category: 0,
            tags: 0,
            author: 0,
            domain: 0,
            duration: 0,
            freshness: 0,
          },
        }));

      // 排序并返回
      return scoredVideos.sort((a, b) => b.score - a.score).slice(0, limit);
    } catch (error) {
      this.logger.error(`获取相似视频失败: ${error.message}`);
      throw error;
    }
  }

  // ========== 私有方法 ==========

  /**
   * 获取用户偏好
   */
  private async getUserPreference(userId: string): Promise<UserPreference> {
    try {
      // 获取用户画像
      const profile = await this.profileService.getUserProfile(userId);

      // 获取用户的视频资源
      const { data: videos, error } = await this.supabaseService.client
        .from('video_resources')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(200); // 最近 200 个视频

      if (error) throw error;

      // 计算分类权重
      const categoryWeights: Record<string, number> = {};
      const tagWeights: Record<string, number> = {};
      const authorWeights: Record<string, number> = {};
      const domainWeights: Record<string, number> = {};
      const durations: number[] = [];

      for (const video of videos as VideoResourceRecord[]) {
        // 分类权重
        if (video.category) {
          categoryWeights[video.category] =
            (categoryWeights[video.category] || 0) + 1;
        }

        // 标签权重
        if (video.tags) {
          for (const tag of video.tags) {
            tagWeights[tag] = (tagWeights[tag] || 0) + 1;
          }
        }

        // 作者权重
        if (video.author) {
          authorWeights[video.author] =
            (authorWeights[video.author] || 0) + 1;
        }

        // 域名权重
        if (video.source_domain) {
          domainWeights[video.source_domain] =
            (domainWeights[video.source_domain] || 0) + 1;
        }

        // 时长统计
        if (video.duration) {
          const seconds = this.parseDuration(video.duration);
          if (seconds > 0) {
            durations.push(seconds);
          }
        }
      }

      // 归一化权重
      this.normalizeWeights(categoryWeights);
      this.normalizeWeights(tagWeights);
      this.normalizeWeights(authorWeights);
      this.normalizeWeights(domainWeights);

      // 计算时长偏好（中位数 ± 标准差）
      const timePreference = this.calculateTimePreference(durations);

      return {
        userId,
        categoryWeights,
        tagWeights,
        authorWeights,
        domainWeights,
        timePreference,
      };
    } catch (error) {
      this.logger.error(`获取用户偏好失败: ${error.message}`);
      // 返回默认偏好
      return {
        userId,
        categoryWeights: {},
        tagWeights: {},
        authorWeights: {},
        domainWeights: {},
        timePreference: [0, 3600],
      };
    }
  }

  /**
   * 获取候选视频
   */
  private async getCandidateVideos(
    userId: string,
  ): Promise<VideoResourceRecord[]> {
    try {
      const { data, error } = await this.supabaseService.client
        .from('video_resources')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(500); // 最多 500 个候选

      if (error) throw error;

      return data as VideoResourceRecord[];
    } catch (error) {
      this.logger.error(`获取候选视频失败: ${error.message}`);
      return [];
    }
  }

  /**
   * 计算视频推荐分数
   */
  private scoreVideo(
    video: VideoResourceRecord,
    preference: UserPreference,
  ): ScoredVideo {
    const breakdown = {
      category: 0,
      tags: 0,
      author: 0,
      domain: 0,
      duration: 0,
      freshness: 0,
    };

    // 1. 分类匹配（权重 30%）
    if (video.category && preference.categoryWeights[video.category]) {
      breakdown.category = preference.categoryWeights[video.category] * 0.3;
    }

    // 2. 标签匹配（权重 25%）
    if (video.tags && video.tags.length > 0) {
      let tagScore = 0;
      for (const tag of video.tags) {
        if (preference.tagWeights[tag]) {
          tagScore += preference.tagWeights[tag];
        }
      }
      breakdown.tags = Math.min(tagScore / video.tags.length, 1) * 0.25;
    }

    // 3. 作者匹配（权重 15%）
    if (video.author && preference.authorWeights[video.author]) {
      breakdown.author = preference.authorWeights[video.author] * 0.15;
    }

    // 4. 域名匹配（权重 10%）
    if (
      video.source_domain &&
      preference.domainWeights[video.source_domain]
    ) {
      breakdown.domain = preference.domainWeights[video.source_domain] * 0.1;
    }

    // 5. 时长匹配（权重 10%）
    if (video.duration) {
      const seconds = this.parseDuration(video.duration);
      if (
        seconds >= preference.timePreference[0] &&
        seconds <= preference.timePreference[1]
      ) {
        breakdown.duration = 0.1;
      } else {
        // 超出偏好范围，给予惩罚
        const distance = Math.min(
          Math.abs(seconds - preference.timePreference[0]),
          Math.abs(seconds - preference.timePreference[1]),
        );
        breakdown.duration = Math.max(0, 0.1 - distance / 3600);
      }
    }

    // 6. 新鲜度（权重 10%）
    const daysSinceExtracted =
      (Date.now() - new Date(video.extracted_at).getTime()) /
      (1000 * 60 * 60 * 24);
    breakdown.freshness = Math.max(0, 0.1 * (1 - daysSinceExtracted / 30)); // 30 天内线性衰减

    // 总分
    const score =
      breakdown.category +
      breakdown.tags +
      breakdown.author +
      breakdown.domain +
      breakdown.duration +
      breakdown.freshness;

    return {
      ...video,
      score: Math.round(score * 1000) / 1000, // 保留 3 位小数
      scoreBreakdown: breakdown,
    };
  }

  /**
   * 计算两个视频的相似度
   */
  private calculateSimilarity(
    video1: VideoResourceRecord,
    video2: VideoResourceRecord,
  ): number {
    let similarity = 0;

    // 1. 分类相同（权重 30%）
    if (video1.category && video1.category === video2.category) {
      similarity += 0.3;
    }

    // 2. 标签重叠（权重 40%）
    if (video1.tags && video2.tags) {
      const tags1 = new Set(video1.tags);
      const tags2 = new Set(video2.tags);
      const intersection = new Set(
        [...tags1].filter((tag) => tags2.has(tag)),
      );
      const union = new Set([...tags1, ...tags2]);
      const jaccard = intersection.size / union.size;
      similarity += jaccard * 0.4;
    }

    // 3. 作者相同（权重 15%）
    if (video1.author && video1.author === video2.author) {
      similarity += 0.15;
    }

    // 4. 域名相同（权重 10%）
    if (
      video1.source_domain &&
      video1.source_domain === video2.source_domain
    ) {
      similarity += 0.1;
    }

    // 5. 时长相近（权重 5%）
    if (video1.duration && video2.duration) {
      const duration1 = this.parseDuration(video1.duration);
      const duration2 = this.parseDuration(video2.duration);
      const diff = Math.abs(duration1 - duration2);
      similarity += Math.max(0, 0.05 * (1 - diff / 3600));
    }

    return Math.round(similarity * 1000) / 1000;
  }

  /**
   * 归一化权重
   */
  private normalizeWeights(weights: Record<string, number>): void {
    const total = Object.values(weights).reduce((sum, w) => sum + w, 0);
    if (total > 0) {
      for (const key in weights) {
        weights[key] = weights[key] / total;
      }
    }
  }

  /**
   * 计算时长偏好
   */
  private calculateTimePreference(durations: number[]): [number, number] {
    if (durations.length === 0) {
      return [0, 3600]; // 默认 0-60 分钟
    }

    // 排序
    durations.sort((a, b) => a - b);

    // 计算中位数
    const median =
      durations.length % 2 === 0
        ? (durations[durations.length / 2 - 1] +
            durations[durations.length / 2]) /
          2
        : durations[Math.floor(durations.length / 2)];

    // 计算标准差
    const mean = durations.reduce((sum, d) => sum + d, 0) / durations.length;
    const variance =
      durations.reduce((sum, d) => sum + Math.pow(d - mean, 2), 0) /
      durations.length;
    const stdDev = Math.sqrt(variance);

    // 偏好范围：中位数 ± 1 个标准差
    const min = Math.max(0, median - stdDev);
    const max = median + stdDev;

    return [Math.round(min), Math.round(max)];
  }

  /**
   * 解析时长字符串为秒数
   */
  private parseDuration(duration: string): number {
    try {
      const parts = duration.split(':').map((p) => parseInt(p));

      if (parts.length === 3) {
        // HH:MM:SS
        return parts[0] * 3600 + parts[1] * 60 + parts[2];
      } else if (parts.length === 2) {
        // MM:SS
        return parts[0] * 60 + parts[1];
      } else if (parts.length === 1) {
        // SS
        return parts[0];
      }

      return 0;
    } catch {
      return 0;
    }
  }
}
