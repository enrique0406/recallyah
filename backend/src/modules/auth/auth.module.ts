import { Module } from '@nestjs/common';
import { AuthService } from './application/auth.service';
import { AuthController } from './infrastructure/http/auth.controller';

// JwtModule y PrismaModule son globales (ver SharedAuthModule / PrismaModule),
// así que AuthService puede inyectar JwtService y PrismaService sin importarlos.
@Module({
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
