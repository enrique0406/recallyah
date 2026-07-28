import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Response } from 'express';
import { AuthService } from '../../application/auth.service';
import type { PublicUser } from '../../application/auth.service';
import { GoogleDto, LoginDto, RegisterDto } from './dto/auth.dto';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';

const COOKIE_NAME = 'session';
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 días

// Clientes sin manejo de cookies (apps nativas/React Native) deben usar este
// `token` como header `Authorization: Bearer <token>` — el guard ya lo acepta
// como fallback (ver JwtAuthGuard.extractToken). El frontend web puede
// ignorarlo y seguir dependiendo solo de la cookie httpOnly.
type AuthResponse = PublicUser & { token: string };

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const { user, token } = await this.auth.register(dto.email, dto.password, dto.name);
    this.setSessionCookie(res, token);
    return { ...user, token };
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const { user, token } = await this.auth.login(dto.email, dto.password);
    this.setSessionCookie(res, token);
    return { ...user, token };
  }

  @Post('google')
  @HttpCode(200)
  async google(
    @Body() dto: GoogleDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const { user, token } = await this.auth.loginWithGoogle(dto.idToken);
    this.setSessionCookie(res, token);
    return { ...user, token };
  }

  @Post('logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) res: Response): { ok: true } {
    res.clearCookie(COOKIE_NAME, this.cookieOptions());
    return { ok: true };
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@CurrentUser() user: AuthUser): Promise<PublicUser | null> {
    return this.auth.me(user.userId);
  }

  private setSessionCookie(res: Response, token: string): void {
    res.cookie(COOKIE_NAME, token, {
      ...this.cookieOptions(),
      maxAge: COOKIE_MAX_AGE,
    });
  }

  private cookieOptions(): CookieOptions {
    const isProd = this.config.get<string>('NODE_ENV') === 'production';
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd,
      path: '/',
    };
  }
}
