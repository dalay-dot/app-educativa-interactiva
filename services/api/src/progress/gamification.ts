/** Reglas de gamificación puras (sin base de datos) para poder probarlas y reutilizarlas. */

export const LEVELS = ['INICIAL_1', 'INICIAL_2', 'INICIAL_3', 'EGB_1', 'EGB_2', 'EGB_3', 'EGB_4', 'EGB_5', 'EGB_6', 'EGB_7'] as const;
export const levelIndex = (code: string) => LEVELS.indexOf(code as (typeof LEVELS)[number]);

/** Completar una lección siempre da al menos 1 estrella: el error no se castiga. */
export function starsFor(correct: number, total: number): 1 | 2 | 3 {
  if (total <= 0) return 1;
  const ratio = correct / total;
  if (ratio >= 0.9) return 3;
  if (ratio >= 0.65) return 2;
  return 1;
}

export const xpFor = (stars: number, firstCompletion: boolean) => 10 + stars * 5 + (firstCompletion ? 10 : 0);

/** Día calendario en Ecuador continental (UTC-5, sin horario de verano). */
export function ecuadorDay(date: Date = new Date()): string {
  return new Date(date.getTime() - 5 * 3_600_000).toISOString().slice(0, 10);
}

const dayDiff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export interface StreakState { streak: number; bestStreak: number; lastActiveDay: string | null; freezes: number }

/** Racha con "perdón": un día perdido se cubre con un comodín en lugar de borrar el progreso. */
export function advanceStreak(state: StreakState, today: string): StreakState {
  if (state.lastActiveDay === today) return state;
  let { streak, freezes } = state;
  const gap = state.lastActiveDay ? dayDiff(state.lastActiveDay, today) : null;

  if (gap === 1) streak += 1;
  else if (gap === 2 && freezes > 0) { streak += 1; freezes -= 1; }
  else streak = 1;

  if (streak > 0 && streak % 7 === 0) freezes = Math.min(2, freezes + 1);
  return { streak, bestStreak: Math.max(state.bestStreak, streak), lastActiveDay: today, freezes };
}

export interface BadgeContext { completedLessons: number; totalStars: number; streak: number; lastStars: number }

export const BADGES: Record<string, (c: BadgeContext) => boolean> = {
  first_lesson: (c) => c.completedLessons >= 1,
  lessons_10: (c) => c.completedLessons >= 10,
  lessons_50: (c) => c.completedLessons >= 50,
  three_stars: (c) => c.lastStars === 3,
  star_collector: (c) => c.totalStars >= 30,
  streak_3: (c) => c.streak >= 3,
  streak_7: (c) => c.streak >= 7,
  streak_30: (c) => c.streak >= 30,
};

export const earnedBadges = (ctx: BadgeContext, already: Set<string>) =>
  Object.entries(BADGES).filter(([key, rule]) => !already.has(key) && rule(ctx)).map(([key]) => key);
