import { Controller, Get, Param, Query } from '@nestjs/common';
import { UserProfileService } from '../services/user-profile.service';

@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: UserProfileService) {}

  /**
   * 获取单个用户的完整画像
   * GET /profile/:userId?refresh=true
   */
  @Get(':userId')
  async getUserProfile(
    @Param('userId') userId: string,
    @Query('refresh') refresh?: string,
  ) {
    const useCache = refresh !== 'true';
    const profile = await this.profileService.getUserProfile(userId, useCache);
    return {
      success: true,
      data: profile,
      cached: useCache,
    };
  }

  /**
   * 获取所有用户的画像
   * GET /profile?refresh=true
   */
  @Get()
  async getAllProfiles(@Query('refresh') refresh?: string) {
    const useCache = refresh !== 'true';
    const profiles = await this.profileService.getAllUserProfiles(useCache);
    return {
      success: true,
      data: profiles,
      count: Object.keys(profiles).length,
      cached: useCache,
    };
  }

  /**
   * 强制刷新用户画像
   * POST /profile/:userId/refresh
   */
  @Get(':userId/refresh')
  async refreshProfile(@Param('userId') userId: string) {
    const profile = await this.profileService.refreshUserProfile(userId);
    return {
      success: true,
      data: profile,
      message: 'Profile refreshed successfully',
    };
  }

  /**
   * 获取用户的兴趣标签
   * GET /profile/:userId/interests?limit=10
   */
  @Get(':userId/interests')
  async getUserInterests(
    @Param('userId') userId: string,
    @Query('limit') limit?: string,
  ) {
    const limitNum = limit ? parseInt(limit) : 10;
    const interests = await this.profileService.getUserInterestTags(
      userId,
      limitNum,
    );
    return {
      success: true,
      data: interests,
    };
  }

  /**
   * 比较两个用户的相似度
   * GET /profile/compare?user1=xxx&user2=yyy
   */
  @Get('compare/similarity')
  async compareUsers(
    @Query('user1') user1: string,
    @Query('user2') user2: string,
  ) {
    if (!user1 || !user2) {
      return {
        success: false,
        error: 'Missing user1 or user2 parameter',
      };
    }

    const similarity = await this.profileService.compareUsers(user1, user2);
    return {
      success: true,
      data: {
        user1,
        user2,
        similarity,
      },
    };
  }
}
