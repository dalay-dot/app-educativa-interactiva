import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Actor } from './auth.types';

/** Única fuente de verdad sobre quién puede ver los datos de qué estudiante. */
@Injectable()
export class AccessPolicy {
  constructor(private readonly prisma: PrismaService) {}

  async assertCanViewStudent(actor: Actor, studentId: string): Promise<void> {
    if (actor.role === 'ADMIN') return;
    if (actor.role === 'STUDENT' && actor.id === studentId) return;
    if (actor.role === 'GUARDIAN') {
      const link = await this.prisma.guardianLink.findUnique({
        where: { guardianId_studentId: { guardianId: actor.id, studentId } },
      });
      if (link) return;
    }
    throw new ForbiddenException();
  }
}
