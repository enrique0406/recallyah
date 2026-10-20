import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AdminRegion } from './admin-roles.decorator';

/** País que administra el encargado regional (null = dueño de Recallyah: ve todos). Lo pone AdminGuard. */
export const CurrentAdminRegion = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AdminRegion | null =>
    ctx.switchToHttp().getRequest<{ adminRegion?: AdminRegion | null }>().adminRegion ?? null,
);
