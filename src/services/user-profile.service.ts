import { Injectable } from '@nestjs/common';
import { SupabaseService } from './supabase.service';
import { ProfileCacheService } from './profile-cache.service';
import {
  RatingRecord,
  UserProfile,
  CategoryScore,
  DomainScore,
  TimePattern,
  InterestTag,
  SentimentAnalysis,
} from '../types/rating.types';
const Segment = require('segment');

@Injectable()
export class UserProfileService {
  private segment: any;

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly cacheService: ProfileCacheService,
  ) {
    this.segment = new Segment();
    this.segment.useDefault();
  }

  /**
   * 获取用户的完整画像（带缓存）
   */
  async getUserProfile(userId: string, useCache: boolean = true): Promise<UserProfile> {
    // 尝试从缓存获取
    if (useCache) {
      const cached = await this.cacheService.getCachedProfile(userId);
      if (cached) {
        return cached;
      }
    }

    // 缓存未命中，重新计算
    const ratings = await this.fetchUserRatings(userId);

    if (ratings.length === 0) {
      return this.getEmptyProfile(userId);
    }

    const profile: UserProfile = {
      userId,
      totalRatings: ratings.length,
      averageScore: this.calculateAverageScore(ratings),
      categories: this.analyzeCategories(ratings),
      domains: this.analyzeDomains(ratings),
      timePatterns: this.analyzeTimePatterns(ratings),
      interests: this.extractInterests(ratings),
      sentiment: this.analyzeSentiment(ratings),
    };

    // 保存到缓存
    await this.cacheService.saveProfile(profile);

    return profile;
  }

  /**
   * 获取所有用户的画像摘要（带缓存）
   */
  async getAllUserProfiles(useCache: boolean = true): Promise<Record<string, UserProfile>> {
    const { data, error } = await this.supabaseService.client
      .from('rating_records')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const userRatingsMap: Record<string, RatingRecord[]> = {};
    
    for (const record of data as RatingRecord[]) {
      if (!userRatingsMap[record.user_id]) {
        userRatingsMap[record.user_id] = [];
      }
      userRatingsMap[record.user_id].push(record);
    }

    const profiles: Record<string, UserProfile> = {};
    
    for (const [userId, ratings] of Object.entries(userRatingsMap)) {
      // 尝试从缓存获取
      if (useCache) {
        const cached = await this.cacheService.getCachedProfile(userId);
        if (cached) {
          profiles[userId] = cached;
          continue;
        }
      }

      // 计算新的画像
      profiles[userId] = {
        userId,
        totalRatings: ratings.length,
        averageScore: this.calculateAverageScore(ratings),
        categories: this.analyzeCategories(ratings),
        domains: this.analyzeDomains(ratings),
        timePatterns: this.analyzeTimePatterns(ratings),
        interests: this.extractInterests(ratings),
        sentiment: this.analyzeSentiment(ratings),
      };
    }

    // 批量保存到缓存
    await this.cacheService.saveProfiles(profiles);

    return profiles;
  }

  /**
   * 强制刷新用户画像（跳过缓存）
   */
  async refreshUserProfile(userId: string): Promise<UserProfile> {
    await this.cacheService.clearCache(userId);
    return this.getUserProfile(userId, false);
  }

  /**
   * 获取用户的兴趣标签（简化版，用于快速查询）
   */
  async getUserInterestTags(userId: string, limit: number = 10): Promise<InterestTag[]> {
    const ratings = await this.fetchUserRatings(userId);
    const interests = this.extractInterests(ratings);
    return interests.slice(0, limit);
  }

  /**
   * 比较两个用户的相似度
   */
  async compareUsers(userId1: string, userId2: string): Promise<number> {
    const [profile1, profile2] = await Promise.all([
      this.getUserProfile(userId1),
      this.getUserProfile(userId2),
    ]);

    return this.calculateSimilarity(profile1, profile2);
  }

  // ========== 私有方法 ==========

  private async fetchUserRatings(userId: string): Promise<RatingRecord[]> {
    const { data, error } = await this.supabaseService.client
      .from('rating_records')
      .select('*')
      .eq('user_id', userId)
      .order('rated_at', { ascending: false });

    if (error) throw error;
    return data as RatingRecord[];
  }

  private calculateAverageScore(ratings: RatingRecord[]): number {
    if (ratings.length === 0) return 0;
    const sum = ratings.reduce((acc, r) => acc + r.score, 0);
    return Math.round((sum / ratings.length) * 10) / 10;
  }

  private analyzeCategories(ratings: RatingRecord[]): CategoryScore[] {
    const categoryMap: Record<string, { scores: number[]; count: number }> = {};

    for (const rating of ratings) {
      const category = this.categorizeUrl(rating.url);
      
      if (!categoryMap[category]) {
        categoryMap[category] = { scores: [], count: 0 };
      }
      
      categoryMap[category].scores.push(rating.score);
      categoryMap[category].count++;
    }

    const categories: CategoryScore[] = Object.entries(categoryMap).map(
      ([category, data]) => ({
        category,
        count: data.count,
        averageScore: Math.round((data.scores.reduce((a, b) => a + b, 0) / data.count) * 10) / 10,
        weight: data.count / ratings.length,
      }),
    );

    return categories.sort((a, b) => b.weight - a.weight);
  }

  private analyzeDomains(ratings: RatingRecord[]): DomainScore[] {
    const domainMap: Record<string, { scores: number[]; lastVisited: string }> = {};

    for (const rating of ratings) {
      const domain = this.extractDomain(rating.url);
      
      if (!domainMap[domain]) {
        domainMap[domain] = { scores: [], lastVisited: rating.rated_at };
      }
      
      domainMap[domain].scores.push(rating.score);
      
      if (new Date(rating.rated_at) > new Date(domainMap[domain].lastVisited)) {
        domainMap[domain].lastVisited = rating.rated_at;
      }
    }

    const domains: DomainScore[] = Object.entries(domainMap).map(
      ([domain, data]) => ({
        domain,
        count: data.scores.length,
        averageScore: Math.round((data.scores.reduce((a, b) => a + b, 0) / data.scores.length) * 10) / 10,
        lastVisited: data.lastVisited,
      }),
    );

    return domains.sort((a, b) => b.count - a.count).slice(0, 20);
  }

  private analyzeTimePatterns(ratings: RatingRecord[]): TimePattern {
    const hourlyDist: Record<number, number> = {};
    const weekdayDist: Record<number, number> = {};

    for (let i = 0; i < 24; i++) hourlyDist[i] = 0;
    for (let i = 0; i < 7; i++) weekdayDist[i] = 0;

    for (const rating of ratings) {
      const date = new Date(rating.rated_at);
      const hour = date.getHours();
      const weekday = date.getDay();

      hourlyDist[hour]++;
      weekdayDist[weekday]++;
    }

    // 找出访问高峰时段（前3个小时）
    const peakHours = Object.entries(hourlyDist)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([hour]) => parseInt(hour));

    return {
      hourlyDistribution: hourlyDist,
      weekdayDistribution: weekdayDist,
      peakHours: peakHours.sort((a, b) => a - b),
    };
  }

  private extractInterests(ratings: RatingRecord[]): InterestTag[] {
    const tagMap: Record<string, { weight: number; frequency: number }> = {};

    for (const rating of ratings) {
      // 从标题中提取关键词
      const keywords = this.extractKeywords(rating.title);
      
      for (const keyword of keywords) {
        if (!tagMap[keyword]) {
          tagMap[keyword] = { weight: 0, frequency: 0 };
        }
        
        // 权重 = 评分 * 出现次数
        tagMap[keyword].weight += rating.score;
        tagMap[keyword].frequency++;
      }
    }

    const interests: InterestTag[] = Object.entries(tagMap).map(
      ([tag, data]) => ({
        tag,
        weight: Math.round(data.weight * 10) / 10,
        frequency: data.frequency,
      }),
    );

    return interests.sort((a, b) => b.weight - a.weight).slice(0, 20);
  }

  private analyzeSentiment(ratings: RatingRecord[]): SentimentAnalysis {
    let positive = 0;
    let neutral = 0;
    let negative = 0;

    for (const rating of ratings) {
      if (rating.score >= 7) positive++;
      else if (rating.score >= 4) neutral++;
      else negative++;
    }

    const total = ratings.length;
    const positiveRatio = positive / total;
    const neutralRatio = neutral / total;
    const negativeRatio = negative / total;

    let overallSentiment: 'positive' | 'neutral' | 'negative';
    if (positiveRatio > 0.5) overallSentiment = 'positive';
    else if (negativeRatio > 0.3) overallSentiment = 'negative';
    else overallSentiment = 'neutral';

    return {
      positive: Math.round(positiveRatio * 100) / 100,
      neutral: Math.round(neutralRatio * 100) / 100,
      negative: Math.round(negativeRatio * 100) / 100,
      overallSentiment,
    };
  }

  private categorizeUrl(url: string): string {
    const domain = this.extractDomain(url).toLowerCase();

    // 社交媒体
    if (/twitter|weibo|facebook|instagram|linkedin/.test(domain)) {
      return '社交媒体';
    }
    // 视频平台
    if (/youtube|bilibili|youku|iqiyi|tencent/.test(domain)) {
      return '视频娱乐';
    }
    // 新闻资讯
    if (/news|sina|163|sohu|qq\.com/.test(domain)) {
      return '新闻资讯';
    }
    // 电商
    if (/taobao|jd|amazon|tmall|pinduoduo/.test(domain)) {
      return '电商购物';
    }
    // 技术开发
    if (/github|stackoverflow|csdn|juejin|segmentfault/.test(domain)) {
      return '技术开发';
    }
    // 搜索引擎
    if (/google|baidu|bing/.test(domain)) {
      return '搜索引擎';
    }
    // 文档工具
    if (/docs|notion|confluence|wiki/.test(domain)) {
      return '文档工具';
    }

    return '其他';
  }

  private extractDomain(url: string): string {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.replace('www.', '');
    } catch {
      return 'unknown';
    }
  }

  private extractKeywords(text: string, topN: number = 5): string[] {
    const words = this.segment.doSegment(text, { simple: true });
    
    const wordFreq: Record<string, number> = {};
    const stopWords = new Set([
      '的', '了', '和', '是', '在', '有', '为', '与', '等', '？', '！', '，', '。', 
      '_', '-', '|', '【', '】', '(', ')', ' ', '\t', '\n'
    ]);
    
    for (const word of words) {
      if (word.length > 1 && !stopWords.has(word)) {
        wordFreq[word] = (wordFreq[word] || 0) + 1;
      }
    }

    return Object.entries(wordFreq)
      .sort(([, a], [, b]) => b - a)
      .slice(0, topN)
      .map(([word]) => word);
  }

  private calculateSimilarity(profile1: UserProfile, profile2: UserProfile): number {
    // 基于兴趣标签计算余弦相似度
    const tags1 = new Map(profile1.interests.map(i => [i.tag, i.weight]));
    const tags2 = new Map(profile2.interests.map(i => [i.tag, i.weight]));

    const allTags = new Set([...tags1.keys(), ...tags2.keys()]);
    
    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;

    for (const tag of allTags) {
      const weight1 = tags1.get(tag) || 0;
      const weight2 = tags2.get(tag) || 0;
      
      dotProduct += weight1 * weight2;
      norm1 += weight1 * weight1;
      norm2 += weight2 * weight2;
    }

    if (norm1 === 0 || norm2 === 0) return 0;
    
    return Math.round((dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2))) * 100) / 100;
  }

  private getEmptyProfile(userId: string): UserProfile {
    return {
      userId,
      totalRatings: 0,
      averageScore: 0,
      categories: [],
      domains: [],
      timePatterns: {
        hourlyDistribution: {},
        weekdayDistribution: {},
        peakHours: [],
      },
      interests: [],
      sentiment: {
        positive: 0,
        neutral: 0,
        negative: 0,
        overallSentiment: 'neutral',
      },
    };
  }
}
