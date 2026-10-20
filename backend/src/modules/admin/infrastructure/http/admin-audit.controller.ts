import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { AdminGuard } from '../../../../shared/auth/admin.guard';
import { AdminRoles } from '../../../../shared/auth/admin-roles.decorator';
import { AdminAuditService } from '../../application/admin-audit.service';
import { AuditLogQueryDto } from './dto/admin-audit.dto';

// Lectura del registro de auditoría. Solo lectura → admin:read (admin:billing lo
// implica). Mismo par de guards que el resto del backoffice.
@Controller('admin/audit-log')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminAuditController {
  constructor(private readonly audit: AdminAuditService) {}

  // GET /admin/audit-log?targetUserId=&adminId=&action=&limit=&offset=
  // Devuelve del más reciente al más antiguo.
  @Get()
  @AdminRoles('admin:owner')
  list(@Query() query: AuditLogQueryDto) {
    return this.audit.list(query);
  }
}
