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
    if (actor.role === 'TEACHER') {
      const ok = await this.prisma.teacherAssignment.findFirst({ where: { teacherId: actor.id, classroom: { enrollments: { some: { studentId } } } }, select: { id: true } });
      if (ok) return;
    }
    throw new ForbiddenException();
  }

  async assertCanViewClassroom(actor: Actor, classroomId: string): Promise<void> {
    if (actor.role === 'ADMIN') return;
    if (actor.role === 'TEACHER') {
      const ok = await this.prisma.teacherAssignment.findFirst({ where: { teacherId: actor.id, classroomId }, select: { id: true } });
      if (ok) return;
    }
    throw new ForbiddenException();
  }
}
