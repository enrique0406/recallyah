import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OAuth2Client } from 'google-auth-library';
import * as bcrypt from 'bcryptjs';
import type { User } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export interface PublicUser {
  id: string;
  email: string;
  name: string | null;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

// Auth nativo: el backend es la autoridad de identidad. Email+contraseña con
// bcrypt y Google vía verificación del ID token. En todos los casos emite un
// JWT propio que el controller mete en una cookie httpOnly.
@Injectable()
export class AuthService {
  private readonly googleClientId: string;
  private readonly google: OAuth2Client;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {
    this.googleClientId = this.config.get<string>('GOOGLE_CLIENT_ID') ?? '';
    this.google = new OAuth2Client(this.googleClientId);
  }

  async register(email: string, password: string, name?: string): Promise<AuthResult> {
    const e = this.normalizeEmail(email);
    const existing = await this.prisma.user.findUnique({ where: { email: e } });
    if (existing) throw new ConflictException('Ya existe una cuenta con ese correo.');

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await this.prisma.user.create({
      data: { email: e, passwordHash, name: name?.trim() || null },
    });
    return this.result(user);
  }

  async login(email: string, password: string): Promise<AuthResult> {
    const e = this.normalizeEmail(email);
    const user = await this.prisma.user.findUnique({ where: { email: e } });
    if (!user?.passwordHash) {
      throw new UnauthorizedException('Correo o contraseña incorrectos.');
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Correo o contraseña incorrectos.');
    return this.result(user);
  }

  async loginWithGoogle(idToken: string): Promise<AuthResult> {
    if (!this.googleClientId) {
      throw new UnauthorizedException('Google no está configurado en el backend.');
    }
    let email: string | undefined;
    let name: string | undefined;
    try {
      const ticket = await this.google.verifyIdToken({
        idToken,
        audience: this.googleClientId,
      });
      const payload = ticket.getPayload();
      email = payload?.email;
      name = payload?.name;
    } catch {
      throw new UnauthorizedException('No se pudo verificar la sesión de Google.');
    }
    if (!email) throw new UnauthorizedException('Google no devolvió un correo.');

    const e = this.normalizeEmail(email);
    // Liga por correo: si la cuenta ya existe (email/contraseña), la reusa.
    const user = await this.prisma.user.upsert({
      where: { email: e },
      update: name ? { name } : {},
      create: { email: e, name: name?.trim() || null },
    });
    return this.result(user);
  }

  async me(userId: string): Promise<PublicUser | null> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    return user ? this.toPublic(user) : null;
  }

  private result(user: User): AuthResult {
    return { user: this.toPublic(user), token: this.sign(user) };
  }

  private sign(user: User): string {
    return this.jwt.sign({ sub: user.id, email: user.email });
  }

  private toPublic(user: User): PublicUser {
    return { id: user.id, email: user.email, name: user.name };
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }
}
