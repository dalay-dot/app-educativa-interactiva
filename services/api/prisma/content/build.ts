import { Activity, Rng, seeded } from './engine';
import { FACTS, Fact } from './facts';
import * as G from './generators';
import * as M from './math';
import * as H from './generators2';
import { choose } from './engine';

export const LEVEL_CODES = ['INICIAL_1', 'INICIAL_2', 'INICIAL_3', 'EGB_1', 'EGB_2', 'EGB_3', 'EGB_4', 'EGB_5', 'EGB_6', 'EGB_7'] as const;
export const LEVEL_NAMES = ['Inicial 1', 'Inicial 2', 'Inicial 3', '1.º de EGB', '2.º de EGB', '3.º de EGB', '4.º de EGB', '5.º de EGB', '6.º de EGB', '7.º de EGB'];

export const AREAS = [
  { code: 'LENG', name: 'Lenguaje y Palabras', color: '#E2574C', icon: 'book', units: ['Sonidos y letras', 'Palabras y frases'] },
  { code: 'MATE', name: 'Matemática', color: '#2F6FDE', icon: 'calculator', units: ['Números y operaciones', 'Formas, medidas y problemas'] },
  { code: 'CIEN', name: 'Ciencias Naturales', color: '#2BB673', icon: 'leaf', units: ['Seres vivos', 'Nuestro planeta y la materia'] },
  { code: 'SOCI', name: 'Estudios Sociales y Valores', color: '#F29E1F', icon: 'globe', units: ['Yo y mi comunidad', 'Ecuador y el mundo'] },
  { code: 'ENGL', name: 'Inglés', color: '#8E5BD9', icon: 'chat', units: ['Words and sounds', 'Phrases and grammar'] },
  { code: 'ARTE', name: 'Arte, Cultura y Movimiento', color: '#E8559A', icon: 'palette', units: ['Colores y sonidos', 'Cuerpo y movimiento'] },
] as const;

type Gen = (r: Rng, level: number) => Activity;
const sortAO = G.sortByCategory('animal', 'objeto', '¿Es un animal o un objeto?');
const sortAF = G.sortByCategory('animal', 'fruta', 'Clasifica: ¿animal o fruta?');

/** Generadores por área y nivel. Vacío = el área se alimenta solo del banco redactado a mano. */
const RECIPES: Record<string, Gen[][]> = {
  LENG: [
    [G.vowelSound, G.listenPick, G.traceVowel, G.matchEmojiWord, G.sayWord],
    [G.initialLetter, G.listenPick, G.traceLetter, G.matchEmojiWord, G.sayWord],
    [G.initialLetter, G.syllableCount, G.listenPick, G.matchEmojiWord, G.sayWord],
    [G.orderSyllables, G.missingSyllable, G.syllableCount, G.matchEmojiWord, G.initialLetter],
    [G.orderSyllables, G.missingSyllable, G.pluralOf, G.matchEmojiWord, G.syllableCount],
    [G.pluralOf, G.orderSyllables, H.sentenceOrder, H.synonym, H.antonym],
    [H.accentType, H.synonym, H.antonym, H.sentenceOrder, H.verbConj, G.pluralOf],
    [H.accentType, H.verbConj, H.synonym, H.antonym, H.sentenceOrder],
    [H.accentType, H.verbConj, H.synonym, H.antonym, H.sentenceOrder],
    [H.verbConj, H.accentType, H.synonym, H.antonym, H.sentenceOrder],
  ],
  MATE: [
    [M.countObjects(5), M.moreOrLess, M.pattern, G.traceNumber, G.shapeName],
    [M.countObjects(10), M.numberOrder(10), M.nextNumber(10), M.moreOrLess, M.pattern],
    [M.countObjects(20), M.addVisual(5), M.subVisual(5), M.nextNumber(20), M.compareNumbers(20)],
    [M.addVisual(10), M.subVisual(10), M.addition(1, 10), M.subtraction(20), M.placeValue, M.compareNumbers(99)],
    [M.addition(10, 50), M.subtraction(99), M.groupsOf, M.clockHour, M.compareNumbers(999), M.placeValue],
    [M.timesTable([2, 3, 4, 5]), M.sharing, M.addition(100, 500), M.subtraction(999), M.fractionVisual],
    [M.timesTable([2, 3, 4, 5, 6, 7, 8, 9, 10]), M.multiDigit, M.division(10), M.fractionVisual, M.perimeter, M.roundNumber],
    [M.multiDigit, M.division(12), M.fractionAdd, M.decimals, M.area, M.roundNumber],
    [M.fractionAdd, M.percentOf, M.decimals, M.negatives, M.area, M.division(12)],
    [M.linearEquation, M.negatives, M.proportion, M.mean, M.percentOf, M.fractionAdd],
  ],
  CIEN: [
    [G.whoAmI, sortAF, G.listenPick, G.matchEmojiWord],
    [G.whoAmI, sortAF, G.listenPick, G.matchEmojiWord],
    [G.whoAmI, sortAO, G.matchEmojiWord, sortAF],
    [G.whoAmI, sortAO, G.matchEmojiWord],
    [G.whoAmI, sortAO],
    [G.whoAmI, H.statesOf, H.planetOrder, H.animalClass],
    [H.animalClass, H.planetOrder, H.statesOf, H.organSystem],
    [H.organSystem, H.animalClass, H.planetOrder, H.statesOf],
    [H.organSystem, H.animalClass, H.planetOrder, H.statesOf],
    [H.organSystem, H.animalClass, H.planetOrder, H.statesOf],
  ],
  SOCI: [
    [G.familyMatch, G.jobWhat, G.emotionName],
    [G.familyMatch, G.jobWhat, G.emotionName],
    [G.jobWhat, G.familyMatch, G.emotionName],
    [G.jobWhat, G.familyMatch],
    [G.jobWhat, G.familyMatch],
    [H.capitals, H.provinces, G.jobWhat],
    [H.provinces, H.capitals],
    [H.capitals, H.provinces],
    [H.capitals, H.provinces],
    [H.capitals, H.provinces],
  ],
  ENGL: [
    [G.enListen, G.enSay, G.enMatch],
    [G.enListen, G.enSay, G.enMatch],
    [G.enListen, G.enMatch, G.enSay, G.enTranslate],
    [G.enListen, G.enMatch, G.enTranslate, G.enSpell],
    [G.enTranslate, G.enSpell, G.enListen],
    [G.enTranslate, G.enSpell, H.enBe, H.enOpposite],
    [H.enBe, H.enIrregular, H.enOpposite, G.enTranslate, G.enSpell],
    [H.enBe, H.enIrregular, H.enOpposite, G.enTranslate],
    [H.enIrregular, H.enBe, H.enOpposite, G.enTranslate],
    [H.enIrregular, H.enBe, H.enOpposite, G.enTranslate],
  ],
  ARTE: [
    [G.colorMix, G.shapeName, G.rhythm, G.movementSays, G.emotionName],
    [G.colorMix, G.shapeName, G.rhythm, G.movementSays, G.emotionName],
    [G.colorMix, G.shapeName, G.rhythm, G.movementSays, G.emotionName],
    [G.colorMix, G.rhythm, G.movementSays, G.shapeName],
    [G.colorMix, G.rhythm, G.movementSays],
    [H.instrumentFamily, H.warmCold, H.healthySort, G.colorMix, G.rhythm],
    [H.instrumentFamily, H.warmCold, H.culturalEcuador, H.healthySort],
    [H.instrumentFamily, H.culturalEcuador, H.healthySort, H.warmCold],
    [H.culturalEcuador, H.instrumentFamily, H.healthySort, H.warmCold],
    [H.culturalEcuador, H.instrumentFamily, H.healthySort, H.warmCold],
  ],
};

const LESSON_NAMES = ['Calentamos motores', 'Manos a la obra', 'Reto del día', 'Pequeño desafío', 'Gran aventura', 'Maestro del tema'];

export interface LessonOut { id: string; order: number; title: string; objective: string; activities: { id: string; order: number; type: string; config: Record<string, unknown> }[] }
export interface UnitOut { id: string; level: string; areaCode: string; order: number; title: string; summary: string; lessons: LessonOut[] }

const factActivity = (r: Rng, f: Fact): Activity => choose(r, f[0], f[1], f.slice(2));

function lessonActivities(areaCode: string, levelIdx: number, lessonIdx: number, lessonId: string): Activity[] {
  const recipes = RECIPES[areaCode][levelIdx];
  const facts = FACTS[areaCode]?.[levelIdx] ?? [];
  const r = seeded(lessonId);
  const out: Activity[] = [];
  const prompts = new Set<string>();
  const add = (a: Activity) => {
    const key = String(a.config.prompt) + JSON.stringify(a.config.visual ?? '');
    if (prompts.has(key)) return false;
    prompts.add(key);
    out.push(a);
    return true;
  };

  if (facts[lessonIdx]) add(factActivity(r, facts[lessonIdx] as Fact));
  let guard = 0;
  while (out.length < 5 && recipes.length && guard++ < 60) {
    add(recipes[(out.length + guard) % recipes.length](r, levelIdx));
  }
  return out;
}

/** Áreas sin generadores: se agrupan las preguntas redactadas en lecciones cortas de 3. */
function factOnlyLessons(areaCode: string, levelIdx: number, base: string) {
  const facts = (FACTS[areaCode]?.[levelIdx] ?? []) as Fact[];
  const lessons: Activity[][] = [];
  for (let i = 0; i < facts.length; i += 3) {
    const r = seeded(`${base}.chunk${i}`);
    lessons.push(facts.slice(i, i + 3).map((f) => factActivity(r, f)));
  }
  if (lessons.length > 1 && lessons[lessons.length - 1].length < 3) {
    const last = lessons.pop()!;
    lessons[lessons.length - 1].push(...last);
  }
  return lessons;
}

export function buildCurriculum(): UnitOut[] {
  const units: UnitOut[] = [];
  LEVEL_CODES.forEach((level, levelIdx) => {
    for (const area of AREAS) {
      const base = `${level}.${area.code}`;
      const hasGen = RECIPES[area.code][levelIdx].length > 0;
      const lessonActs: Activity[][] = hasGen
        ? Array.from({ length: 6 }, (_, i) => lessonActivities(area.code, levelIdx, i, `${base}.l${i}`))
        : factOnlyLessons(area.code, levelIdx, base);
      const perUnit = hasGen ? 3 : Math.max(2, Math.ceil(lessonActs.length / 2));

      for (let u = 0; u * perUnit < lessonActs.length; u++) {
        const unitId = `${base}.u${u + 1}`;
        const chunk = lessonActs.slice(u * perUnit, (u + 1) * perUnit);
        units.push({
          id: unitId, level, areaCode: area.code, order: u + 1,
          title: area.units[Math.min(u, 1)],
          summary: `${area.name} para ${LEVEL_NAMES[levelIdx]}`,
          lessons: chunk.map((acts, i) => {
            const lessonId = `${unitId}.l${i + 1}`;
            return {
              id: lessonId, order: i + 1,
              title: LESSON_NAMES[(u * perUnit + i) % LESSON_NAMES.length],
              objective: `${area.units[Math.min(u, 1)]} · ${LEVEL_NAMES[levelIdx]}`,
              activities: acts.map((a, k) => ({ id: `${lessonId}.a${k + 1}`, order: k + 1, type: a.type, config: a.config })),
            };
          }),
        });
      }
    }
  });
  return units;
}
