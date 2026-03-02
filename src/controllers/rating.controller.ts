import { Controller, Post, Body, Get, Param, Query } from '@nestjs/common';
import { RatingService, RatingRecord } from '../services/rating.service';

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

@Controller('ratings')
export class RatingController {
  constructor(private readonly ratingService: RatingService) {}

  /**
   * 提交单条评分
   * POST /ratings
   */
  @Post()
  async submitRating(@Body() dto: SubmitRatingDto) {
    try {
      const result = await this.ratingService.submitRating(dto);
      return {
        success: true,
        data: result,
        message: '评分提交成功',
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * 批量提交评分
   * POST /ratings/batch
   */
  @Post('batch')
  async submitBatchRatings(@Body() dto: BatchSubmitRatingsDto) {
    try {
      const result = await this.ratingService.submitBatchRatings(dto);
      return {
        success: true,
        count: result.count,
        message: `成功提交 ${result.count} 条评分`,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * 获取用户的评分记录
   * GET /ratings/:userId?limit=50&offset=0
   */
  @Get(':userId')
  async getUserRatings(
    @Param('userId') userId: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    try {
      const limitNum = limit ? parseInt(limit) : 50;
      const offsetNum = offset ? parseInt(offset) : 0;

      const ratings = await this.ratingService.getUserRatings(
        userId,
        limitNum,
        offsetNum,
      );

      return {
        success: true,
        data: ratings,
        count: ratings.length,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * 获取用户的评分统计
   * GET /ratings/:userId/stats
   */
  @Get(':userId/stats')
  async getUserRatingStats(@Param('userId') userId: string) {
    try {
      const stats = await this.ratingService.getUserRatingStats(userId);
      return {
        success: true,
        data: stats,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }
}
