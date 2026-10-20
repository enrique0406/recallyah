import { BadRequestException, Body, Controller, Get, NotFoundException, Post, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { AdminGuard } from '../../../../shared/auth/admin.guard';
import { AdminRoles } from '../../../../shared/auth/admin-roles.decorator';
import { PrismaService } from '../../../../shared/prisma/prisma.service';

class SetPasswordDto {
  @IsString()
  email!: string;

  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres.' })
  @MaxLength(72)
  password!: string;
}

const REGIONS = [
  { region: 'CR', env: 'ADMIN_REGION_CR_EMAILS', label: 'Costa Rica' },
  { region: 'MX', env: 'ADMIN_REGION_MX_EMAILS', label: 'México' },
] as const;

// Cuentas de los encargados regionales: las ve y les pone contraseña solo el dueño.
@Controller('admin/accounts')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminAccountsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private emails(env: string): string[] {
    return (this.config.get<string>(env) ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
  }

  @Get()
  @AdminRoles('admin:owner')
  async list() {
    const out: { region: string; label: string; email: string; exists: boolean; createdAt: Date | null }[] = [];
    for (const r of REGIONS) {
      for (const email of this.emails(r.env)) {
        const u = await this.prisma.user.findUnique({ where: { email }, select: { createdAt: true } });
        out.push({ region: r.region, label: r.label, email, exists: !!u, createdAt: u?.createdAt ?? null });
      }
    }
    return out;
  }

  // Pone una contraseña nueva y cierra las sesiones abiertas de esa cuenta.
  @Post('password')
  @AdminRoles('admin:owner')
  async setPassword(@Body() body: SetPasswordDto) {
    const email = body.email.trim().toLowerCase();
    if (!REGIONS.some((r) => this.emails(r.env).includes(email))) {
      throw new BadRequestException('Esa cuenta no es de un encargado regional.');
    }
    const passwordHash = await bcrypt.hash(body.password, 12);
    const existing = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!existing) throw new NotFoundException('La cuenta todavía no está creada.');
    await this.prisma.user.update({
      where: { id: existing.id },
      data: { passwordHash, tokenVersion: { increment: 1 }, emailVerified: true },
    });
    return { ok: true };
  }
}
