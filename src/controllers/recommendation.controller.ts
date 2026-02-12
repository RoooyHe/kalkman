import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { RecommendationService } from '../services/recommendation.service';

@Controller('recommendations')
export class RecommendationController {
  constructor(
    private readonly recommendationService: RecommendationService,
  ) {}

  /**
   * 获取用户推荐视频
   * GET /recommendations/user/:userId?limit=20&minScore=0.3
   */
  @Get('user/:userId')
  async getRecommendations(
    @Param('userId') userId: string,
    @Query('limit') limit?: string,
    @Query('minScore') minScore?: string,
  ) {
    try {
      const videos = await this.recommendationService.recommendVideos(userId, {
        limit: limit ? parseInt(limit) : 20,
        minScore: minScore ? parseFloat(minScore) : 0.3,
      });

      return {
        success: true,
        data: videos,
        count: videos.length,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * 精排视频列表
   * POST /recommendations/rank
   * Body: { userId: string, videoIds: string[] }
   */
  @Post('rank')
  async rankVideos(
    @Body() body: { userId: string; videoIds: string[] },
  ) {
    try {
      const { userId, videoIds } = body;

      // 获取视频详情
      const { data: videos, error } =
        await this.recommendationService['supabaseService'].client
          .from('video_resources')
          .select('*')
          .in('id', videoIds);

      if (error) throw error;

      // 精排
      const rankedVideos = await this.recommendationService.rankVideos(
        userId,
        videos,
      );

      return {
        success: true,
        data: rankedVideos,
        count: rankedVideos.length,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * 获取相似视频
   * GET /recommendations/similar/:videoId?userId=xxx&limit=10
   */
  @Get('similar/:videoId')
  async getSimilarVideos(
    @Param('videoId') videoId: string,
    @Query('userId') userId: string,
    @Query('limit') limit?: string,
  ) {
    try {
      if (!userId) {
        return {
          success: false,
          error: 'Missing userId parameter',
        };
      }

      const videos = await this.recommendationService.getSimilarVideos(
        userId,
        videoId,
        limit ? parseInt(limit) : 10,
      );

      return {
        success: true,
        data: videos,
        count: videos.length,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * 批量精排（用于列表页）
   * POST /recommendations/batch-rank
   * Body: { userId: string, videos: VideoResourceRecord[] }
   */
  @Post('batch-rank')
  async batchRank(@Body() body: { userId: string; videos: any[] }) {
    try {
      const { userId, videos } = body;

      const rankedVideos = await this.recommendationService.rankVideos(
        userId,
        videos,
      );

      return {
        success: true,
        data: rankedVideos,
        count: rankedVideos.length,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }
}
