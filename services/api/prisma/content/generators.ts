import { Activity, Rng, choose, chooseEmoji, int, norm, pick, sample, shuffle } from './engine';
import { WORDS, Word, WordCat, wordsOf } from './words';

type Gen = (r: Rng, level: number) => Activity;

const asEmoji = (w: Word) => ({ id: w.es, emoji: w.e });
const pairsCount = (level: number) => (level <= 1 ? 2 : level <= 4 ? 3 : 4);

// ───────── Lenguaje ─────────
export const vowelSound: Gen = (r) => {
  const pool = WORDS.filter((w) => 'aeou'.includes(norm(w.es)[0]));
  const w = pick(r, pool);
  const vowels = ['A', 'E', 'O', 'U'];
  return choose(r, `¿Con qué vocal empieza ${w.es}?`, norm(w.es)[0].toUpperCase(), vowels, { speak: w.es, visual: w.e });
};

export const initialLetter: Gen = (r) => {
  const w = pick(r, WORDS.filter((x) => norm(x.es).length > 2));
  const letter = norm(w.es)[0].toUpperCase();
  const others = shuffle(r, 'MPSLTNCBDGRFV'.split('').filter((l) => l !== letter));
  return choose(r, `¿Con qué letra empieza ${w.es}?`, letter, others, { speak: w.es, visual: w.e });
};

export const listenPick: Gen = (r, level) => {
  const w = pick(r, WORDS);
  const wrong = sample(r, WORDS.filter((x) => x.es !== w.es), level <= 2 ? 1 : 2).map(asEmoji);
  return chooseEmoji(r, 'Escucha y toca la imagen correcta', asEmoji(w), wrong, { speak: w.es, autoSpeak: true });
};

export const syllableCount: Gen = (r) => {
  const w = pick(r, WORDS);
  return choose(r, `¿Cuántas sílabas tiene ${w.es}?`, String(w.syl.length), ['1', '2', '3', '4'], { speak: w.es, visual: w.e, hint: w.syl.join(' - ') });
};

export const orderSyllables: Gen = (r) => {
  const w = pick(r, WORDS.filter((x) => x.syl.length >= 2));
  return { type: 'order', config: { prompt: `Ordena las sílabas para formar la palabra`, speak: w.es, visual: w.e, items: shuffle(r, w.syl), answer: w.syl } };
};

export const missingSyllable: Gen = (r) => {
  const w = pick(r, WORDS.filter((x) => x.syl.length >= 2));
  const i = int(r, 0, w.syl.length - 1);
  const shown = w.syl.map((s, k) => (k === i ? '__' : s)).join('');
  const distractors = sample(r, WORDS.flatMap((x) => x.syl).filter((s) => s !== w.syl[i]), 3);
  return choose(r, `Completa la palabra: ${shown}`, w.syl[i], distractors, { speak: w.es, visual: w.e });
};

export const matchEmojiWord: Gen = (r, level) => {
  const ws = sample(r, WORDS, pairsCount(level));
  return { type: 'match', config: { prompt: 'Une cada dibujo con su palabra', pairs: ws.map((w) => ({ id: w.es, left: { emoji: w.e }, right: { label: w.es } })) } };
};

export const sortByCategory = (a: WordCat, b: WordCat, title: string): Gen => (r, level) => {
  const n = level <= 2 ? 4 : 6;
  const items = shuffle(r, [...sample(r, wordsOf(a), n / 2), ...sample(r, wordsOf(b), n / 2)]);
  return { type: 'sort', config: { prompt: title, bins: [{ id: a, label: a }, { id: b, label: b }], items: items.map((w) => ({ id: w.es, emoji: w.e, label: w.es, bin: w.cat })) } };
};

const PLURALS: [string, string][] = [['gato', 'gatos'], ['flor', 'flores'], ['lápiz', 'lápices'], ['árbol', 'árboles'], ['pez', 'peces'], ['mano', 'manos'], ['reloj', 'relojes'], ['luz', 'luces'], ['canción', 'canciones'], ['papel', 'papeles']];
export const pluralOf: Gen = (r) => {
  const [s, p] = pick(r, PLURALS);
  return choose(r, `¿Cuál es el plural de "${s}"?`, p, [s + 'z', s + 'es', s + 's', p + 'x'].filter((x) => x !== p), { speak: s });
};

export const traceVowel: Gen = (r) => ({ type: 'trace', config: { prompt: 'Sigue la línea con tu dedo', glyph: pick(r, ['A', 'E', 'I', 'O', 'U']), speak: 'Sigue la línea con tu dedo' } });
export const traceLetter: Gen = (r) => ({ type: 'trace', config: { prompt: 'Dibuja la letra', glyph: pick(r, ['M', 'P', 'S', 'L', 'T', 'N']), speak: 'Dibuja la letra' } });
export const traceNumber: Gen = (r, level) => ({ type: 'trace', config: { prompt: 'Dibuja el número', glyph: String(int(r, 1, level === 0 ? 5 : 9)), speak: 'Dibuja el número' } });

export const sayWord: Gen = (r) => {
  const w = pick(r, WORDS);
  return { type: 'say', config: { prompt: 'Mira y di la palabra en voz alta', target: w.es, visual: w.e, lang: 'es-EC', speak: w.es } };
};

// ───────── Inglés ─────────
export const enListen: Gen = (r, level) => {
  const w = pick(r, WORDS);
  const wrong = sample(r, WORDS.filter((x) => x.es !== w.es), level <= 2 ? 1 : 2).map(asEmoji);
  return chooseEmoji(r, 'Listen and tap', asEmoji(w), wrong, { speak: w.en, lang: 'en-US', autoSpeak: true });
};
export const enMatch: Gen = (r, level) => {
  const ws = sample(r, WORDS, pairsCount(level));
  return { type: 'match', config: { prompt: 'Match the picture with the word', lang: 'en-US', pairs: ws.map((w) => ({ id: w.en, left: { emoji: w.e }, right: { label: w.en } })) } };
};
export const enSay: Gen = (r) => {
  const w = pick(r, WORDS);
  return { type: 'say', config: { prompt: 'Say it in English', target: w.en, visual: w.e, lang: 'en-US', speak: w.en } };
};
export const enSpell: Gen = (r) => {
  const w = pick(r, WORDS.filter((x) => /^[a-z]{3,5}$/.test(x.en)));
  return { type: 'order', config: { prompt: 'Spell the word', speak: w.en, lang: 'en-US', visual: w.e, items: shuffle(r, w.en.split('')), answer: w.en.split('') } };
};
export const enTranslate: Gen = (r) => {
  const w = pick(r, WORDS);
  return choose(r, `¿Cómo se dice "${w.es}" en inglés?`, w.en, sample(r, WORDS.filter((x) => x.en !== w.en), 3).map((x) => x.en), { speak: w.es, visual: w.e });
};

// ───────── Ciencias, sociedad y arte (basados en vocabulario) ─────────
export const whoAmI: Gen = (r) => {
  const w = pick(r, wordsOf('animal'));
  const habitat: Record<string, string> = { pez: 'el agua', ballena: 'el mar', tortuga: 'el agua y la tierra', rana: 'el agua y la tierra', abeja: 'el aire', mariposa: 'el aire' };
  const answer = habitat[w.es] ?? 'la tierra';
  return choose(r, `¿Dónde vive el/la ${w.es}?`, answer, ['el agua', 'el mar', 'el aire', 'la tierra'], { visual: w.e, speak: w.es });
};

export const jobWhat: Gen = (r) => {
  const jobs: [string, string, string][] = [['médico', '🧑‍⚕️', 'cura a los enfermos'], ['maestra', '🧑‍🏫', 'enseña en la escuela'], ['bombero', '🧑‍🚒', 'apaga incendios'], ['cocinero', '🧑‍🍳', 'prepara comida'], ['agricultor', '🧑‍🌾', 'cultiva la tierra'], ['astronauta', '🧑‍🚀', 'viaja al espacio']];
  const [name, emoji, does] = pick(r, jobs);
  return choose(r, `¿Qué hace el/la ${name}?`, does, jobs.map((j) => j[2]), { visual: emoji, speak: `¿Qué hace el ${name}?` });
};

export const familyMatch: Gen = (r) => {
  const ws = sample(r, wordsOf('familia'), 3);
  return { type: 'match', config: { prompt: 'Une cada persona de la familia', pairs: ws.map((w) => ({ id: w.es, left: { emoji: w.e }, right: { label: w.es } })) } };
};

export const colorMix: Gen = (r) => {
  const mixes: [string, string, string, string][] = [['🔴', '🟡', '🟠', 'naranja'], ['🔵', '🟡', '🟢', 'verde'], ['🔴', '🔵', '🟣', 'morado']];
  const [a, b, , name] = pick(r, mixes);
  return choose(r, `${a} + ${b} = ¿qué color?`, name, ['naranja', 'verde', 'morado', 'café'], { speak: 'Mezcla los colores' });
};

export const emotionName: Gen = (r) => {
  const es: [string, string][] = [['😀', 'alegre'], ['😢', 'triste'], ['😠', 'enojado'], ['😮', 'sorprendido']];
  const [e, name] = pick(r, es);
  return choose(r, '¿Cómo se siente?', name, es.map((x) => x[1]), { visual: e, speak: '¿Cómo se siente?' });
};

export const rhythm: Gen = (r, level) => {
  const unit = pick(r, [['👏', '👏', '🦶'], ['🦶', '👏'], ['👏', '🦶', '🦶']]);
  const reps = level <= 3 ? 2 : 3;
  const seq = Array.from({ length: reps }, () => unit).flat();
  const next = unit[seq.length % unit.length];
  const options = ['👏', '🦶', '🙌'];
  return { type: 'choose', config: { prompt: 'Sigue el ritmo: ¿qué viene después?', visual: seq.join(' '), options: options.map((o) => ({ id: o, emoji: o })), answer: next, speak: 'Sigue el ritmo' } };
};

export const movementSays: Gen = (r) => {
  const moves: [string, string][] = [['salta', '🤸'], ['aplaude', '👏'], ['camina', '🚶'], ['corre', '🏃'], ['baila', '💃']];
  const [verb, emoji] = pick(r, moves);
  const wrong = sample(r, moves.filter((m) => m[0] !== verb), 2);
  return { type: 'choose', config: { prompt: `Simón dice: ¡${verb}!`, options: shuffle(r, [[verb, emoji], ...wrong]).map(([id, e]) => ({ id, emoji: e })), answer: verb, speak: `Simón dice: ${verb}` } };
};

export const shapeName: Gen = (r) => {
  const s: [string, string][] = [['🔴', 'círculo'], ['🟦', 'cuadrado'], ['🔺', 'triángulo'], ['⭐', 'estrella']];
  const [e, name] = pick(r, s);
  return choose(r, '¿Qué figura es?', name, s.map((x) => x[1]), { visual: e, speak: '¿Qué figura es?' });
};
