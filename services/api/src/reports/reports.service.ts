import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AccessPolicy } from '../common/access-policy';
import { Actor } from '../common/auth.types';
import { AcademicService } from '../academic/academic.service';
import { ecuadorDay } from '../progress/gamification';

const WEAK_ACCURACY = 0.7;
const MIN_ATTEMPTS = 3;
const DAY_SQL = Prisma.sql`to_char(a."createdAt" AT TIME ZONE 'America/Guayaquil', 'YYYY-MM-DD')`;
const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : null);
const num = (v: unknown) => Number(v ?? 0);

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService, private readonly policy: AccessPolicy, private readonly academic: AcademicService) {}

  /** Total de lecciones por nivel y por área, para calcular porcentajes de avance. */
  private async lessonTotals() {
    const rows = await this.prisma.$queryRaw<{ level: string; area: string; n: bigint }[]>`
      SELECT u.level::text AS level, u."areaCode" AS area, COUNT(*) AS n FROM "Lesson" l JOIN "Unit" u ON u.id = l."unitId" GROUP BY 1, 2`;
    const byLevel = new Map<string, number>();
    const byLevelArea = new Map<string, number>();
    for (const r of rows) {
      byLevel.set(r.level, (byLevel.get(r.level) ?? 0) + num(r.n));
      byLevelArea.set(`${r.level}|${r.area}`, num(r.n));
    }
    return { byLevel, byLevelArea };
  }

  async studentSummary(actor: Actor, studentId: string) {
    await this.policy.assertCanViewStudent(actor, studentId);
    const student = await this.prisma.user.findFirst({
      where: { id: studentId, role: 'STUDENT' },
      select: { displayName: true, avatar: true, classroom: { select: { level: true, parallel: true, schoolYear: { select: { name: true } } } } },
    });
    if (!student) throw new NotFoundException();

    const since = new Date(Date.now() - 30 * 86_400_000);
    const days = Array.from({ length: 14 }, (_, i) => ecuadorDay(new Date(Date.now() - (13 - i) * 86_400_000)));
    const level = student.classroom?.level;
    const [stats, badges, usage, attempts, areas, progress, totals, history, recent] = await Promise.all([
      this.prisma.studentStats.findUnique({ where: { studentId } }),
      this.prisma.studentBadge.findMany({ where: { studentId }, select: { badge: true } }),
      this.prisma.usageDay.findMany({ where: { studentId, day: { in: days } } }),
      this.prisma.attempt.findMany({ where: { studentId, createdAt: { gte: since } }, select: { correct: true, total: true, lesson: { select: { unit: { select: { areaCode: true } } } } } }),
      this.prisma.area.findMany({ select: { code: true, name: true, color: true } }),
      this.prisma.lessonProgress.findMany({ where: { studentId, completedAt: { not: null } }, select: { bestStars: true, lesson: { select: { unit: { select: { areaCode: true, level: true } } } } } }),
      this.lessonTotals(),
      this.academic.history(studentId),
      this.prisma.attempt.findMany({ where: { studentId }, orderBy: { createdAt: 'desc' }, take: 8, select: { createdAt: true, correct: true, total: true, stars: true, lesson: { select: { title: true, unit: { select: { areaCode: true } } } } } }),
    ]);

    const acc = new Map<string, { c: number; t: number; n: number }>();
    for (const a of attempts) {
      const code = a.lesson.unit.areaCode;
      const cur = acc.get(code) ?? { c: 0, t: 0, n: 0 };
      acc.set(code, { c: cur.c + a.correct, t: cur.t + a.total, n: cur.n + 1 });
    }
    const perArea = areas.map((area) => {
      const done = progress.filter((p) => p.lesson.unit.areaCode === area.code && p.lesson.unit.level === level);
      const total = level ? totals.byLevelArea.get(`${level}|${area.code}`) ?? 0 : 0;
      const a = acc.get(area.code);
      const accuracy = a && a.t > 0 ? a.c / a.t : null;
      return {
        code: area.code, name: area.name, color: area.color, completed: done.length, total,
        stars: done.reduce((s, p) => s + p.bestStars, 0),
        accuracy: accuracy === null ? null : Math.round(accuracy * 100),
        needsReinforcement: !!a && a.n >= MIN_ATTEMPTS && accuracy !== null && accuracy < WEAK_ACCURACY,
      };
    }).filter((a) => a.total > 0);

    const secondsByDay = new Map(usage.map((u) => [u.day, u.seconds]));
    const completed = perArea.reduce((s, a) => s + a.completed, 0);
    const total = perArea.reduce((s, a) => s + a.total, 0);
    return {
      student: { id: studentId, displayName: student.displayName, avatar: student.avatar, level, parallel: student.classroom?.parallel, schoolYear: student.classroom?.schoolYear.name },
      xp: stats?.xp ?? 0, streak: stats?.streak ?? 0, bestStreak: stats?.bestStreak ?? 0,
      badges: badges.map((b) => b.badge),
      levelProgress: { completed, total, percent: pct(completed, total) },
      areas: perArea,
      reinforce: perArea.filter((a) => a.needsReinforcement).map((a) => a.code),
      minutesLast7Days: days.slice(7).map((day) => ({ day, minutes: Math.round((secondsByDay.get(day) ?? 0) / 60) })),
      minutesLast14Days: days.map((day) => ({ day, minutes: Math.round((secondsByDay.get(day) ?? 0) / 60) })),
      recentLessons: recent.map((r) => ({ title: r.lesson.title, area: r.lesson.unit.areaCode, correct: r.correct, total: r.total, stars: r.stars, at: r.createdAt })),
      history,
    };
  }

  /** Analítica de un aula: avance, precisión y alertas por estudiante, y desempeño por materia. */
  async classroomReport(actor: Actor, classroomId: string) {
    await this.policy.assertCanViewClassroom(actor, classroomId);
    const [classroom, rules, totals] = await Promise.all([
      this.prisma.classroom.findUnique({
        where: { id: classroomId },
        include: { schoolYear: { select: { name: true } }, teachers: { include: { teacher: { select: { displayName: true } } } } },
      }),
      this.academic.setting('rules'),
      this.lessonTotals(),
    ]);
    if (!classroom) throw new NotFoundException();
    const levelTotal = totals.byLevel.get(classroom.level) ?? 0;

    const rows = await this.prisma.$queryRaw<{ id: string; name: string; avatar: string; xp: number; streak: number; done: bigint; acc: number | null; mins: bigint | null; last: Date | null }[]>`
      SELECT u.id, u."displayName" AS name, u.avatar, COALESCE(s.xp, 0) AS xp, COALESCE(s.streak, 0) AS streak,
        (SELECT COUNT(*) FROM "LessonProgress" lp JOIN "Lesson" l ON l.id = lp."lessonId" JOIN "Unit" un ON un.id = l."unitId"
           WHERE lp."studentId" = u.id AND lp."completedAt" IS NOT NULL AND un.level = ${classroom.level}::"LevelCode") AS done,
        (SELECT SUM(a.correct)::float / NULLIF(SUM(a.total), 0) FROM "Attempt" a WHERE a."studentId" = u.id AND a."createdAt" > now() - interval '30 days') AS acc,
        (SELECT SUM(a."durationSec") / 60 FROM "Attempt" a WHERE a."studentId" = u.id AND a."createdAt" > now() - interval '7 days') AS mins,
        (SELECT MAX(a."createdAt") FROM "Attempt" a WHERE a."studentId" = u.id) AS last
      FROM "Enrollment" e JOIN "User" u ON u.id = e."studentId" LEFT JOIN "StudentStats" s ON s."studentId" = u.id
      WHERE e."classroomId" = ${classroomId} AND e.status = 'ACTIVE' AND u.active
      ORDER BY u."displayName"`;

    const inactiveBefore = Date.now() - rules.atRiskInactiveDays * 86_400_000;
    const students = rows.map((r) => {
      const accuracy = r.acc === null ? null : Math.round(r.acc * 100);
      const inactive = !r.last || r.last.getTime() < inactiveBefore;
      const lowAccuracy = accuracy !== null && accuracy < rules.atRiskAccuracy;
      return {
        id: r.id, name: r.name, avatar: r.avatar, xp: r.xp, streak: r.streak,
        completed: num(r.done), percent: pct(num(r.done), levelTotal) ?? 0, accuracy,
        minutes7d: num(r.mins), lastActive: r.last,
        risk: inactive ? 'inactivo' : lowAccuracy ? 'precisión baja' : null,
      };
    });

    const areaRows = await this.prisma.$queryRaw<{ code: string; name: string; color: string; acc: number | null; n: bigint }[]>`
      SELECT ar.code, ar.name, ar.color, SUM(a.correct)::float / NULLIF(SUM(a.total), 0) AS acc, COUNT(a.id) AS n
      FROM "Area" ar JOIN "Unit" un ON un."areaCode" = ar.code AND un.level = ${classroom.level}::"LevelCode"
      JOIN "Lesson" l ON l."unitId" = un.id
      LEFT JOIN "Attempt" a ON a."lessonId" = l.id AND a."studentId" IN (SELECT "studentId" FROM "Enrollment" WHERE "classroomId" = ${classroomId} AND status = 'ACTIVE')
      GROUP BY ar.code, ar.name, ar.color ORDER BY ar.code`;

    const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
    return {
      classroom: { id: classroom.id, level: classroom.level, parallel: classroom.parallel, schoolYear: classroom.schoolYear.name, shift: classroom.shift },
      teachers: classroom.teachers.map((t) => ({ name: t.teacher.displayName, role: t.role, areaCode: t.areaCode || null })),
      summary: {
        students: students.length,
        avgPercent: avg(students.map((s) => s.percent)),
        avgAccuracy: avg(students.filter((s) => s.accuracy !== null).map((s) => s.accuracy!)),
        minutes7d: students.reduce((s, x) => s + x.minutes7d, 0),
        atRisk: students.filter((s) => s.risk).length,
      },
      areas: areaRows.map((a) => ({ code: a.code, name: a.name, color: a.color, accuracy: a.acc === null ? null : Math.round(a.acc * 100), attempts: num(a.n) })),
      students,
    };
  }

  async overview() {
    const year = await this.academic.currentYear();
    const [roles, enrolled, totals] = await Promise.all([
      this.prisma.user.groupBy({ by: ['role'], where: { active: true }, _count: true }),
      this.prisma.enrollment.count({ where: { schoolYearId: year?.id ?? '', status: 'ACTIVE' } }),
      this.lessonTotals(),
    ]);

    const [week, daily, byLevel, byArea, hardest, top, inactive, badgeCount] = await Promise.all([
      this.prisma.$queryRaw<{ active: bigint; attempts: bigint; mins: bigint | null; stars: number | null; acc: number | null }[]>`
        SELECT COUNT(DISTINCT "studentId") AS active, COUNT(*) AS attempts, SUM("durationSec")/60 AS mins, AVG(stars)::float AS stars,
          SUM(correct)::float / NULLIF(SUM(total), 0) AS acc FROM "Attempt" WHERE "createdAt" > now() - interval '7 days'`,
      this.prisma.$queryRaw<{ day: string; students: bigint; lessons: bigint; mins: bigint | null }[]>`
        SELECT ${DAY_SQL} AS day, COUNT(DISTINCT a."studentId") AS students, COUNT(*) AS lessons, SUM(a."durationSec")/60 AS mins
        FROM "Attempt" a WHERE a."createdAt" > now() - interval '14 days' GROUP BY 1 ORDER BY 1`,
      this.prisma.$queryRaw<{ level: string; students: bigint; done: bigint; acc: number | null }[]>`
        SELECT c.level::text AS level, COUNT(DISTINCT e."studentId") AS students,
          (SELECT COUNT(*) FROM "LessonProgress" lp JOIN "Lesson" l ON l.id = lp."lessonId" JOIN "Unit" un ON un.id = l."unitId"
             WHERE lp."completedAt" IS NOT NULL AND un.level = c.level AND lp."studentId" IN (SELECT e2."studentId" FROM "Enrollment" e2 JOIN "Classroom" c2 ON c2.id = e2."classroomId" WHERE c2.level = c.level AND e2."schoolYearId" = ${year?.id ?? ''} AND e2.status = 'ACTIVE')) AS done,
          (SELECT SUM(a.correct)::float / NULLIF(SUM(a.total), 0) FROM "Attempt" a JOIN "Lesson" l ON l.id = a."lessonId" JOIN "Unit" un ON un.id = l."unitId"
             WHERE un.level = c.level AND a."createdAt" > now() - interval '30 days') AS acc
        FROM "Classroom" c JOIN "Enrollment" e ON e."classroomId" = c.id AND e.status = 'ACTIVE'
        WHERE c."schoolYearId" = ${year?.id ?? ''} GROUP BY c.level ORDER BY c.level`,
      this.prisma.$queryRaw<{ code: string; name: string; color: string; acc: number | null; n: bigint }[]>`
        SELECT ar.code, ar.name, ar.color, SUM(a.correct)::float / NULLIF(SUM(a.total), 0) AS acc, COUNT(*) AS n
        FROM "Attempt" a JOIN "Lesson" l ON l.id = a."lessonId" JOIN "Unit" un ON un.id = l."unitId" JOIN "Area" ar ON ar.code = un."areaCode"
        WHERE a."createdAt" > now() - interval '30 days' GROUP BY 1, 2, 3 ORDER BY 1`,
      this.prisma.$queryRaw<{ id: string; title: string; level: string; area: string; acc: number; n: bigint }[]>`
        SELECT l.id, l.title, un.level::text AS level, un."areaCode" AS area, SUM(a.correct)::float / SUM(a.total) AS acc, COUNT(*) AS n
        FROM "Attempt" a JOIN "Lesson" l ON l.id = a."lessonId" JOIN "Unit" un ON un.id = l."unitId"
        GROUP BY 1, 2, 3, 4 HAVING COUNT(*) >= 5 ORDER BY acc ASC LIMIT 5`,
      this.prisma.$queryRaw<{ id: string; name: string; xp: number; level: string | null }[]>`
        SELECT u.id, u."displayName" AS name, s.xp, c.level::text AS level FROM "StudentStats" s JOIN "User" u ON u.id = s."studentId" AND u.active
        LEFT JOIN "Classroom" c ON c.id = u."classroomId" ORDER BY s.xp DESC LIMIT 5`,
      this.prisma.$queryRaw<{ n: bigint }[]>`
        SELECT COUNT(*) AS n FROM "User" u WHERE u.role = 'STUDENT' AND u.active AND u."classroomId" IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM "Attempt" a WHERE a."studentId" = u.id AND a."createdAt" > now() - interval '7 days')`,
      this.prisma.studentBadge.count(),
    ]);

    const w = week[0];
    return {
      schoolYear: year ? { id: year.id, name: year.name } : null,
      usersByRole: Object.fromEntries(roles.map((r) => [r.role, r._count])),
      enrolled,
      activeStudents7d: num(w?.active), attempts7d: num(w?.attempts), minutes7d: num(w?.mins),
      avgStars7d: w?.stars ? Number(w.stars.toFixed(2)) : null,
      accuracy7d: w?.acc ? Math.round(w.acc * 100) : null,
      inactiveStudents7d: num(inactive[0]?.n),
      badgesAwarded: badgeCount,
      daily: daily.map((d) => ({ day: d.day, students: num(d.students), lessons: num(d.lessons), minutes: num(d.mins) })),
      byLevel: byLevel.map((l) => ({
        level: l.level, students: num(l.students),
        completion: pct(num(l.done), num(l.students) * (totals.byLevel.get(l.level) ?? 0)) ?? 0,
        accuracy: l.acc === null ? null : Math.round(l.acc * 100),
      })),
      byArea: byArea.map((a) => ({ code: a.code, name: a.name, color: a.color, accuracy: a.acc === null ? null : Math.round(a.acc * 100), attempts: num(a.n) })),
      hardestLessons: hardest.map((h) => ({ id: h.id, title: h.title, level: h.level, area: h.area, accuracy: Math.round(h.acc * 100), attempts: num(h.n) })),
      topStudents: top,
    };
  }

  /** Panel del docente: sus aulas con indicadores resumidos. */
  async teacherOverview(actor: Actor) {
    const mine = await this.academic.teacherClassrooms(actor.id);
    const current = mine.filter((c) => c.isCurrentYear);
    const reports = await Promise.all(current.map((c) => this.classroomReport(actor, c.id)));
    return current.map((c, i) => ({ ...c, summary: reports[i].summary }));
  }
}
