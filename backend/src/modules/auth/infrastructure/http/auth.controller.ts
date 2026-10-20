import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import { AuthService } from '../../application/auth.service';
import type { PublicUser } from '../../application/auth.service';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  GoogleDto,
  AppleDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  UpdateProfileDto,
  VerifyEmailDto,
} from './dto/auth.dto';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import { TurnstileGuard } from '../../../../shared/security/turnstile.guard';

const COOKIE_NAME = 'session';
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 días

// Rate limit estricto en auth: máx 10 intentos / 60s por IP (anti fuerza bruta).
@Throttle({ default: { ttl: 60000, limit: 10 } })
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  // Turnstile: frena registros masivos por bots (y la quema de correos que
  // dispara el alta). Inerte si TURNSTILE_ENABLED != true.
  @UseGuards(TurnstileGuard)
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-auth-mode') authMode?: string,
  ): Promise<PublicUser & { token?: string }> {
    const { user, token } = await this.auth.register(dto.email, dto.password, dto.name);
    this.setSessionCookie(res, token);
    return this.maybeWithToken(user, token, authMode);
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-auth-mode') authMode?: string,
    @Headers('user-agent') userAgent?: string,
    @Req() req?: Request,
  ): Promise<PublicUser & { token?: string }> {
    const { user, token } = await this.auth.login(dto.email, dto.password, {
      ip: req?.ip ?? 'desconocida',
      userAgent: userAgent ?? 'desconocido',
    });
    this.setSessionCookie(res, token);
    return this.maybeWithToken(user, token, authMode);
  }

  @Post('google')
  @HttpCode(200)
  async google(
    @Body() dto: GoogleDto,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-auth-mode') authMode?: string,
  ): Promise<PublicUser & { token?: string }> {
    const { user, token } = await this.auth.loginWithGoogle(dto.idToken);
    this.setSessionCookie(res, token);
    return this.maybeWithToken(user, token, authMode);
  }

  @Post('apple')
  @HttpCode(200)
  async apple(
    @Body() dto: AppleDto,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-auth-mode') authMode?: string,
  ): Promise<PublicUser & { token?: string }> {
    const { user, token } = await this.auth.loginWithApple(dto.identityToken, dto.name);
    this.setSessionCookie(res, token);
    return this.maybeWithToken(user, token, authMode);
  }

  // Olvidé mi contraseña: dispara el correo con el enlace de reset. Responde
  // siempre 200 (no revela si el correo existe).
  @UseGuards(TurnstileGuard)
  @Post('forgot-password')
  @HttpCode(200)
  async forgotPassword(@Body() dto: ForgotPasswordDto): Promise<{ ok: true }> {
    await this.auth.requestPasswordReset(dto.email);
    return { ok: true };
  }

  // Aplica la nueva contraseña usando el token del correo.
  @Post('reset-password')
  @HttpCode(200)
  async resetPassword(@Body() dto: ResetPasswordDto): Promise<{ ok: true }> {
    await this.auth.resetPassword(dto.token, dto.password);
    return { ok: true };
  }

  // Marca el correo como verificado usando el token del correo.
  @Post('verify-email')
  @HttpCode(200)
  async verifyEmail(@Body() dto: VerifyEmailDto): Promise<{ ok: true }> {
    await this.auth.verifyEmail(dto.token);
    return { ok: true };
  }

  @Post('logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) res: Response): { ok: true } {
    res.clearCookie(COOKIE_NAME, this.cookieOptions());
    return { ok: true };
  }

  // /auth/me se consulta en CADA carga de la app (y dos veces bajo StrictMode +
  // en cada recarga de HMR en dev). El límite estricto de 10/60s del controlador
  // lo agotaría enseguida y devolvería 429, que el front lee como "sin sesión" y
  // te bota al landing. Es una lectura barata y autenticada: le damos un cupo
  // amplio propio (anula el del controlador solo para esta ruta).
  @Throttle({ default: { ttl: 60000, limit: 120 } })
  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@CurrentUser() user: AuthUser): Promise<PublicUser | null> {
    return this.auth.me(user.userId);
  }

  // Actualiza el perfil (hoy solo el nombre) del usuario autenticado.
  @UseGuards(JwtAuthGuard)
  @Patch('me')
  updateProfile(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<PublicUser> {
    return this.auth.updateProfile(user.userId, dto);
  }

  // Activación self-serve del Pro, SIN cobro. APAGADA salvo que ALLOW_SELF_SERVE_PRO
  // esté explícitamente en "true" (solo desarrollo).
  //
  // Existía para probar el paywall antes de que hubiera compras. Dejarla viva con las
  // compras encendidas significa que cualquiera con sesión se autoregala Pro con un
  // curl — o sea, que nadie paga nunca.
  //
  // Para regalar Pro de verdad (cuentas de prueba, la del revisor de Apple) está
  // `scripts/grant-pro.ts`, que corre en el servidor y no expone ninguna ruta HTTP.
  @UseGuards(JwtAuthGuard)
  @Post('pro')
  @HttpCode(200)
  activatePro(@CurrentUser() user: AuthUser): Promise<PublicUser> {
    if (process.env.ALLOW_SELF_SERVE_PRO !== 'true') {
      throw new ForbiddenException('El plan Pro se activa desde la tienda.');
    }
    return this.auth.activatePro(user.userId);
  }

  // Reenvía el correo de verificación al usuario autenticado. Límite estricto
  // (3 / 5 min) para no quemar la reputación del remitente ni permitir spam.
  @Throttle({ default: { ttl: 300000, limit: 3 } })
  @UseGuards(JwtAuthGuard)
  @Post('resend-verification')
  @HttpCode(200)
  async resendVerification(@CurrentUser() user: AuthUser): Promise<{ ok: true }> {
    await this.auth.resendVerification(user.userId);
    return { ok: true };
  }

  // Cambia la contraseña del usuario autenticado (exige la actual). Rota el token
  // de sesión: cierra las demás y re-emite el de este dispositivo.
  @UseGuards(JwtAuthGuard)
  @Post('change-password')
  @HttpCode(200)
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-auth-mode') authMode?: string,
  ): Promise<{ ok: true; token?: string }> {
    const { token } = await this.auth.changePassword(
      user.userId,
      dto.currentPassword,
      dto.newPassword,
    );
    this.setSessionCookie(res, token);
    return authMode === 'token' ? { ok: true, token } : { ok: true };
  }

  // Cierra TODAS las sesiones (otros dispositivos / token comprometido) y deja
  // logueado SOLO este dispositivo con una cookie nueva (tv actualizado).
  @UseGuards(JwtAuthGuard)
  @Post('logout-all')
  @HttpCode(200)
  async logoutAll(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-auth-mode') authMode?: string,
  ): Promise<{ ok: true; token?: string }> {
    // Rota tokenVersion: invalida los demás tokens/cookies. El nativo necesita el
    // token NUEVO (su Bearer viejo queda inválido); la web recibe la cookie nueva.
    const { token } = await this.auth.revokeOtherSessions(user.userId);
    this.setSessionCookie(res, token);
    return authMode === 'token' ? { ok: true, token } : { ok: true };
  }

  // Elimina la cuenta y TODO su contenido de forma permanente (irreversible) y
  // limpia la cookie de sesión de este dispositivo.
  @UseGuards(JwtAuthGuard)
  @Delete('account')
  @HttpCode(200)
  async deleteAccount(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ ok: true }> {
    await this.auth.deleteAccount(user.userId);
    res.clearCookie(COOKIE_NAME, this.cookieOptions());
    return { ok: true };
  }

  // Clientes nativos (Capacitor) mandan 'X-Auth-Mode: token' y reciben el JWT en
  // el body para auth por header (Bearer): la cookie httpOnly no viaja cross-origin
  // desde el WebView. La web NO manda ese header → respuesta igual que siempre
  // (solo cookie, sin exponer el token a JS).
  private maybeWithToken(
    user: PublicUser,
    token: string,
    authMode?: string,
  ): PublicUser & { token?: string } {
    return authMode === 'token' ? { ...user, token } : user;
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
