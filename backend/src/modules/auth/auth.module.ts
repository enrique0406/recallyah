import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { AuthService } from './application/auth.service';
import { LoginBackoffService } from './application/login-backoff.service';
import { AuthController } from './infrastructure/http/auth.controller';

// JwtModule y PrismaModule son globales (ver SharedAuthModule / PrismaModule),
// así que AuthService puede inyectar JwtService y PrismaService sin importarlos.
//
// BillingModule aporta PlanService: activar Pro (regalo) tiene que DESCONGELAR los
// items que el plan gratis había congelado.
@Module({
  imports: [BillingModule],
  controllers: [AuthController],
  providers: [AuthService, LoginBackoffService],
})
export class AuthModule {}
