import { advanceStreak, earnedBadges, ecuadorDay, starsFor, xpFor } from './gamification';

describe('gamification', () => {
  it('siempre da al menos una estrella', () => {
    expect(starsFor(0, 5)).toBe(1);
    expect(starsFor(4, 5)).toBe(2);
    expect(starsFor(5, 5)).toBe(3);
    expect(starsFor(0, 0)).toBe(1);
  });

  it('premia la primera vez', () => {
    expect(xpFor(3, true)).toBe(35);
    expect(xpFor(3, false)).toBe(25);
  });

  it('usa el día de Ecuador (UTC-5)', () => {
    expect(ecuadorDay(new Date('2026-12-17T03:00:00Z'))).toBe('2026-12-16');
    expect(ecuadorDay(new Date('2026-12-17T05:00:00Z'))).toBe('2026-12-17');
  });

  describe('racha', () => {
    const base = { streak: 3, bestStreak: 3, lastActiveDay: '2026-12-10', freezes: 1 };
    it('suma si fue ayer', () => expect(advanceStreak(base, '2026-12-11').streak).toBe(4));
    it('no cambia el mismo día', () => expect(advanceStreak(base, '2026-12-10')).toEqual(base));
    it('usa un comodín si se perdió un día', () => {
      const r = advanceStreak(base, '2026-12-12');
      expect(r.streak).toBe(4);
      expect(r.freezes).toBe(0);
    });
    it('reinicia sin comodín', () => expect(advanceStreak({ ...base, freezes: 0 }, '2026-12-12').streak).toBe(1));
    it('reinicia tras varios días', () => expect(advanceStreak(base, '2026-12-20').streak).toBe(1));
    it('recupera comodín cada 7 días', () => {
      const r = advanceStreak({ streak: 6, bestStreak: 6, lastActiveDay: '2026-12-10', freezes: 0 }, '2026-12-11');
      expect(r.freezes).toBe(1);
      expect(r.bestStreak).toBe(7);
    });
  });

  it('no repite insignias', () => {
    const ctx = { completedLessons: 1, totalStars: 3, streak: 1, lastStars: 3 };
    expect(earnedBadges(ctx, new Set()).sort()).toEqual(['first_lesson', 'three_stars']);
    expect(earnedBadges(ctx, new Set(['first_lesson']))).toEqual(['three_stars']);
  });
});
