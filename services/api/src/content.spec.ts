import { AREAS, LEVEL_CODES, buildCurriculum } from '../prisma/content/build';

describe('currículo', () => {
  const units = buildCurriculum();
  const lessons = units.flatMap((u) => u.lessons.map((l) => ({ ...l, level: u.level, area: u.areaCode })));

  it('todos los niveles tienen lecciones en todas las áreas', () => {
    for (const level of LEVEL_CODES) {
      for (const area of AREAS) {
        const n = lessons.filter((l) => l.level === level && l.area === area.code).length;
        expect({ level, area: area.code, ok: n >= 6 }).toEqual({ level, area: area.code, ok: true });
      }
    }
  });

  it('cada lección tiene al menos 4 actividades y los ids son únicos', () => {
    expect(lessons.every((l) => l.activities.length >= 4)).toBe(true);
    const ids = lessons.flatMap((l) => [l.id, ...l.activities.map((a) => a.id)]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('las preguntas de elección tienen respuesta entre sus opciones', () => {
    for (const a of lessons.flatMap((l) => l.activities).filter((x) => x.type === 'choose')) {
      const c = a.config as { options: { id: string }[]; answer: string };
      expect(c.options.map((o) => o.id)).toContain(c.answer);
      expect(new Set(c.options.map((o) => o.id)).size).toBe(c.options.length);
    }
  });

  it('el contenido es determinista', () => {
    expect(JSON.stringify(buildCurriculum())).toBe(JSON.stringify(units));
  });
});
