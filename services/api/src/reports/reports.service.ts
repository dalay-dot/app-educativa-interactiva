import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AccessPolicy } from '../common/access-policy';
import { Actor } from '../common/auth.types';
import { ecuadorDay } from '../progress/gamification';

const WEAK_ACCURACY = 0.7;
const MIN_ATTEMPTS = 3;

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService, private readonly policy: AccessPolicy) {}

  async studentSummary(actor: Actor, studentId: string) {
    await this.policy.assertCanViewStudent(actor, studentId);
    const student = await this.prisma.user.findFirst({
      where: { id: studentId, role: 'STUDENT' },
      select: { displayName: true, avatar: true, classroom: { select: { level: true, parallel: true } } },
    });
    if (!student) throw new NotFoundException();

    const since = new Date(Date.now() - 30 * 86_400_000);
    const days = Array.from({ length: 7 }, (_, i) => ecuadorDay(new Date(Date.now() - (6 - i) * 86_400_000)));
    const [stats, badges, usage, attempts, areas, progress] = await Promise.all([
      this.prisma.studentStats.findUnique({ where: { studentId } }),
      this.prisma.studentBadge.findMany({ where: { studentId }, select: { badge: true } }),
      this.prisma.usageDay.findMany({ where: { studentId, day: { in: days } } }),
      this.prisma.attempt.findMany({ where: { studentId, createdAt: { gte: since } }, select: { correct: true, total: true, lesson: { select: { unit: { select: { areaCode: true } } } } } }),
      this.prisma.area.findMany({ select: { code: true, name: true, color: true } }),
      this.prisma.lessonProgress.findMany({ where: { studentId, completedAt: { not: null } }, select: { bestStars: true, lesson: { select: { unit: { select: { areaCode: true, level: true } } } } } }),
    ]);

    const level = student.classroom?.level;
    const totals = level
      ? await this.prisma.lesson.groupBy({ by: ['unitId'], where: { unit: { level } }, _count: true }).then(async (g) => {
          const units = await this.prisma.unit.findMany({ where: { id: { in: g.map((x) => x.unitId) } }, select: { id: true, areaCode: true } });
          const byArea = new Map<string, number>();
          for (const row of g) {
            const code = units.find((u) => u.id === row.unitId)!.areaCode;
            byArea.set(code, (byArea.get(code) ?? 0) + row._count);
          }
          return byArea;
        })
      : new Map<string, number>();

    const acc = new Map<string, { c: number; t: number; n: number }>();
    for (const a of attempts) {
      const code = a.lesson.unit.areaCode;
      const cur = acc.get(code) ?? { c: 0, t: 0, n: 0 };
      acc.set(code, { c: cur.c + a.correct, t: cur.t + a.total, n: cur.n + 1 });
    }

    const perArea = areas.map((area) => {
      const done = progress.filter((p) => p.lesson.unit.areaCode === area.code && p.lesson.unit.level === level);
      const total = totals.get(area.code) ?? 0;
      const a = acc.get(area.code);
      const accuracy = a && a.t > 0 ? a.c / a.t : null;
      return {
        code: area.code, name: area.name, color: area.color,
        completed: done.length, total,
        stars: done.reduce((s, p) => s + p.bestStars, 0),
        accuracy: accuracy === null ? null : Math.round(accuracy * 100),
        needsReinforcement: !!a && a.n >= MIN_ATTEMPTS && accuracy !== null && accuracy < WEAK_ACCURACY,
      };
    }).filter((a) => a.total > 0);

    const secondsByDay = new Map(usage.map((u) => [u.day, u.seconds]));
    return {
      student: { id: studentId, displayName: student.displayName, avatar: student.avatar, level, parallel: student.classroom?.parallel },
      xp: stats?.xp ?? 0,
      streak: stats?.streak ?? 0,
      badges: badges.map((b) => b.badge),
      areas: perArea,
      reinforce: perArea.filter((a) => a.needsReinforcement).map((a) => a.code),
      minutesLast7Days: days.map((day) => ({ day, minutes: Math.round((secondsByDay.get(day) ?? 0) / 60) })),
    };
  }

  async overview() {
    const since = new Date(Date.now() - 7 * 86_400_000);
    const [users, active, attempts, byLevel] = await Promise.all([
      this.prisma.user.groupBy({ by: ['role'], where: { active: true }, _count: true }),
      this.prisma.attempt.findMany({ where: { createdAt: { gte: since } }, distinct: ['studentId'], select: { studentId: true } }),
      this.prisma.attempt.aggregate({ where: { createdAt: { gte: since } }, _count: true, _avg: { stars: true }, _sum: { durationSec: true } }),
      this.prisma.classroom.findMany({ select: { level: true, parallel: true, _count: { select: { students: true } } }, orderBy: [{ level: 'asc' }, { parallel: 'asc' }] }),
    ]);
    return {
      usersByRole: Object.fromEntries(users.map((u) => [u.role, u._count])),
      activeStudents7d: active.length,
      attempts7d: attempts._count,
      avgStars7d: attempts._avg.stars ? Number(attempts._avg.stars.toFixed(2)) : null,
      minutes7d: Math.round((attempts._sum.durationSec ?? 0) / 60),
      classrooms: byLevel.map((c) => ({ level: c.level, parallel: c.parallel, students: c._count.students })),
    };
  }
}
