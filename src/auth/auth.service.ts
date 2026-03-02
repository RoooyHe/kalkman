import { Injectable, Inject, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DATABASE_CLIENT } from '../database/database.module';
import { DatabaseClient } from '../database/database.interface';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';

export interface User {
  id: string;
  email: string;
  username?: string;
  password_hash?: string;
  created_at?: string;
  updated_at?: string;
  last_login_at?: string;
}

export interface RegisterDto {
  email: string;
  password: string;
  username?: string;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface JwtPayload {
  sub: string;
  email: string;
  username?: string;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(DATABASE_CLIENT) private db: DatabaseClient,
    private jwtService: JwtService,
  ) {}

  /**
   * 用户注册
   */
  async register(dto: RegisterDto): Promise<{ user: User; token: string }> {
    // 检查邮箱是否已存在
    const existingUser = await this.db.selectOne<User>('users', {
      email: dto.email,
    });

    if (existingUser.data) {
      throw new UnauthorizedException('邮箱已被注册');
    }

    // 密码加密
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(dto.password, saltRounds);

    // 创建用户
    const user: User = {
      id: uuidv4(),
      email: dto.email,
      username: dto.username,
      password_hash: passwordHash,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const result = await this.db.insert<User>('users', user);

    if (result.error) {
      throw new Error(`注册失败: ${result.error.message}`);
    }

    const createdUser = Array.isArray(result.data) ? result.data[0] : result.data;

    // 生成 JWT token
    const token = this.generateToken(createdUser);

    // 移除密码字段
    delete createdUser.password_hash;

    return { user: createdUser, token };
  }

  /**
   * 用户登录
   */
  async login(dto: LoginDto): Promise<{ user: User; token: string }> {
    // 查找用户
    const result = await this.db.selectOne<User>('users', {
      email: dto.email,
    });

    if (!result.data) {
      throw new UnauthorizedException('邮箱或密码错误');
    }

    const user = result.data;

    // 验证密码
    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.password_hash,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('邮箱或密码错误');
    }

    // 更新最后登录时间
    await this.db.update(
      'users',
      { last_login_at: new Date().toISOString() },
      { id: user.id },
    );

    // 生成 JWT token
    const token = this.generateToken(user);

    // 移除密码字段
    delete user.password_hash;

    return { user, token };
  }

  /**
   * 验证 JWT token
   */
  async validateToken(token: string): Promise<User> {
    try {
      const payload = this.jwtService.verify<JwtPayload>(token);

      const result = await this.db.selectOne<User>('users', {
        id: payload.sub,
      });

      if (!result.data) {
        throw new UnauthorizedException('用户不存在');
      }

      const user = result.data;
      delete user.password_hash;

      return user;
    } catch (error) {
      throw new UnauthorizedException('无效的 token');
    }
  }

  /**
   * 根据用户 ID 获取用户信息
   */
  async getUserById(userId: string): Promise<User> {
    const result = await this.db.selectOne<User>('users', { id: userId });

    if (!result.data) {
      throw new UnauthorizedException('用户不存在');
    }

    const user = result.data;
    delete user.password_hash;

    return user;
  }

  /**
   * 生成 JWT token
   */
  private generateToken(user: User): string {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      username: user.username,
    };

    return this.jwtService.sign(payload);
  }

  /**
   * 验证用户凭证（用于 Passport Local Strategy）
   */
  async validateUser(email: string, password: string): Promise<User | null> {
    const result = await this.db.selectOne<User>('users', { email });

    if (!result.data) {
      return null;
    }

    const user = result.data;
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      return null;
    }

    delete user.password_hash;
    return user;
  }
}
