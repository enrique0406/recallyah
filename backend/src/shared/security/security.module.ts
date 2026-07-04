import { Global, Module } from '@nestjs/common';
import { TurnstileGuard } from './turnstile.guard';

// Módulo global de seguridad transversal. Expone el TurnstileGuard para que
// cualquier controller (auth, whitelist) lo use con @UseGuards sin re-proveerlo.
@Global()
@Module({
  providers: [TurnstileGuard],
  exports: [TurnstileGuard],
})
export class SecurityModule {}
