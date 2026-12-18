import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AccessPolicy } from '../common/access-policy';
import { Actor } from '../common/auth.types';
import { CurriculumService } from '../curriculum/curriculum.service';
import { advanceStreak, earnedBadges, ecuadorDay, starsFor, xpFor } from './gamification';
import { SubmitAttemptDto } from './progress.dto';

@Injectable()
export class ProgressService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: AccessPolicy,
    private readonly curriculum: CurriculumService,
  ) {}

  async submit(actor: Actor, dto: SubmitAttemptDto) {
    if (actor.role !== 'STUDENT') throw new ForbiddenException();
    const studentId = actor.id;

    if (dto.clientId) {
      const prior = await this.prisma.attempt.findUnique({ where: { clientId: dto.clientId } });
      if (prior) return { duplicate: true, stars: prior.stars, xpGained: 0, newBadges: [] as string[], streak: null };
    }

    const lesson = await this.prisma.lesson.findUnique({ where: { id: dto.lessonId }, include: { _count: { select: { activities: true } } } });
    if (!lesson) throw new NotFoundException('Lección no existe');
    if (dto.total !== lesson._count.activities || dto.correct > dto.total) throw new BadRequestException('Resultado inconsistente con la lección');
    if (!(await this.curriculum.isUnlocked(studentId, lesson.id))) throw new ConflictException('Lección bloqueada');

    const stars = starsFor(dto.correct, dto.total);
    const today = ecuadorDay();
    const seconds = Math.min(dto.durationSec, 1800);

    return this.prisma.$transaction(async (tx) => {
      await tx.attempt.create({ data: { studentId, lessonId: lesson.id, correct: dto.correct, total: dto.total, stars, durationSec: seconds, clientId: dto.clientId } });

      const before = await tx.lessonProgress.findUnique({ where: { studentId_lessonId: { studentId, lessonId: lesson.id } } });
      const firstCompletion = !before?.completedAt;
      await tx.lessonProgress.upsert({
        where: { studentId_lessonId: { studentId, lessonId: lesson.id } },
        create: { studentId, lessonId: lesson.id, bestStars: stars, attempts: 1, completedAt: new Date() },
        update: { bestStars: Math.max(before?.bestStars ?? 0, stars), attempts: { increment: 1 }, completedAt: before?.completedAt ?? new Date() },
      });

      const stats = (await tx.studentStats.findUnique({ where: { studentId } })) ?? (await tx.studentStats.create({ data: { studentId } }));
      const streak = advanceStreak(stats, today);
      const xpGained = xpFor(stars, firstCompletion);
      await tx.studentStats.update({ where: { studentId }, data: { xp: { increment: xpGained }, ...streak } });

      await tx.usageDay.upsert({
        where: { studentId_day: { studentId, day: today } },
        create: { studentId, day: today, seconds },
        update: { seconds: { increment: seconds } },
      });

      const [completedLessons, starAgg, owned] = await Promise.all([
        tx.lessonProgress.count({ where: { studentId, completedAt: { not: null } } }),
        tx.lessonProgress.aggregate({ where: { studentId }, _sum: { bestStars: true } }),
        tx.studentBadge.findMany({ where: { studentId }, select: { badge: true } }),
      ]);
      const newBadges = earnedBadges(
        { completedLessons, totalStars: starAgg._sum.bestStars ?? 0, streak: streak.streak, lastStars: stars },
        new Set(owned.map((b) => b.badge)),
      );
      if (newBadges.length) await tx.studentBadge.createMany({ data: newBadges.map((badge) => ({ studentId, badge })) });

      return { duplicate: false, stars, xpGained, newBadges, streak: streak.streak };
    });
  }

  async me(studentId: string) {
    const [user, stats, badges, today] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: studentId }, select: { dailyLimitMinutes: true, displayName: true, avatar: true } }),
      this.prisma.studentStats.findUnique({ where: { studentId } }),
      this.prisma.studentBadge.findMany({ where: { studentId }, select: { badge: true, earnedAt: true } }),
      this.prisma.usageDay.findUnique({ where: { studentId_day: { studentId, day: ecuadorDay() } } }),
    ]);
    return {
      displayName: user.displayName,
      avatar: user.avatar,
      xp: stats?.xp ?? 0,
      streak: stats?.streak ?? 0,
      freezes: stats?.freezes ?? 0,
      badges,
      todaySeconds: today?.seconds ?? 0,
      dailyLimitMinutes: user.dailyLimitMinutes,
    };
  }

  async setDailyLimit(actor: Actor, studentId: string, minutes: number | null) {
    if (actor.role !== 'GUARDIAN' && actor.role !== 'ADMIN') throw new ForbiddenException();
    await this.policy.assertCanViewStudent(actor, studentId);
    await this.prisma.user.update({ where: { id: studentId }, data: { dailyLimitMinutes: minutes } });
  }
}
