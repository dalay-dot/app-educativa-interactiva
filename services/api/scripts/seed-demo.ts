/**
 * Carga datos de demostración realistas: años lectivos, aulas, docentes, familias, estudiantes con
 * histórico y progreso coherente. Todo queda marcado isDemo para poder retirarlo (purge-demo).
 *   node dist/scripts/seed-demo.js            (falla si ya hay demo)
 *   DEMO_RESET=1 node dist/scripts/seed-demo.js   (la reemplaza)
 * Imprime las credenciales generadas en formato CSV entre marcadores; no se guardan en claro.
 */
import 'dotenv/config';
import { randomUUID } from 'crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { LevelCode, Prisma, PrismaClient } from '../src/generated/prisma/client';
import { generatePassword, hashPassword } from '../src/common/passwords';
import { advanceStreak, earnedBadges, ecuadorDay, LEVELS, starsFor, xpFor } from '../src/progress/gamification';
import { seeded } from '../prisma/content/engine';
import { purgeDemo } from './purge-demo';
import { BOYS, FATHERS, GIRLS, MIDDLE_BOYS, MIDDLE_GIRLS, MOTHERS, SPECIALISTS, SURNAMES, TUTORS } from './demo/names';

const r = seeded('wamuna-demo-v1');
const rnd = (a: number, b: number) => a + r() * (b - a);
const int = (a: number, b: number) => Math.floor(rnd(a, b + 1));
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
const chunk = <T>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

const AREAS = ['LENG', 'MATE', 'CIEN', 'SOCI', 'ENGL', 'ARTE'];
const PARALLELS = [{ code: 'A', shift: 'MATUTINA' as const }, { code: 'B', shift: 'VESPERTINA' as const }];
const LEVELS_EGB: LevelCode[] = LEVELS.filter((l) => l.startsWith('EGB_'));
// Régimen Costa: el año lectivo arranca a fines de abril.
const YEARS = {
  prev: { name: '2025-2026', startsOn: '2025-04-28', endsOn: '2026-02-06' },
  cur: { name: '2026-2027', startsOn: '2026-04-27', endsOn: '2027-02-05' },
  next: { name: '2027-2028', startsOn: '2027-04-26', endsOn: '2028-02-04' },
};

interface LessonRef { id: string; total: number }
type Curriculum = Map<string, Map<string, LessonRef[]>>; // nivel → área → lecciones en orden

interface Sim {
  attempts: { id: string; studentId: string; lessonId: string; correct: number; total: number; stars: number; durationSec: number; createdAt: Date }[];
  progress: { lessonId: string; bestStars: number; attempts: number; completedAt: Date; updatedAt: Date }[];
  usage: Map<string, number>;
  xp: number;
}

/** Días hábiles (lunes a viernes) dentro del intervalo, como fechas UTC a medianoche. */
function weekdays(from: Date, to: Date) {
  const out: Date[] = [];
  for (let t = from.getTime(); t <= to.getTime(); t += 86_400_000) {
    const d = new Date(t);
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) out.push(d);
  }
  return out;
}

function simulate(studentId: string, level: string, cur: Curriculum, from: Date, to: Date, fraction: number, ability: number, offsets: Record<string, number>, diligence: number): Sim {
  const sim: Sim = { attempts: [], progress: [], usage: new Map(), xp: 0 };
  const byArea = cur.get(level)!;
  const queues = AREAS.map((a) => ({ area: a, lessons: (byArea.get(a) ?? []).slice(0, Math.round((byArea.get(a)?.length ?? 0) * clamp(fraction * rnd(0.8, 1.2), 0, 1))) }));
  // Mezcla las áreas respetando el orden dentro de cada una.
  const seq: { area: string; lesson: LessonRef }[] = [];
  const pending = queues.filter((q) => q.lessons.length);
  while (pending.length) {
    const q = pick(pending);
    seq.push({ area: q.area, lesson: q.lessons.shift()! });
    if (!q.lessons.length) pending.splice(pending.indexOf(q), 1);
  }
  if (!seq.length) return sim;

  const days = weekdays(from, new Date(Math.min(to.getTime(), Date.now() - 86_400_000)));
  const nDays = clamp(Math.ceil(seq.length / (1 + diligence * 2)), 1, days.length);
  const active = Array.from({ length: nDays }, () => days[Math.floor(r() * days.length)]).sort((a, b) => a.getTime() - b.getTime());
  const bests = new Map<string, { best: number; n: number; first: Date; last: Date }>();

  seq.forEach((item, i) => {
    const day = active[Math.min(nDays - 1, Math.floor((i / seq.length) * nDays))];
    const hour = int(8, 17);
    let when = new Date(day.getTime() + (hour + 5) * 3_600_000 + int(0, 59) * 60_000); // hora local UTC-5
    const t = item.lesson.total;
    const p = clamp(ability + (offsets[item.area] ?? 0) + rnd(-0.08, 0.08), 0.2, 0.99);
    let tries = 1;
    for (let k = 0; k < tries; k++) {
      const pk = clamp(p + k * 0.14, 0.2, 0.99);
      let correct = 0;
      for (let j = 0; j < t; j++) if (r() < pk) correct++;
      const stars = starsFor(correct, t);
      const duration = Math.round(t * rnd(12, 28) * (1.35 - ability * 0.5));
      const prev = bests.get(item.lesson.id);
      sim.xp += xpFor(stars, !prev);
      sim.attempts.push({ id: randomUUID(), studentId, lessonId: item.lesson.id, correct, total: t, stars, durationSec: duration, createdAt: when });
      sim.usage.set(ecuadorDay(when), (sim.usage.get(ecuadorDay(when)) ?? 0) + duration);
      bests.set(item.lesson.id, { best: Math.max(prev?.best ?? 0, stars), n: (prev?.n ?? 0) + 1, first: prev?.first ?? when, last: when });
      if (k === 0 && stars === 1 && r() < 0.55) tries = 2; // repite para mejorar
      else if (k === 0 && stars === 2 && r() < 0.15) tries = 2;
      when = new Date(when.getTime() + int(8, 25) * 60_000);
    }
  });

  // Práctica voluntaria: repasa lecciones ya completadas, con más frecuencia en las últimas semanas.
  if (diligence > 0.3) {
    const extra = Math.round(seq.length * rnd(0.6, 2.2) * diligence);
    for (let k = 0; k < extra; k++) {
      const item = pick(seq);
      const b = bests.get(item.lesson.id)!;
      const pool = days.filter((d) => d.getTime() > b.first.getTime());
      if (!pool.length) continue;
      const day = pool[Math.floor((1 - Math.pow(r(), 2.2)) * (pool.length - 1))];
      const when = new Date(day.getTime() + (int(8, 17) + 5) * 3_600_000 + int(0, 59) * 60_000);
      const t = item.lesson.total;
      const p = clamp(ability + (offsets[item.area] ?? 0) + 0.06 + rnd(-0.08, 0.08), 0.2, 0.99);
      let correct = 0;
      for (let j = 0; j < t; j++) if (r() < p) correct++;
      const stars = starsFor(correct, t);
      const duration = Math.round(t * rnd(10, 22) * (1.3 - ability * 0.5));
      sim.xp += xpFor(stars, false);
      sim.attempts.push({ id: randomUUID(), studentId, lessonId: item.lesson.id, correct, total: t, stars, durationSec: duration, createdAt: when });
      sim.usage.set(ecuadorDay(when), (sim.usage.get(ecuadorDay(when)) ?? 0) + duration);
      bests.set(item.lesson.id, { ...b, best: Math.max(b.best, stars), n: b.n + 1, last: when > b.last ? when : b.last });
    }
  }
  // Nada ocurre en el futuro.
  const cap = Date.now() - 20 * 60_000;
  for (const a of sim.attempts) if (a.createdAt.getTime() > cap) a.createdAt = new Date(cap - int(1, 600) * 60_000);
  sim.usage.clear();
  for (const a of sim.attempts) sim.usage.set(ecuadorDay(a.createdAt), (sim.usage.get(ecuadorDay(a.createdAt)) ?? 0) + a.durationSec);
  for (const [lessonId, b] of bests) sim.progress.push({ lessonId, bestStars: b.best, attempts: b.n, completedAt: b.first, updatedAt: b.last });
  return sim;
}

async function main() {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  if (process.env.DEMO_RESET === '1') console.error('Reemplazando demo previa:', await purgeDemo(prisma));
  else if (await prisma.user.count({ where: { isDemo: true } })) throw new Error('Ya hay datos de demostración. Usa DEMO_RESET=1 para reemplazarlos.');

  // Currículo en memoria
  const lessons = await prisma.lesson.findMany({
    select: { id: true, order: true, unit: { select: { level: true, areaCode: true, order: true } }, _count: { select: { activities: true } } },
  });
  if (!lessons.length) throw new Error('Carga primero el currículo (seed-content).');
  const cur: Curriculum = new Map();
  lessons.sort((a, b) => a.unit.order - b.unit.order || a.order - b.order);
  for (const l of lessons) {
    const byArea = cur.get(l.unit.level) ?? new Map<string, LessonRef[]>();
    byArea.set(l.unit.areaCode, [...(byArea.get(l.unit.areaCode) ?? []), { id: l.id, total: l._count.activities }]);
    cur.set(l.unit.level, byArea);
  }

  // Años lectivos y aulas
  const years: Record<string, string> = {};
  for (const [key, y] of Object.entries(YEARS)) {
    const row = await prisma.schoolYear.upsert({
      where: { name: y.name },
      create: { name: y.name, startsOn: new Date(y.startsOn), endsOn: new Date(y.endsOn), status: key === 'prev' ? 'CLOSED' : key === 'cur' ? 'ACTIVE' : 'PLANNED', isCurrent: key === 'cur' },
      update: {},
    });
    years[key] = row.id;
  }
  const classrooms = new Map<string, { id: string; level: LevelCode; parallel: string; year: string }>(); // clave año|nivel|paralelo
  for (const key of ['prev', 'cur'] as const) {
    for (const level of LEVELS_EGB) {
      for (const [i, p] of PARALLELS.entries()) {
        const id = randomUUID();
        await prisma.classroom.create({ data: { id, schoolYearId: years[key], level, parallel: p.code, shift: p.shift, capacity: 35, room: `Aula ${LEVELS_EGB.indexOf(level) * 2 + i + 1}` } });
        classrooms.set(`${key}|${level}|${p.code}`, { id, level, parallel: p.code, year: key });
      }
    }
  }

  const creds: string[] = ['rol,nombre,usuario,contraseña,detalle'];
  const usernames = new Set<string>();
  const username = (base: string) => { let u = strip(base).slice(0, 34), n = 1; const root = u; while (usernames.has(u)) u = `${root}${++n}`; usernames.add(u); return u; };
  const hashes: Promise<void>[] = [];
  const users: Prisma.UserCreateManyInput[] = [];
  const addUser = (role: 'TEACHER' | 'GUARDIAN' | 'STUDENT', displayName: string, uname: string, detail: string, extra: Record<string, unknown> = {}) => {
    const id = randomUUID();
    const pass = generatePassword(role === 'STUDENT' ? 8 : 10);
    hashes.push(hashPassword(pass).then((passwordHash) => { users.push({ id, role, username: uname, displayName, passwordHash, isDemo: true, mustChangePassword: false, ...extra } as Prisma.UserCreateManyInput); }));
    creds.push(`${role === 'TEACHER' ? 'docente' : role === 'GUARDIAN' ? 'representante' : 'estudiante'},"${displayName}",${uname},${pass},"${detail}"`);
    return id;
  };

  // Docentes
  const teacherIds: string[] = [];
  const assignments: { id: string; teacherId: string; classroomId: string; role: 'TUTOR' | 'SUBJECT'; areaCode: string }[] = [];
  const curClasses = [...classrooms.values()].filter((c) => c.year === 'cur').sort((a, b) => LEVELS_EGB.indexOf(a.level) - LEVELS_EGB.indexOf(b.level) || a.parallel.localeCompare(b.parallel));
  TUTORS.forEach((t, i) => {
    const [n1, n2, s1] = t.name.split(' ');
    const id = addUser('TEACHER', `${t.female ? 'Lcda.' : 'Lcdo.'} ${t.name}`, username(`${n1[0]}${t.name.split(' ').slice(-2)[0]}`), `Tutor/a de ${curClasses[i].level.replace('EGB_', '')}.º EGB “${curClasses[i].parallel}”`, { email: `${strip(n1)}.${strip(t.name.split(' ').slice(-2)[0])}@example.com`, avatar: t.female ? 'luna' : 'sol' });
    void n2; void s1;
    teacherIds.push(id);
    assignments.push({ id: randomUUID(), teacherId: id, classroomId: curClasses[i].id, role: 'TUTOR', areaCode: '' });
    for (const area of ['LENG', 'MATE', 'CIEN', 'SOCI']) assignments.push({ id: randomUUID(), teacherId: id, classroomId: curClasses[i].id, role: 'SUBJECT', areaCode: area });
  });
  for (const sp of SPECIALISTS) {
    const parts = sp.name.split(' ');
    const id = addUser('TEACHER', `${sp.female ? 'Lcda.' : 'Lcdo.'} ${sp.name}`, username(`${parts[0][0]}${parts[parts.length - 2]}`), `Docente de ${sp.areas[0] === 'ENGL' ? 'Inglés' : 'Arte y Cultura'}`, { email: `${strip(parts[0])}.${strip(parts[parts.length - 2])}@example.com`, avatar: sp.female ? 'luna' : 'sol' });
    for (const c of curClasses.filter((c) => sp.levels.includes(c.level))) for (const area of sp.areas) assignments.push({ id: randomUUID(), teacherId: id, classroomId: c.id, role: 'SUBJECT', areaCode: area });
  }

  // Familias y estudiantes
  const enrollments: { studentId: string; classroomId: string; schoolYearId: string; status: 'ACTIVE' | 'PROMOTED' | 'REPEATED'; startedAt: Date; endedAt?: Date; lessonsCompleted?: number; avgStars?: number | null; accuracy?: number | null; minutes?: number; note?: string }[] = [];
  const links: { guardianId: string; studentId: string }[] = [];
  const attempts: Sim['attempts'] = [];
  const progressRows: { studentId: string; lessonId: string; bestStars: number; attempts: number; completedAt: Date; updatedAt: Date }[] = [];
  const stats: { studentId: string; xp: number; streak: number; bestStreak: number; lastActiveDay: string | null; freezes: number }[] = [];
  const badges: { studentId: string; badge: string; earnedAt: Date }[] = [];
  const usageRows: { studentId: string; day: string; seconds: number }[] = [];

  const now = new Date();
  const curFrom = new Date(YEARS.cur.startsOn), prevFrom = new Date(YEARS.prev.startsOn), prevTo = new Date(YEARS.prev.endsOn);
  const slots = curClasses.flatMap((c) => Array.from({ length: int(12, 15) }, () => c));
  const shuffled = slots.map((s) => ({ s, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.s);

  let idx = 0;
  while (idx < shuffled.length) {
    const kids = r() < 0.74 ? 1 : r() < 0.88 ? 2 : 3;
    const group = shuffled.slice(idx, idx + kids);
    idx += kids;
    const s1 = pick(SURNAMES), s2 = pick(SURNAMES);
    const mFirst = pick(MOTHERS);
    const mother = `${mFirst} ${s2} ${pick(SURNAMES)}`;
    const guardians = [addUser('GUARDIAN', mother, username(`${strip(mFirst.split(' ')[0])}.${strip(s2)}`), `Madre de ${group.length} estudiante(s)`, { email: `${strip(mFirst.split(' ')[0])}.${strip(s2)}@example.com`, avatar: 'luna' })];
    if (r() < 0.22) {
      const fFirst = pick(FATHERS);
      guardians.push(addUser('GUARDIAN', `${fFirst} ${s1} ${pick(SURNAMES)}`, username(`${strip(fFirst)}.${strip(s1)}`), 'Padre', { avatar: 'sol' }));
    }

    for (const cls of group) {
      const girl = r() < 0.5;
      const first = girl ? pick(GIRLS) : pick(BOYS);
      const middle = r() < 0.55 ? ` ${girl ? pick(MIDDLE_GIRLS) : pick(MIDDLE_BOYS)}` : '';
      const display = `${first}${middle} ${s1} ${s2}`;
      const levelNo = LEVELS_EGB.indexOf(cls.level) + 1;
      const birth = new Date(Date.UTC(2026 - (5 + levelNo) - int(0, 1), int(0, 11), int(1, 28)));
      const id = addUser('STUDENT', display, username(`${strip(first)}.${strip(s1)}`), `${levelNo}.º EGB “${cls.parallel}”`, { avatar: pick(['sol', 'luna', 'cohete', 'ballena', 'tucan', 'jaguar']), birthDate: birth });
      for (const g of guardians) links.push({ guardianId: g, studentId: id });

      // Perfil de aprendizaje
      const ability = clamp(rnd(0.5, 0.97) + (r() < 0.1 ? -0.12 : 0), 0.4, 0.98);
      const diligence = r() < 0.12 ? rnd(0.05, 0.25) : rnd(0.35, 1);
      const offsets: Record<string, number> = Object.fromEntries(AREAS.map((a) => [a, rnd(-0.1, 0.1)]));
      if (r() < 0.3) offsets[pick(AREAS)] -= rnd(0.15, 0.3); // un área que le cuesta
      const isNew = levelNo > 1 && r() < 0.08;
      const repeater = levelNo > 1 && !isNew && r() < 0.05;

      let xp = 0;
      const allDays = new Set<string>();
      const usage = new Map<string, number>();
      const merge = (sim: Sim) => {
        attempts.push(...sim.attempts);
        progressRows.push(...sim.progress.map((p) => ({ studentId: id, ...p })));
        xp += sim.xp;
        for (const a of sim.attempts) allDays.add(ecuadorDay(a.createdAt));
        for (const [d, s] of sim.usage) usage.set(d, (usage.get(d) ?? 0) + s);
      };

      // Año anterior (histórico)
      if (levelNo > 1 && !isNew) {
        const prevLevel = repeater ? cls.level : LEVELS_EGB[levelNo - 2];
        const prevClass = classrooms.get(`prev|${prevLevel}|${cls.parallel}`)!;
        const sim = simulate(id, prevLevel, cur, prevFrom, prevTo, repeater ? rnd(0.5, 0.7) : rnd(0.85, 1), ability, offsets, Math.max(diligence, 0.5));
        merge(sim);
        const total = sim.attempts.reduce((s, a) => s + a.total, 0);
        enrollments.push({
          studentId: id, classroomId: prevClass.id, schoolYearId: years.prev, status: repeater ? 'REPEATED' : 'PROMOTED', startedAt: prevFrom, endedAt: prevTo,
          lessonsCompleted: sim.progress.length,
          avgStars: sim.progress.length ? Number((sim.progress.reduce((s, p) => s + p.bestStars, 0) / sim.progress.length).toFixed(2)) : null,
          accuracy: total ? Number(((sim.attempts.reduce((s, a) => s + a.correct, 0) / total) * 100).toFixed(1)) : null,
          minutes: Math.round(sim.attempts.reduce((s, a) => s + a.durationSec, 0) / 60),
          note: repeater ? 'Repite el año' : undefined,
        });
      }
      enrollments.push({ studentId: id, classroomId: cls.id, schoolYearId: years.cur, status: 'ACTIVE', startedAt: curFrom, note: isNew ? 'Estudiante nuevo (traslado)' : undefined });

      // Año actual (en curso): ~80 % del calendario transcurrido
      const lag = diligence < 0.25 ? int(10, 40) : r() < 0.2 ? int(2, 6) : 0; // algunos llevan días sin entrar
      const end = new Date(now.getTime() - lag * 86_400_000);
      merge(simulate(id, cls.level, cur, curFrom, end, clamp(diligence * rnd(0.7, 1.05), 0.03, 1), ability, offsets, diligence));

      // Racha, insignias y uso diario
      const sorted = [...allDays].sort();
      let st = { streak: 0, bestStreak: 0, lastActiveDay: null as string | null, freezes: 1 };
      for (const d of sorted) st = advanceStreak(st, d);
      const mine = progressRows.filter((p) => p.studentId === id);
      const totalStars = mine.reduce((s, p) => s + p.bestStars, 0);
      const earned = earnedBadges({ completedLessons: mine.length, totalStars, streak: st.bestStreak, lastStars: 3 }, new Set());
      stats.push({ studentId: id, xp, ...st });
      for (const b of earned) badges.push({ studentId: id, badge: b, earnedAt: new Date(now.getTime() - int(1, 120) * 86_400_000) });
      for (const [day, seconds] of usage) usageRows.push({ studentId: id, day, seconds });
    }
  }

  await Promise.all(hashes);
  const db = prisma;
  await db.user.createMany({ data: users });
  await db.guardianLink.createMany({ data: links });
  await db.teacherAssignment.createMany({ data: assignments });
  // El aula actual de cada estudiante se refleja en User.classroomId
  for (const part of chunk(enrollments, 2000)) await db.enrollment.createMany({ data: part });
  const current = enrollments.filter((e) => e.status === 'ACTIVE');
  for (const part of chunk(current, 100)) await Promise.all(part.map((e) => db.user.update({ where: { id: e.studentId }, data: { classroomId: e.classroomId } })));
  for (const part of chunk(attempts, 4000)) await db.attempt.createMany({ data: part });
  // Quien repite el año vuelve a recorrer las mismas lecciones: se conserva un único registro por lección.
  const merged = new Map<string, (typeof progressRows)[number]>();
  for (const p of progressRows) {
    const k = p.studentId + p.lessonId, prev = merged.get(k);
    merged.set(k, prev ? { ...prev, bestStars: Math.max(prev.bestStars, p.bestStars), attempts: prev.attempts + p.attempts, updatedAt: p.updatedAt > prev.updatedAt ? p.updatedAt : prev.updatedAt } : p);
  }
  for (const part of chunk([...merged.values()], 4000)) await db.lessonProgress.createMany({ data: part });
  await db.studentStats.createMany({ data: stats });
  await db.studentBadge.createMany({ data: badges });
  for (const part of chunk(usageRows, 4000)) await db.usageDay.createMany({ data: part });

  console.error(`Demo cargada: ${teacherIds.length + SPECIALISTS.length} docentes, ${links.length} vínculos, ${current.length} estudiantes, ${attempts.length} intentos.`);
  console.log('---CSV---');
  console.log(creds.join('\n'));
  console.log('---FIN---');
  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
