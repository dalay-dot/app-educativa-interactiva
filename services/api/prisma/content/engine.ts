/** Tipos y utilidades para construir contenido curricular de forma determinista. */

export type ActivityType = 'choose' | 'order' | 'match' | 'sort' | 'say' | 'trace';

export interface Option { id: string; label?: string; emoji?: string }

export interface Activity {
  type: ActivityType;
  config: Record<string, unknown>;
}

export type Rng = () => number;

export function seeded(seed: string): Rng {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const int = (r: Rng, min: number, max: number) => min + Math.floor(r() * (max - min + 1));
export const pick = <T>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];

export function shuffle<T>(r: Rng, xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const sample = <T>(r: Rng, xs: readonly T[], n: number): T[] => shuffle(r, xs).slice(0, n);

/** Pregunta de elección única; mezcla las opciones y garantiza que no haya duplicados. */
export function choose(
  r: Rng,
  prompt: string,
  correct: string,
  wrong: string[],
  extra: Record<string, unknown> = {},
): Activity {
  const distractors = [...new Set(wrong.filter((w) => w !== correct))].slice(0, 3);
  const options: Option[] = shuffle(r, [correct, ...distractors]).map((label) => ({ id: label, label }));
  return { type: 'choose', config: { prompt, options, answer: correct, ...extra } };
}

export function chooseEmoji(
  r: Rng,
  prompt: string,
  correct: { id: string; emoji: string },
  wrong: { id: string; emoji: string }[],
  extra: Record<string, unknown> = {},
): Activity {
  const opts = shuffle(r, [correct, ...wrong.filter((w) => w.id !== correct.id).slice(0, 2)]);
  return {
    type: 'choose',
    config: { prompt, options: opts.map((o) => ({ id: o.id, emoji: o.emoji })), answer: correct.id, ...extra },
  };
}

export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
