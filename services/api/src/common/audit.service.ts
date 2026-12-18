import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditService {
  private readonly log = new Logger('audit');
  constructor(private readonly prisma: PrismaService) {}

  async record(action: string, opts: { actorId?: string; target?: string; ip?: string; meta?: Prisma.InputJsonValue } = {}) {
    try {
      await this.prisma.auditLog.create({ data: { action, ...opts } });
    } catch (e) {
      // La auditoría nunca debe tumbar la petición, pero sí quedar registrada.
      this.log.error(`No se pudo registrar ${action}: ${(e as Error).message}`);
    }
  }
}
