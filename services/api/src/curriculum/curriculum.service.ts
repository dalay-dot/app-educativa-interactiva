import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ENV, Env } from '../config/env';
import { ReviewStatus } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AccessPolicy } from '../common/access-policy';
import { Actor } from '../common/auth.types';
import { LEVELS, levelIndex } from '../progress/gamification';

/** Orden pedagógico de las áreas en el mapa del estudiante. */
const AREA_ORDER = ['LENG', 'MATE', 'CIEN', 'SOCI', 'ENGL', 'ARTE'];

export type LessonState = 'completed' | 'available' | 'locked';

@Injectable()
export class CurriculumService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: AccessPolicy,
    @Inject(ENV) private readonly env: Env,
  ) {}

  levels() {
    return LEVELS;
  }

  private async studentLevel(studentId: string) {
    const s = await this.prisma.user.findUnique({ where: { id: studentId }, select: { classroom: { select: { level: true } } } });
    if (!s?.classroom) throw new ConflictException('El estudiante aún no tiene aula asignada');
    return s.classroom.level;
  }

  /** Mapa de progreso: áreas → unidades → lecciones con su estado. */
  async map(actor: Actor, studentId: string | undefined, requestedLevel?: string) {
    const sid = actor.role === 'STUDENT' ? actor.id : studentId;
    let level = requestedLevel ?? undefined;
    if (sid) {
      await this.policy.assertCanViewStudent(actor, sid);
      const own = await this.studentLevel(sid);
      level ??= own;
      if (levelIndex(level) > levelIndex(own)) throw new ConflictException('Nivel aún no disponible');
    }
    if (!level || levelIndex(level) < 0) throw new ConflictException('Indica un nivel válido');

    const [areas, progress] = await Promise.all([
      this.prisma.area.findMany({
        orderBy: { code: 'asc' },
        include: {
          units: {
            where: { level: level as never },
            orderBy: { order: 'asc' },
            include: { lessons: { orderBy: { order: 'asc' }, where: this.reviewFilter(actor), select: { id: true, order: true, title: true } } },
          },
        },
      }),
      sid ? this.prisma.lessonProgress.findMany({ where: { studentId: sid, completedAt: { not: null } }, select: { lessonId: true, bestStars: true } }) : [],
    ]);
    const done = new Map(progress.map((p) => [p.lessonId, p.bestStars]));

    return {
      level,
      areas: areas
        .map((area) => {
          let prevDone = true;
          const units = area.units.map((u) => ({
            id: u.id,
            title: u.title,
            summary: u.summary,
            lessons: u.lessons.map((l) => {
              const stars = done.get(l.id);
              const state: LessonState = stars !== undefined ? 'completed' : prevDone || !sid ? 'available' : 'locked';
              prevDone = stars !== undefined;
              return { id: l.id, title: l.title, state, stars: stars ?? 0 };
            }),
          }));
          return { code: area.code, name: area.name, color: area.color, icon: area.icon, units };
        })
        .filter((a) => a.units.length > 0)
        .sort((a, b) => AREA_ORDER.indexOf(a.code) - AREA_ORDER.indexOf(b.code)),
    };
  }

  async lesson(actor: Actor, id: string) {
    const lesson = await this.prisma.lesson.findFirst({
      where: { id, ...this.reviewFilter(actor) },
      include: { activities: { orderBy: { order: 'asc' } }, unit: true },
    });
    if (!lesson) throw new NotFoundException();

    if (actor.role === 'STUDENT') {
      const own = await this.studentLevel(actor.id);
      if (levelIndex(lesson.unit.level) > levelIndex(own)) throw new NotFoundException();
      if (!(await this.isUnlocked(actor.id, lesson.id))) throw new ConflictException('Completa la lección anterior primero');
    }
    return {
      id: lesson.id,
      title: lesson.title,
      objective: lesson.objective,
      areaCode: lesson.unit.areaCode,
      level: lesson.unit.level,
      activities: lesson.activities.map((a) => ({ id: a.id, type: a.type, config: a.config })),
    };
  }

  /** Una lección está disponible si es la primera del área/nivel o la anterior ya se completó. */
  async isUnlocked(studentId: string, lessonId: string): Promise<boolean> {
    const lesson = await this.prisma.lesson.findUnique({ where: { id: lessonId }, include: { unit: true } });
    if (!lesson) return false;
    const ordered = await this.prisma.lesson.findMany({
      where: { unit: { areaCode: lesson.unit.areaCode, level: lesson.unit.level }, ...(this.env.requireContentReview ? { review: ReviewStatus.APPROVED } : {}) },
      orderBy: [{ unit: { order: 'asc' } }, { order: 'asc' }],
      select: { id: true },
    });
    const idx = ordered.findIndex((l) => l.id === lessonId);
    if (idx <= 0) return idx === 0;
    const prev = await this.prisma.lessonProgress.findUnique({ where: { studentId_lessonId: { studentId, lessonId: ordered[idx - 1].id } } });
    return !!prev?.completedAt;
  }

  setReview(id: string, review: ReviewStatus) {
    return this.prisma.lesson.update({ where: { id }, data: { review }, select: { id: true, review: true } }).catch(() => {
      throw new NotFoundException();
    });
  }

  private reviewFilter(actor: Actor) {
    return actor.role !== 'ADMIN' && this.env.requireContentReview ? { review: ReviewStatus.APPROVED } : {};
  }
}
