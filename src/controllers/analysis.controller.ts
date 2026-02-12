import { Controller, Get, Param } from '@nestjs/common';
import { InterestAnalysisService } from '../services/interest-analysis.service';

@Controller('analysis')
export class AnalysisController {
  constructor(private readonly analysisService: InterestAnalysisService) {}

  @Get('user/:userId')
  async analyzeUser(@Param('userId') userId: string) {
    const profile = await this.analysisService.analyzeUserInterests(userId);
    
    // 按权重排序
    const sorted = Object.entries(profile)
      .sort(([, a], [, b]) => b - a)
      .reduce((acc, [key, value]) => {
        acc[key] = value;
        return acc;
      }, {});

    return {
      userId,
      profile: sorted,
    };
  }

  @Get('all')
  async analyzeAll() {
    const allProfiles = await this.analysisService.analyzeAllUsers();
    
    // 为每个用户排序
    const sorted = {};
    for (const [userId, profile] of Object.entries(allProfiles)) {
      sorted[userId] = Object.entries(profile)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5)
        .reduce((acc, [key, value]) => {
          acc[key] = value;
          return acc;
        }, {});
    }

    return sorted;
  }
}
