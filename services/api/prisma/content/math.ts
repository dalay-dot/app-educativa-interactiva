import { Activity, Rng, choose, int, pick, shuffle } from './engine';

type Gen = (r: Rng) => Activity;
const nums = (r: Rng, correct: number, spread = 3, min = 0) => {
  const set = new Set<number>();
  while (set.size < 3) {
    const v = correct + int(r, -spread, spread);
    if (v !== correct && v >= min) set.add(v);
  }
  return [...set].map(String);
};
const FRUITS = ['🍎', '🍌', '🍓', '⭐', '🐟', '🌸', '🐝', '🍊'];

export const countObjects = (max: number): Gen => (r) => {
  const n = int(r, 1, max);
  const e = pick(r, FRUITS);
  return choose(r, '¿Cuántos hay?', String(n), nums(r, n, 2, 0).concat([String(n + 3)]), { visual: Array(n).fill(e).join(' '), speak: '¿Cuántos hay?' });
};

export const moreOrLess: Gen = (r) => {
  const a = int(r, 1, 9);
  let b = int(r, 1, 9);
  if (b === a) b = a + 1;
  const ea = pick(r, FRUITS), eb = pick(r, FRUITS.filter((x) => x !== ea));
  const more = a > b ? 'izquierda' : 'derecha';
  return choose(r, '¿Dónde hay más?', more, ['izquierda', 'derecha'], { visual: `${Array(a).fill(ea).join('')}   |   ${Array(b).fill(eb).join('')}`, speak: '¿Dónde hay más?' });
};

export const numberOrder = (max: number, len = 4): Gen => (r) => {
  const start = int(r, 1, max - len + 1);
  const seq = Array.from({ length: len }, (_, i) => String(start + i));
  return { type: 'order', config: { prompt: 'Ordena los números de menor a mayor', items: shuffle(r, seq), answer: seq, speak: 'Ordena de menor a mayor' } };
};

export const nextNumber = (max: number): Gen => (r) => {
  const n = int(r, 1, max - 1);
  return choose(r, `¿Qué número va después del ${n}?`, String(n + 1), nums(r, n + 1, 3, 0), { speak: `¿Qué número va después del ${n}?` });
};

export const pattern: Gen = (r) => {
  const [a, b] = shuffle(r, ['🔴', '🔵', '🟡', '🟢']).slice(0, 2);
  const seq = [a, b, a, b, a];
  return { type: 'choose', config: { prompt: '¿Qué sigue en el patrón?', visual: seq.join(' ') + ' ?', options: [a, b].map((o) => ({ id: o, emoji: o })), answer: b, speak: '¿Qué sigue en el patrón?' } };
};

export const addVisual = (max: number): Gen => (r) => {
  const a = int(r, 1, max - 1), b = int(r, 1, max - a);
  const e = pick(r, FRUITS);
  return choose(r, `${a} + ${b} = ?`, String(a + b), nums(r, a + b, 2, 0), { visual: `${Array(a).fill(e).join('')} ➕ ${Array(b).fill(e).join('')}`, speak: `${a} más ${b}` });
};

export const subVisual = (max: number): Gen => (r) => {
  const a = int(r, 2, max), b = int(r, 1, a - 1);
  const e = pick(r, FRUITS);
  return choose(r, `${a} − ${b} = ?`, String(a - b), nums(r, a - b, 2, 0), { visual: `${Array(a).fill(e).join('')}`, speak: `${a} menos ${b}` });
};

export const addition = (min: number, max: number): Gen => (r) => {
  const a = int(r, min, max), b = int(r, min, max);
  return choose(r, `${a} + ${b} = ?`, String(a + b), nums(r, a + b, 10), { speak: `${a} más ${b}` });
};

export const subtraction = (max: number): Gen => (r) => {
  const a = int(r, Math.floor(max / 3), max), b = int(r, 1, a);
  return choose(r, `${a} − ${b} = ?`, String(a - b), nums(r, a - b, 10), { speak: `${a} menos ${b}` });
};

export const placeValue: Gen = (r) => {
  const t = int(r, 1, 9), u = int(r, 0, 9);
  return choose(r, `En el número ${t * 10 + u}, ¿cuántas decenas hay?`, String(t), nums(r, t, 3, 0), { speak: `¿Cuántas decenas hay en ${t * 10 + u}?` });
};

export const compareNumbers = (max: number): Gen => (r) => {
  const a = int(r, 1, max);
  let b = int(r, 1, max);
  if (a === b) b = a + 1;
  return choose(r, `${a} ○ ${b}`, a > b ? '>' : '<', ['>', '<', '='], { speak: 'Compara los números' });
};

export const timesTable = (tables: number[]): Gen => (r) => {
  const a = pick(r, tables), b = int(r, 1, 10);
  return choose(r, `${a} × ${b} = ?`, String(a * b), nums(r, a * b, 6), { speak: `${a} por ${b}` });
};

export const groupsOf: Gen = (r) => {
  const g = int(r, 2, 5), n = int(r, 2, 5);
  return choose(r, `${g} grupos de ${n} 🍎 son...`, String(g * n), nums(r, g * n, 4, 1), { visual: Array(g).fill(Array(n).fill('🍎').join('')).join('  '), speak: `${g} grupos de ${n}` });
};

export const division = (max: number): Gen => (r) => {
  const b = int(r, 2, max), q = int(r, 2, 10);
  return choose(r, `${b * q} ÷ ${b} = ?`, String(q), nums(r, q, 4, 1), { speak: `${b * q} dividido ${b}` });
};

export const sharing: Gen = (r) => {
  const kids = int(r, 2, 5), each = int(r, 2, 6);
  return choose(r, `Repartes ${kids * each} 🍪 entre ${kids} amigos. ¿Cuántas recibe cada uno?`, String(each), nums(r, each, 3, 1), { speak: 'Reparte en partes iguales' });
};

export const multiDigit: Gen = (r) => {
  const a = int(r, 12, 99), b = int(r, 2, 9);
  return choose(r, `${a} × ${b} = ?`, String(a * b), nums(r, a * b, 20), { speak: `${a} por ${b}` });
};

export const fractionVisual: Gen = (r) => {
  const den = pick(r, [2, 3, 4, 5, 6, 8]);
  const num = int(r, 1, den - 1);
  const bar = Array.from({ length: den }, (_, i) => (i < num ? '🟩' : '⬜')).join('');
  const fr = (n: number, d: number) => `${n}/${d}`;
  return choose(r, '¿Qué fracción está pintada?', fr(num, den), [fr(den - num, den), fr(num, den + 1), fr(num + 1, den)].filter((x) => x !== fr(num, den)), { visual: bar, speak: '¿Qué fracción está pintada?' });
};

export const fractionAdd: Gen = (r) => {
  const den = pick(r, [4, 5, 6, 8, 10]);
  const a = int(r, 1, den - 2), b = int(r, 1, den - a - 1);
  const f = (n: number) => `${n}/${den}`;
  return choose(r, `${f(a)} + ${f(b)} = ?`, f(a + b), [f(a + b + 1), f(Math.max(1, a + b - 1)), `${a + b}/${den * 2}`], { speak: 'Suma las fracciones' });
};

export const decimals: Gen = (r) => {
  const a = int(r, 1, 9) / 10 + int(r, 0, 9), b = int(r, 1, 9) / 10;
  const sum = Math.round((a + b) * 10) / 10;
  return choose(r, `${a.toFixed(1)} + ${b.toFixed(1)} = ?`, sum.toFixed(1), [(sum + 0.1).toFixed(1), (sum - 0.1).toFixed(1), (sum + 1).toFixed(1)], { speak: 'Suma los decimales' });
};

export const percentOf: Gen = (r) => {
  const p = pick(r, [10, 20, 25, 50]), base = pick(r, [40, 80, 100, 200]);
  return choose(r, `¿Cuánto es el ${p}% de ${base}?`, String((base * p) / 100), [String((base * p) / 100 + 10), String((base * p) / 100 - 5), String(base / 2 + 5)], { speak: 'Calcula el porcentaje' });
};

export const perimeter: Gen = (r) => {
  const w = int(r, 2, 12), h = int(r, 2, 12);
  return choose(r, `Un rectángulo mide ${w} cm de ancho y ${h} cm de alto. ¿Cuál es su perímetro?`, String(2 * (w + h)), nums(r, 2 * (w + h), 6, 1), { speak: 'Calcula el perímetro' });
};

export const area: Gen = (r) => {
  const w = int(r, 2, 12), h = int(r, 2, 12);
  return choose(r, `¿Cuál es el área de un rectángulo de ${w} cm por ${h} cm?`, String(w * h), nums(r, w * h, 8, 1), { speak: 'Calcula el área' });
};

export const negatives: Gen = (r) => {
  const a = int(r, -9, 9), b = int(r, -9, 9);
  return choose(r, `${a} + (${b}) = ?`, String(a + b), nums(r, a + b, 4, -30), { speak: 'Suma números enteros' });
};

export const linearEquation: Gen = (r) => {
  const x = int(r, 1, 12), a = int(r, 2, 9), b = int(r, 1, 20);
  return choose(r, `Si ${a}x + ${b} = ${a * x + b}, ¿cuánto vale x?`, String(x), nums(r, x, 4, 0), { speak: 'Resuelve la ecuación' });
};

export const proportion: Gen = (r) => {
  const unit = int(r, 2, 9), n = int(r, 3, 8), m = int(r, 9, 15);
  return choose(r, `${n} cuadernos cuestan $${n * unit}. ¿Cuánto cuestan ${m}?`, `$${m * unit}`, [`$${m * unit + unit}`, `$${m * unit - unit}`, `$${n * unit + m}`], { speak: 'Resuelve la proporción' });
};

export const mean: Gen = (r) => {
  const k = int(r, 3, 5), avg = int(r, 4, 12);
  const arr = Array.from({ length: k - 1 }, () => int(r, avg - 3, avg + 3));
  arr.push(avg * k - arr.reduce((a, b) => a + b, 0));
  return choose(r, `¿Cuál es el promedio de ${arr.join(', ')}?`, String(avg), nums(r, avg, 3, 0), { speak: 'Calcula el promedio' });
};

export const roundNumber: Gen = (r) => {
  const n = int(r, 101, 989);
  const rounded = Math.round(n / 10) * 10;
  return choose(r, `Redondea ${n} a la decena más cercana`, String(rounded), [String(rounded + 10), String(rounded - 10), String(Math.round(n / 100) * 100)], { speak: 'Redondea el número' });
};

export const clockHour: Gen = (r) => {
  const h = int(r, 1, 12);
  return choose(r, `Son las ${h}:00. ¿Dónde apunta la manecilla corta?`, String(h), nums(r, h, 2, 1).map((x) => String(Math.min(12, Number(x)))), { visual: '🕒', speak: `Son las ${h} en punto` });
};
