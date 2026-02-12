import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from './supabase.service';
import {
  VideoResource,
  VideoResourceRecord,
  BatchVideoRequest,
} from '../types/resource.types';
const Segment = require('segment');

@Injectable()
export class ResourceService {
  private readonly logger = new Logger(ResourceService.name);
  private segment: any;

  constructor(private readonly supabaseService: SupabaseService) {
    this.segment = new Segment();
    this.segment.useDefault();
  }

  /**
   * 批量保存视频资源
   */
  async batchSaveVideos(request: BatchVideoRequest): Promise<{
    success: boolean;
    count: number;
    duplicates: number;
  }> {
    try {
      const { userId, videos } = request;

      // 清洗和标准化视频数据
      const cleanedVideos = videos.map((video) =>
        this.cleanVideoData(video, userId),
      );

      // 去重：检查数据库中是否已存在相同 URL
      const existingUrls = await this.getExistingUrls(
        userId,
        cleanedVideos.map((v) => v.url),
      );

      const newVideos = cleanedVideos.filter(
        (v) => !existingUrls.has(v.url),
      );

      if (newVideos.length === 0) {
        return {
          success: true,
          count: 0,
          duplicates: cleanedVideos.length,
        };
      }

      // 批量插入
      const { error } = await this.supabaseService.client
        .from('video_resources')
        .insert(newVideos);

      if (error) {
        this.logger.error(`批量保存视频失败: ${error.message}`);
        throw new Error(error.message);
      }

      this.logger.log(
        `成功保存 ${newVideos.length} 个视频，跳过 ${cleanedVideos.length - newVideos.length} 个重复`,
      );

      return {
        success: true,
        count: newVideos.length,
        duplicates: cleanedVideos.length - newVideos.length,
      };
    } catch (error) {
      this.logger.error(`批量保存视频失败: ${error.message}`);
      throw error;
    }
  }

  /**
   * 获取用户的视频资源列表
   */
  async getUserVideos(
    userId: string,
    options?: {
      limit?: number;
      offset?: number;
      category?: string;
      sourceDomain?: string;
    },
  ): Promise<VideoResourceRecord[]> {
    try {
      let query = this.supabaseService.client
        .from('video_resources')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (options?.category) {
        query = query.eq('category', options.category);
      }

      if (options?.sourceDomain) {
        query = query.eq('source_domain', options.sourceDomain);
      }

      if (options?.limit) {
        query = query.limit(options.limit);
      }

      if (options?.offset) {
        query = query.range(
          options.offset,
          options.offset + (options.limit || 50) - 1,
        );
      }

      const { data, error } = await query;

      if (error) throw error;

      return data as VideoResourceRecord[];
    } catch (error) {
      this.logger.error(`获取用户视频失败: ${error.message}`);
      throw error;
    }
  }

  /**
   * 获取视频统计信息
   */
  async getVideoStats(userId: string): Promise<{
    total: number;
    byCategory: Record<string, number>;
    byDomain: Record<string, number>;
  }> {
    try {
      const { data, error } = await this.supabaseService.client
        .from('video_resources')
        .select('category, source_domain')
        .eq('user_id', userId);

      if (error) throw error;

      const byCategory: Record<string, number> = {};
      const byDomain: Record<string, number> = {};

      for (const record of data) {
        if (record.category) {
          byCategory[record.category] = (byCategory[record.category] || 0) + 1;
        }
        if (record.source_domain) {
          byDomain[record.source_domain] =
            (byDomain[record.source_domain] || 0) + 1;
        }
      }

      return {
        total: data.length,
        byCategory,
        byDomain,
      };
    } catch (error) {
      this.logger.error(`获取视频统计失败: ${error.message}`);
      throw error;
    }
  }

  // ========== 私有方法 ==========

  /**
   * 清洗和标准化视频数据
   */
  private cleanVideoData(
    video: VideoResource,
    userId: string,
  ): VideoResourceRecord {
    // 标准化标题
    const title = this.cleanTitle(video.title);

    // 提取分类
    const category = this.categorizeVideo(video);

    // 提取标签
    const tags = this.extractTags(title);

    return {
      user_id: userId,
      title,
      url: video.url,
      author: video.author?.trim() || null,
      duration: this.normalizeDuration(video.duration),
      cover: video.cover || null,
      source_url: video.sourceUrl,
      source_domain: video.sourceDomain,
      category,
      tags,
      extracted_at: video.extractedAt,
    };
  }

  /**
   * 清洗标题
   */
  private cleanTitle(title: string): string {
    return title
      .trim()
      .replace(/\s+/g, ' ') // 多个空格合并为一个
      .replace(/[\r\n\t]/g, '') // 移除换行和制表符
      .substring(0, 500); // 限制长度
  }

  /**
   * 标准化时长格式
   */
  private normalizeDuration(duration?: string): string | null {
    if (!duration) return null;

    // 移除空格
    const cleaned = duration.trim();

    // 已经是标准格式 (HH:MM:SS 或 MM:SS)
    if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(cleaned)) {
      return cleaned;
    }

    // 尝试提取数字
    const match = cleaned.match(/(\d+)/g);
    if (match) {
      return match.join(':');
    }

    return cleaned;
  }

  /**
   * 视频分类
   */
  private categorizeVideo(video: VideoResource): string {
    const domain = video.sourceDomain.toLowerCase();
    const title = video.title.toLowerCase();

    // 基于域名分类
    if (domain.includes('bilibili')) {
      if (title.includes('教程') || title.includes('学习')) return '教育';
      if (title.includes('游戏') || title.includes('实况')) return '游戏';
      if (title.includes('音乐') || title.includes('MV')) return '音乐';
      if (title.includes('动画') || title.includes('番剧')) return '动画';
      return '综合';
    }

    if (domain.includes('youtube')) {
      if (title.includes('tutorial') || title.includes('how to'))
        return '教育';
      if (title.includes('music') || title.includes('official'))
        return '音乐';
      if (title.includes('game') || title.includes('gameplay'))
        return '游戏';
      return '综合';
    }

    if (domain.includes('douyin') || domain.includes('tiktok')) {
      return '短视频';
    }

    return '其他';
  }

  /**
   * 提取标签（基于中文分词）
   */
  private extractTags(title: string): string[] {
    const words = this.segment.doSegment(title, { simple: true });

    const stopWords = new Set([
      '的',
      '了',
      '和',
      '是',
      '在',
      '有',
      '为',
      '与',
      '等',
      '？',
      '！',
      '，',
      '。',
      '_',
      '-',
      '|',
      '【',
      '】',
      '(',
      ')',
      ' ',
      '\t',
      '\n',
    ]);

    const tags = words
      .filter((word: string) => word.length > 1 && !stopWords.has(word))
      .slice(0, 10); // 最多 10 个标签

    return tags;
  }

  /**
   * 获取已存在的 URL（用于去重）
   */
  private async getExistingUrls(
    userId: string,
    urls: string[],
  ): Promise<Set<string>> {
    try {
      // 计算 URL 的 MD5 哈希
      const crypto = require('crypto');
      const urlHashes = urls.map(url => crypto.createHash('md5').update(url).digest('hex'));

      const { data, error } = await this.supabaseService.client
        .from('video_resources')
        .select('url')
        .eq('user_id', userId)
        .in('url_hash', urlHashes);

      if (error) throw error;

      return new Set(data.map((record) => record.url));
    } catch (error) {
      this.logger.error(`检查重复 URL 失败: ${error.message}`);
      return new Set();
    }
  }
}
