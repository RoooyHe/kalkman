import { Controller, Post, Get, Body, Param, Query } from '@nestjs/common';
import { ResourceService } from '../services/resource.service';
import { RecommendationService } from '../services/recommendation.service';
import { BatchVideoRequest } from '../types/resource.types';

@Controller('resources')
export class ResourceController {
  constructor(
    private readonly resourceService: ResourceService,
    private readonly recommendationService: RecommendationService,
  ) {}

  /**
   * 批量保存视频资源
   * POST /resources/batch
   */
  @Post('batch')
  async batchSaveVideos(@Body() request: BatchVideoRequest) {
    try {
      const result = await this.resourceService.batchSaveVideos(request);
      return {
        success: true,
        ...result,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * 获取用户的视频资源列表
   * GET /resources/user/:userId?limit=50&offset=0&category=教育&sourceDomain=bilibili.com
   */
  @Get('user/:userId')
  async getUserVideos(
    @Param('userId') userId: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('category') category?: string,
    @Query('sourceDomain') sourceDomain?: string,
  ) {
    try {
      const videos = await this.resourceService.getUserVideos(userId, {
        limit: limit ? parseInt(limit) : 50,
        offset: offset ? parseInt(offset) : 0,
        category,
        sourceDomain,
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
   * 获取用户的视频资源列表（带推荐排序）
   * GET /resources/user/:userId/ranked?limit=50&offset=0&category=教育
   */
  @Get('user/:userId/ranked')
  async getUserVideosRanked(
    @Param('userId') userId: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('category') category?: string,
    @Query('sourceDomain') sourceDomain?: string,
  ) {
    try {
      // 获取视频列表
      const videos = await this.resourceService.getUserVideos(userId, {
        limit: limit ? parseInt(limit) : 50,
        offset: offset ? parseInt(offset) : 0,
        category,
        sourceDomain,
      });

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
   * 获取用户的视频统计信息
   * GET /resources/user/:userId/stats
   */
  @Get('user/:userId/stats')
  async getUserVideoStats(@Param('userId') userId: string) {
    try {
      const stats = await this.resourceService.getVideoStats(userId);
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
