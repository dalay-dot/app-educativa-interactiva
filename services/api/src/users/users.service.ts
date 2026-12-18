import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { Actor } from '../common/auth.types';
import { generatePassword, hashPassword } from '../common/passwords';
import { CreateUserDto, ListUsersDto, UpdateUserDto } from './users.dto';

const PUBLIC_FIELDS = { id: true, role: true, username: true, displayName: true, avatar: true, active: true, documentId: true, email: true, phone: true, isDemo: true, classroomId: true, classroom: { select: { level: true, parallel: true } }, createdAt: true } as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async create(actor: Actor, dto: CreateUserDto) {
    const initialPassword = dto.password ?? generatePassword();
    if (dto.role === 'STUDENT' && dto.classroomId) await this.assertClassroom(dto.classroomId);
    try {
      const user = await this.prisma.user.create({
        data: {
          role: dto.role,
          username: dto.username,
          displayName: dto.displayName,
          avatar: dto.avatar,
          documentId: dto.documentId, email: dto.email, phone: dto.phone, isDemo: dto.isDemo,
          birthDate: dto.birthDate ? new Date(dto.birthDate) : undefined,
          classroomId: dto.role === 'STUDENT' ? dto.classroomId : undefined,
          enrollments: dto.role === 'STUDENT' && dto.classroomId ? { create: { classroomId: dto.classroomId, schoolYearId: (await this.prisma.classroom.findUniqueOrThrow({ where: { id: dto.classroomId } })).schoolYearId } } : undefined,
          passwordHash: await hashPassword(initialPassword),
          mustChangePassword: dto.role !== 'STUDENT',
          stats: dto.role === 'STUDENT' ? { create: {} } : undefined,
        },
        select: PUBLIC_FIELDS,
      });
      await this.audit.record('user.created', { actorId: actor.id, target: user.id, meta: { role: dto.role } });
      // La contraseña inicial se devuelve una sola vez; solo se guarda su hash.
      return { ...user, initialPassword };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Ese nombre de usuario ya existe');
      }
      throw e;
    }
  }

  async list(q: ListUsersDto) {
    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? 25;
    const where: Prisma.UserWhereInput = {
      ...(q.role ? { role: q.role } : {}),
      ...(q.classroomId ? { classroomId: q.classroomId } : {}),
      ...(q.q ? { OR: [{ displayName: { contains: q.q, mode: 'insensitive' } }, { username: { contains: q.q, mode: 'insensitive' } }] } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({ where, select: PUBLIC_FIELDS, orderBy: [{ role: 'asc' }, { displayName: 'asc' }], skip: (page - 1) * pageSize, take: pageSize }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async update(actor: Actor, id: string, dto: UpdateUserDto) {
    if (actor.id === id && dto.active === false) throw new BadRequestException('No puedes desactivar tu propia cuenta');
    const user = await this.prisma.user.update({ where: { id }, data: dto, select: PUBLIC_FIELDS }).catch(() => {
      throw new NotFoundException();
    });
    if (dto.active === false) {
      await this.prisma.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    }
    await this.audit.record('user.updated', { actorId: actor.id, target: id, meta: { fields: Object.keys(dto) } });
    return user;
  }

  async resetPassword(actor: Actor, id: string) {
    const password = generatePassword();
    await this.prisma.user.update({ where: { id }, data: { passwordHash: await hashPassword(password), mustChangePassword: true, failedLogins: 0, lockedUntil: null } }).catch(() => {
      throw new NotFoundException();
    });
    await this.prisma.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    await this.audit.record('user.password_reset', { actorId: actor.id, target: id });
    return { initialPassword: password };
  }

  async link(actor: Actor, guardianId: string, studentId: string) {
    const [g, s] = await Promise.all([
      this.prisma.user.findFirst({ where: { id: guardianId, role: 'GUARDIAN' } }),
      this.prisma.user.findFirst({ where: { id: studentId, role: 'STUDENT' } }),
    ]);
    if (!g || !s) throw new BadRequestException('Representante o estudiante inválido');
    await this.prisma.guardianLink.upsert({ where: { guardianId_studentId: { guardianId, studentId } }, update: {}, create: { guardianId, studentId } });
    await this.audit.record('guardian.linked', { actorId: actor.id, target: studentId, meta: { guardianId } });
  }

  async childrenOf(guardianId: string) {
    const links = await this.prisma.guardianLink.findMany({
      where: { guardianId },
      include: { student: { select: { id: true, displayName: true, avatar: true, classroom: { select: { level: true, parallel: true } } } } },
    });
    return links.map((l) => l.student);
  }

  private async assertClassroom(id: string) {
    if (!(await this.prisma.classroom.findUnique({ where: { id } }))) throw new BadRequestException('Aula no existe');
  }
}
