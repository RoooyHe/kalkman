import { Injectable } from '@nestjs/common';
import { SupabaseService } from './supabase.service';
const Segment = require('segment');

interface UserContent {
  id: number;
  user_id: string;
  title: string;
  rating: number;
}

@Injectable()
export class InterestAnalysisService {
  private segment: any;

  constructor(private readonly supabaseService: SupabaseService) {
    this.segment = new Segment();
    this.segment.useDefault();
  }

  private extractKeywords(text: string, topN: number = 5): string[] {
    // 分词
    const words = this.segment.doSegment(text, { simple: true });
    
    // 过滤停用词和单字，统计词频
    const wordFreq: Record<string, number> = {};
    const stopWords = new Set(['的', '了', '和', '是', '在', '有', '为', '与', '等', '？', '！', '，', '。', '_']);
    
    for (const word of words) {
      if (word.length > 1 && !stopWords.has(word)) {
        wordFreq[word] = (wordFreq[word] || 0) + 1;
      }
    }

    // 按频率排序，返回 topN
    return Object.entries(wordFreq)
      .sort(([, a], [, b]) => b - a)
      .slice(0, topN)
      .map(([word]) => word);
  }

  async analyzeUserInterests(userId: string): Promise<Record<string, number>> {
    const { data, error } = await this.supabaseService.client
      .from('user_content')
      .select('*')
      .eq('user_id', userId);

    if (error) throw error;

    const userProfile: Record<string, number> = {};

    for (const content of data as UserContent[]) {
      const title = content.title;
      const rating = content.rating || 0;

      // 提取平台信息
      const platformMatch = title.match(/_(.+?)$/);
      if (platformMatch) {
        const platform = `平台_${platformMatch[1]}`;
        userProfile[platform] = (userProfile[platform] || 0) + rating;
      }

      // 提取关键词
      const keywords = this.extractKeywords(title, 5);
      for (const kw of keywords) {
        const key = `兴趣_${kw}`;
        userProfile[key] = (userProfile[key] || 0) + rating * 0.5;
      }
    }

    return userProfile;
  }

  async analyzeAllUsers(): Promise<Record<string, Record<string, number>>> {
    const { data, error } = await this.supabaseService.client
      .from('user_content')
      .select('*');

    if (error) throw error;

    const allProfiles: Record<string, Record<string, number>> = {};

    for (const content of data as UserContent[]) {
      const userId = content.user_id;
      if (!allProfiles[userId]) {
        allProfiles[userId] = {};
      }

      const title = content.title;
      const rating = content.rating || 0;
      const profile = allProfiles[userId];

      // 提取平台
      const platformMatch = title.match(/_(.+?)$/);
      if (platformMatch) {
        const platform = `平台_${platformMatch[1]}`;
        profile[platform] = (profile[platform] || 0) + rating;
      }

      // 提取关键词
      const keywords = this.extractKeywords(title, 5);
      for (const kw of keywords) {
        const key = `兴趣_${kw}`;
        profile[key] = (profile[key] || 0) + rating * 0.5;
      }
    }

    return allProfiles;
  }
}
