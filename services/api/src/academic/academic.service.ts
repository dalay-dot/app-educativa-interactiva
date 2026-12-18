import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { LevelCode, Prisma, TeacherRole } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { Actor } from '../common/auth.types';
import { LEVELS } from '../progress/gamification';
import {
  AssignTeacherDto, CloseEnrollmentDto, CreateClassroomDto, CreateYearDto, EnrollDto,
  GenerateClassroomsDto, PromoteDto, UpdateClassroomDto, UpdateYearDto,
} from './academic.dto';
import { SETTING_DEFAULTS, SETTING_KEYS, SettingKey } from './settings';

const day = (s: string) => new Date(`${s.slice(0, 10)}T00:00:00.000Z`);

@Injectable()
export class AcademicService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  // ───────── Ajustes ─────────
  async settings() {
    const rows = await this.prisma.setting.findMany();
    const out: Record<string, unknown> = { ...SETTING_DEFAULTS };
    for (const r of rows) out[r.key] = r.value;
    return out;
  }

  async setting<K extends SettingKey>(key: K): Promise<(typeof SETTING_DEFAULTS)[K]> {
    const row = await this.prisma.setting.findUnique({ where: { key } });
    return (row?.value ?? SETTING_DEFAULTS[key]) as (typeof SETTING_DEFAULTS)[K];
  }

  async putSetting(actor: Actor, key: string, value: unknown) {
    if (!SETTING_KEYS.includes(key as SettingKey)) throw new NotFoundException('Ajuste desconocido');
    if (typeof value !== 'object' || value === null || Array.isArray(value) || JSON.stringify(value).length > 4000) {
      throw new BadRequestException('Valor inválido');
    }
    const v = value as Record<string, unknown>;
    if (key === 'levels') {
      const enabled = v.enabled;
      if (!Array.isArray(enabled) || enabled.length === 0 || enabled.some((l) => !LEVELS.includes(l as never))) {
        throw new BadRequestException('Niveles inválidos');
      }
    }
    const data = { ...(SETTING_DEFAULTS[key as SettingKey] as object), ...v } as Prisma.InputJsonObject;
    await this.prisma.setting.upsert({ where: { key }, create: { key, value: data }, update: { value: data } });
    await this.audit.record('setting.updated', { actorId: actor.id, target: key });
    return data;
  }

  private async enabledLevels(): Promise<string[]> {
    return (await this.setting('levels')).enabled as unknown as string[];
  }

  // ───────── Años lectivos ─────────
  years() {
    return this.prisma.schoolYear.findMany({
      orderBy: { startsOn: 'desc' },
      include: { _count: { select: { classrooms: true, enrollments: true } } },
    });
  }

  async createYear(actor: Actor, dto: CreateYearDto) {
    if (day(dto.endsOn) <= day(dto.startsOn)) throw new BadRequestException('La fecha de fin debe ser posterior al inicio');
    try {
      const y = await this.prisma.schoolYear.create({ data: { name: dto.name, startsOn: day(dto.startsOn), endsOn: day(dto.endsOn) } });
      await this.audit.record('year.created', { actorId: actor.id, target: y.id });
      return y;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('Ese año lectivo ya existe');
      throw e;
    }
  }

  async updateYear(actor: Actor, id: string, dto: UpdateYearDto) {
    const y = await this.prisma.schoolYear.update({
      where: { id },
      data: { status: dto.status, startsOn: dto.startsOn ? day(dto.startsOn) : undefined, endsOn: dto.endsOn ? day(dto.endsOn) : undefined },
    }).catch(() => { throw new NotFoundException(); });
    await this.audit.record('year.updated', { actorId: actor.id, target: id });
    return y;
  }

  /** Marca un año como vigente: los estudiantes pasan a ver el contenido de su aula en ese año. */
  async setCurrentYear(actor: Actor, id: string) {
    if (!(await this.prisma.schoolYear.findUnique({ where: { id } }))) throw new NotFoundException();
    await this.prisma.$transaction(async (tx) => {
      await tx.schoolYear.updateMany({ where: { isCurrent: true }, data: { isCurrent: false } });
      await tx.schoolYear.update({ where: { id }, data: { isCurrent: true, status: 'ACTIVE' } });
      const active = await tx.enrollment.findMany({ where: { schoolYearId: id, status: 'ACTIVE' }, select: { studentId: true, classroomId: true } });
      for (const e of active) await tx.user.update({ where: { id: e.studentId }, data: { classroomId: e.classroomId } });
    });
    await this.audit.record('year.current', { actorId: actor.id, target: id });
  }

  async currentYear() {
    return this.prisma.schoolYear.findFirst({ where: { isCurrent: true } });
  }

  // ───────── Aulas (curso + paralelo) ─────────
  async classrooms(schoolYearId?: string) {
    const yearId = schoolYearId ?? (await this.currentYear())?.id;
    const rows = await this.prisma.classroom.findMany({
      where: yearId ? { schoolYearId: yearId } : {},
      orderBy: [{ level: 'asc' }, { parallel: 'asc' }],
      include: {
        schoolYear: { select: { name: true } },
        teachers: { include: { teacher: { select: { id: true, displayName: true } } } },
        _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } },
      },
    });
    return rows.map((c) => ({
      id: c.id, schoolYearId: c.schoolYearId, schoolYear: c.schoolYear.name, level: c.level, parallel: c.parallel,
      shift: c.shift, capacity: c.capacity, room: c.room, active: c.active, students: c._count.enrollments,
      tutor: c.teachers.find((t) => t.role === 'TUTOR')?.teacher ?? null,
      teachers: c.teachers.map((t) => ({ id: t.id, teacherId: t.teacher.id, name: t.teacher.displayName, role: t.role, areaCode: t.areaCode || null })),
    }));
  }

  async createClassroom(actor: Actor, dto: CreateClassroomDto) {
    await this.assertLevelEnabled(dto.level);
    try {
      const c = await this.prisma.classroom.create({ data: dto });
      await this.audit.record('classroom.created', { actorId: actor.id, target: c.id });
      return c;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError) {
        if (e.code === 'P2002') throw new ConflictException('Ese curso y paralelo ya existen en el año');
        if (e.code === 'P2003') throw new BadRequestException('Año lectivo no existe');
      }
      throw e;
    }
  }

  async generateClassrooms(actor: Actor, schoolYearId: string, dto: GenerateClassroomsDto) {
    if (!(await this.prisma.schoolYear.findUnique({ where: { id: schoolYearId } }))) throw new NotFoundException();
    const enabled = await this.enabledLevels();
    const levels = dto.levels.filter((l) => enabled.includes(l));
    const data = levels.flatMap((level) => dto.parallels.map((parallel) => ({ schoolYearId, level, parallel, shift: dto.shift, capacity: dto.capacity })));
    const r = await this.prisma.classroom.createMany({ data, skipDuplicates: true });
    await this.audit.record('classroom.generated', { actorId: actor.id, target: schoolYearId, meta: { created: r.count } });
    return { created: r.count, skipped: data.length - r.count };
  }

  updateClassroom(id: string, dto: UpdateClassroomDto) {
    return this.prisma.classroom.update({ where: { id }, data: dto }).catch(() => { throw new NotFoundException(); });
  }

  async roster(classroomId: string) {
    const c = await this.prisma.classroom.findUnique({ where: { id: classroomId }, include: { schoolYear: true } });
    if (!c) throw new NotFoundException();
    const rows = await this.prisma.enrollment.findMany({
      where: { classroomId },
      orderBy: { student: { displayName: 'asc' } },
      include: { student: { select: { id: true, displayName: true, username: true, avatar: true, active: true } } },
    });
    return { id: c.id, level: c.level, parallel: c.parallel, schoolYear: c.schoolYear.name, students: rows.map((r) => ({ ...r.student, enrollmentId: r.id, status: r.status })) };
  }

  private async assertLevelEnabled(level: LevelCode) {
    if (!(await this.enabledLevels()).includes(level)) throw new BadRequestException('Ese nivel no está habilitado en la institución');
  }

  // ───────── Docentes ─────────
  async assignTeacher(actor: Actor, dto: AssignTeacherDto) {
    const [teacher, classroom] = await Promise.all([
      this.prisma.user.findFirst({ where: { id: dto.teacherId, role: 'TEACHER' } }),
      this.prisma.classroom.findUnique({ where: { id: dto.classroomId } }),
    ]);
    if (!teacher || !classroom) throw new BadRequestException('Docente o aula inválidos');
    if (dto.role === 'SUBJECT') {
      if (!dto.areaCode) throw new BadRequestException('Indica la materia (área) que dicta');
      if (!(await this.prisma.area.findUnique({ where: { code: dto.areaCode } }))) throw new BadRequestException('Área desconocida');
    }
    const areaCode = dto.role === 'SUBJECT' ? dto.areaCode! : '';
    const a = await this.prisma.$transaction(async (tx) => {
      if (dto.role === 'TUTOR') await tx.teacherAssignment.deleteMany({ where: { classroomId: dto.classroomId, role: 'TUTOR' } });
      return tx.teacherAssignment.upsert({
        where: { teacherId_classroomId_role_areaCode: { teacherId: dto.teacherId, classroomId: dto.classroomId, role: dto.role, areaCode } },
        create: { teacherId: dto.teacherId, classroomId: dto.classroomId, role: dto.role, areaCode },
        update: {},
      });
    });
    await this.audit.record('teacher.assigned', { actorId: actor.id, target: dto.classroomId, meta: { teacherId: dto.teacherId, role: dto.role } });
    return a;
  }

  async unassignTeacher(actor: Actor, id: string) {
    await this.prisma.teacherAssignment.delete({ where: { id } }).catch(() => { throw new NotFoundException(); });
    await this.audit.record('teacher.unassigned', { actorId: actor.id, target: id });
  }

  async teacherClassrooms(teacherId: string) {
    const rows = await this.prisma.teacherAssignment.findMany({
      where: { teacherId },
      include: { classroom: { include: { schoolYear: true, _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } } } } },
    });
    const byClass = new Map<string, { id: string; schoolYear: string; isCurrentYear: boolean; level: string; parallel: string; students: number; tutor: boolean; areas: string[] }>();
    for (const r of rows) {
      const c = r.classroom;
      const cur = byClass.get(c.id) ?? { id: c.id, schoolYear: c.schoolYear.name, isCurrentYear: c.schoolYear.isCurrent, level: c.level, parallel: c.parallel, students: c._count.enrollments, tutor: false, areas: [] };
      if (r.role === TeacherRole.TUTOR) cur.tutor = true; else cur.areas.push(r.areaCode);
      byClass.set(c.id, cur);
    }
    return [...byClass.values()].sort((a, b) => Number(b.isCurrentYear) - Number(a.isCurrentYear) || a.level.localeCompare(b.level) || a.parallel.localeCompare(b.parallel));
  }

  // ───────── Matrículas e histórico ─────────
  async enroll(actor: Actor, dto: EnrollDto) {
    const [student, classroom] = await Promise.all([
      this.prisma.user.findFirst({ where: { id: dto.studentId, role: 'STUDENT' } }),
      this.prisma.classroom.findUnique({ where: { id: dto.classroomId }, include: { schoolYear: true, _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } } } }),
    ]);
    if (!student || !classroom) throw new BadRequestException('Estudiante o aula inválidos');
    if (classroom.capacity && classroom._count.enrollments >= classroom.capacity) throw new ConflictException('El aula alcanzó su capacidad');
    const e = await this.prisma.$transaction(async (tx) => {
      const enr = await tx.enrollment.upsert({
        where: { studentId_schoolYearId: { studentId: dto.studentId, schoolYearId: classroom.schoolYearId } },
        create: { studentId: dto.studentId, classroomId: classroom.id, schoolYearId: classroom.schoolYearId, note: dto.note },
        update: { classroomId: classroom.id, status: 'ACTIVE', endedAt: null, note: dto.note },
      });
      if (classroom.schoolYear.isCurrent || !student.classroomId) await tx.user.update({ where: { id: student.id }, data: { classroomId: classroom.id } });
      return enr;
    });
    await this.audit.record('enrollment.set', { actorId: actor.id, target: dto.studentId, meta: { classroomId: dto.classroomId } });
    return e;
  }

  async closeEnrollment(actor: Actor, id: string, dto: CloseEnrollmentDto) {
    if (dto.status === 'ACTIVE') throw new BadRequestException('Estado inválido');
    const e = await this.prisma.enrollment.update({ where: { id }, data: { status: dto.status, endedAt: new Date(), note: dto.note } }).catch(() => { throw new NotFoundException(); });
    await this.prisma.user.updateMany({ where: { id: e.studentId, classroomId: e.classroomId }, data: { classroomId: null } });
    await this.audit.record('enrollment.closed', { actorId: actor.id, target: id, meta: { status: dto.status } });
    return e;
  }

  async history(studentId: string) {
    const rows = await this.prisma.enrollment.findMany({
      where: { studentId },
      orderBy: { schoolYear: { startsOn: 'desc' } },
      include: { schoolYear: { select: { name: true } }, classroom: { select: { level: true, parallel: true } } },
    });
    return rows.map((r) => ({
      id: r.id, schoolYear: r.schoolYear.name, level: r.classroom.level, parallel: r.classroom.parallel, status: r.status,
      lessonsCompleted: r.lessonsCompleted, avgStars: r.avgStars, accuracy: r.accuracy, minutes: r.minutes, note: r.note,
    }));
  }

  // ───────── Promoción de fin de año ─────────
  async promote(actor: Actor, dto: PromoteDto) {
    if (dto.fromYearId === dto.toYearId) throw new BadRequestException('Los años deben ser distintos');
    const [from, to, enabled] = await Promise.all([
      this.prisma.schoolYear.findUnique({ where: { id: dto.fromYearId } }),
      this.prisma.schoolYear.findUnique({ where: { id: dto.toYearId } }),
      this.enabledLevels(),
    ]);
    if (!from || !to) throw new NotFoundException('Año lectivo no existe');
    const repeat = new Set(dto.repeatStudentIds ?? []);
    const active = await this.prisma.enrollment.findMany({ where: { schoolYearId: from.id, status: 'ACTIVE' }, include: { classroom: true } });

    const plan = active.map((e) => {
      const idx = LEVELS.indexOf(e.classroom.level);
      const next = LEVELS[idx + 1];
      const repeats = repeat.has(e.studentId);
      const graduates = !repeats && (!next || !enabled.includes(next));
      return { e, outcome: repeats ? ('REPEATED' as const) : graduates ? ('GRADUATED' as const) : ('PROMOTED' as const), level: repeats ? e.classroom.level : next };
    });
    const summary = {
      total: plan.length,
      promoted: plan.filter((p) => p.outcome === 'PROMOTED').length,
      repeated: plan.filter((p) => p.outcome === 'REPEATED').length,
      graduated: plan.filter((p) => p.outcome === 'GRADUATED').length,
    };
    if (dto.dryRun) return { dryRun: true, ...summary };

    for (const p of plan) {
      const snap = await this.snapshot(p.e.studentId, p.e.classroom.level, from.startsOn, from.endsOn);
      await this.prisma.$transaction(async (tx) => {
        await tx.enrollment.update({ where: { id: p.e.id }, data: { status: p.outcome, endedAt: new Date(), ...snap } });
        if (p.outcome === 'GRADUATED' || !p.level) {
          await tx.user.update({ where: { id: p.e.studentId }, data: { classroomId: null } });
          return;
        }
        const target = await tx.classroom.upsert({
          where: { schoolYearId_level_parallel: { schoolYearId: to.id, level: p.level, parallel: p.e.classroom.parallel } },
          create: { schoolYearId: to.id, level: p.level, parallel: p.e.classroom.parallel, shift: p.e.classroom.shift, capacity: p.e.classroom.capacity },
          update: {},
        });
        await tx.enrollment.upsert({
          where: { studentId_schoolYearId: { studentId: p.e.studentId, schoolYearId: to.id } },
          create: { studentId: p.e.studentId, classroomId: target.id, schoolYearId: to.id },
          update: { classroomId: target.id, status: 'ACTIVE', endedAt: null },
        });
        await tx.user.update({ where: { id: p.e.studentId }, data: { classroomId: target.id } });
      });
    }
    await this.prisma.$transaction([
      this.prisma.schoolYear.update({ where: { id: from.id }, data: { status: 'CLOSED', isCurrent: false } }),
      this.prisma.schoolYear.update({ where: { id: to.id }, data: { status: 'ACTIVE', isCurrent: true } }),
    ]);
    await this.audit.record('year.promoted', { actorId: actor.id, target: from.id, meta: { to: to.id, ...summary } });
    return { dryRun: false, ...summary };
  }

  /** Resumen del desempeño del estudiante en su nivel durante el año, para el histórico. */
  private async snapshot(studentId: string, level: LevelCode, startsOn: Date, endsOn: Date) {
    const end = new Date(endsOn.getTime() + 86_400_000);
    const [done, att] = await Promise.all([
      this.prisma.lessonProgress.aggregate({ where: { studentId, completedAt: { not: null }, lesson: { unit: { level } } }, _count: true, _avg: { bestStars: true } }),
      this.prisma.attempt.aggregate({ where: { studentId, createdAt: { gte: startsOn, lt: end }, lesson: { unit: { level } } }, _sum: { correct: true, total: true, durationSec: true } }),
    ]);
    const total = att._sum.total ?? 0;
    return {
      lessonsCompleted: done._count,
      avgStars: done._avg.bestStars ? Number(done._avg.bestStars.toFixed(2)) : null,
      accuracy: total ? Number((((att._sum.correct ?? 0) / total) * 100).toFixed(1)) : null,
      minutes: Math.round((att._sum.durationSec ?? 0) / 60),
    };
  }
}
