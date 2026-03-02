import { Injectable, Inject } from '@nestjs/common';
import { DATABASE_CLIENT } from '../database/database.module';
import { DatabaseClient } from '../database/database.interface';
import { v4 as uuidv4 } from 'uuid';

export interface RatingRecord {
  id?: string;
  user_id: string;
  url: string;
  title: string;
  score: number;
  rated_at: string;
  created_at?: string;
}

interface SubmitRatingDto {
  userId: string;
  url: string;
  title: string;
  score: number;
  ratedAt: string;
}

interface BatchSubmitRatingsDto {
  userId: string;
  ratings: Array<{
    url: string;
    title: string;
    score: number;
    ratedAt: string;
  }>;
}

@Injectable()
export class RatingService {
  constructor(
    @Inject(DATABASE_CLIENT) private db: DatabaseClient,
  ) {}

  /**
   * 提交单条评分
   */
  async submitRating(dto: SubmitRatingDto): Promise<RatingRecord> {
    // 验证评分范围
    if (dto.score < 1 || dto.score > 10) {
      throw new Error('评分必须在 1-10 之间');
    }

    const record: RatingRecord = {
      id: uuidv4(),
      user_id: dto.userId,
      url: dto.url,
      title: dto.title,
      score: dto.score,
      rated_at: dto.ratedAt,
      created_at: new Date().toISOString(),
    };

    const result = await this.db.insert('rating_records', record);

    if (result.error) {
      throw new Error(`保存评分失败: ${result.error.message}`);
    }

    return Array.isArray(result.data) ? result.data[0] : result.data;
  }

  /**
   * 批量提交评分
   */
  async submitBatchRatings(dto: BatchSubmitRatingsDto): Promise<{ count: number }> {
    // 验证所有评分
    for (const rating of dto.ratings) {
      if (rating.score < 1 || rating.score > 10) {
        throw new Error(`评分必须在 1-10 之间: ${rating.title}`);
      }
    }

    const records: RatingRecord[] = dto.ratings.map((rating) => ({
      id: uuidv4(),
      user_id: dto.userId,
      url: rating.url,
      title: rating.title,
      score: rating.score,
      rated_at: rating.ratedAt,
      created_at: new Date().toISOString(),
    }));

    // 使用事务批量插入
    try {
      await this.db.transaction(async (tx) => {
        for (const record of records) {
          const result = await tx.insert('rating_records', record);
          if (result.error) {
            throw result.error;
          }
        }
      });

      return { count: records.length };
    } catch (error) {
      throw new Error(`批量保存评分失败: ${error.message}`);
    }
  }

  /**
   * 获取用户的评分记录
   */
  async getUserRatings(
    userId: string,
    limit: number = 50,
    offset: number = 0,
  ): Promise<RatingRecord[]> {
    const result = await this.db.select<RatingRecord>('rating_records', {
      where: { user_id: userId },
      orderBy: { column: 'rated_at', ascending: false },
      limit,
      offset,
    });

    if (result.error) {
      throw new Error(`获取评分记录失败: ${result.error.message}`);
    }

    return result.data || [];
  }

  /**
   * 获取用户的评分统计
   */
  async getUserRatingStats(userId: string): Promise<{
    totalRatings: number;
    averageScore: number;
    scoreDistribution: Record<number, number>;
    recentRatings: RatingRecord[];
  }> {
    const result = await this.db.select<RatingRecord>('rating_records', {
      where: { user_id: userId },
    });

    if (result.error) {
      throw new Error(`获取评分统计失败: ${result.error.message}`);
    }

    const ratings = result.data || [];

    // 计算统计数据
    const totalRatings = ratings.length;
    const averageScore =
      totalRatings > 0
        ? ratings.reduce((sum, r) => sum + r.score, 0) / totalRatings
        : 0;

    // 评分分布
    const scoreDistribution: Record<number, number> = {};
    for (let i = 1; i <= 10; i++) {
      scoreDistribution[i] = 0;
    }
    ratings.forEach((r) => {
      scoreDistribution[r.score] = (scoreDistribution[r.score] || 0) + 1;
    });

    // 最近10条评分
    const recentRatings = ratings
      .sort((a, b) => new Date(b.rated_at).getTime() - new Date(a.rated_at).getTime())
      .slice(0, 10);

    return {
      totalRatings,
      averageScore: Math.round(averageScore * 10) / 10,
      scoreDistribution,
      recentRatings,
    };
  }
}
