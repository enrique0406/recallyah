import { Global, Module } from '@nestjs/common';
import { BrevoEmailService } from './brevo.service';
import { EmailService } from './email.service';

// Módulo global de correos transaccionales: cualquier módulo (auth, whitelist…)
// puede inyectar EmailService sin importar nada.
@Global()
@Module({
  providers: [BrevoEmailService, EmailService],
  exports: [EmailService],
})
export class EmailModule {}
