import { Controller, Post, Body, Get, Headers, UnauthorizedException } from '@nestjs/common';
import { AuthService, RegisterDto, LoginDto } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * 用户注册
   * POST /auth/register
   */
  @Post('register')
  async register(@Body() dto: RegisterDto) {
    try {
      const result = await this.authService.register(dto);
      return {
        success: true,
        data: {
          user: result.user,
          token: result.token,
        },
        message: '注册成功',
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * 用户登录
   * POST /auth/login
   */
  @Post('login')
  async login(@Body() dto: LoginDto) {
    try {
      const result = await this.authService.login(dto);
      return {
        success: true,
        data: {
          user: result.user,
          token: result.token,
        },
        message: '登录成功',
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * 获取当前用户信息
   * GET /auth/me
   * Header: Authorization: Bearer <token>
   */
  @Get('me')
  async getCurrentUser(@Headers('authorization') authorization: string) {
    try {
      if (!authorization || !authorization.startsWith('Bearer ')) {
        throw new UnauthorizedException('缺少认证 token');
      }

      const token = authorization.substring(7);
      const user = await this.authService.validateToken(token);

      return {
        success: true,
        data: user,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * 验证 token
   * POST /auth/verify
   */
  @Post('verify')
  async verifyToken(@Body('token') token: string) {
    try {
      const user = await this.authService.validateToken(token);
      return {
        success: true,
        data: user,
        message: 'Token 有效',
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }
}
