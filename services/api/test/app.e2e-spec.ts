import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { hashPassword } from '../src/common/passwords';

const tag = Date.now().toString(36);
const u = (n: string) => `${n}${tag}`.slice(0, 40);

describe('Wamuna API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  const ids: Record<string, string> = {};

  const login = (username: string, password: string) => request(app.getHttpServer()).post('/v1/auth/login').send({ username, password });
  const authed = (token: string) => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('v1', { exclude: ['health/live', 'health/ready'] });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.user.create({ data: { role: 'ADMIN', username: u('admin'), displayName: 'Admin Test', passwordHash: await hashPassword('Admin-Test-123') } });
    adminToken = (await login(u('admin'), 'Admin-Test-123').expect(200)).body.accessToken;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { username: { endsWith: tag } } });
    await prisma.classroom.deleteMany({ where: { schoolYear: '2099-2100' } });
    await app.close();
  });

  it('rechaza peticiones sin token y expone salud pública', async () => {
    await request(app.getHttpServer()).get('/v1/users').expect(401);
    await request(app.getHttpServer()).get('/health/ready').expect(200);
  });

  it('el administrador crea aula, estudiante y representante', async () => {
    const room = await request(app.getHttpServer()).post('/v1/classrooms').set(authed(adminToken)).send({ level: 'EGB_1', parallel: 'A', schoolYear: '2099-2100' }).expect(201);
    ids.room = room.body.id;

    const student = await request(app.getHttpServer()).post('/v1/users').set(authed(adminToken)).send({ role: 'STUDENT', username: u('nino'), displayName: 'Niño Prueba', classroomId: ids.room }).expect(201);
    ids.student = student.body.id;
    ids.studentPass = student.body.initialPassword;
    expect(student.body.initialPassword).toHaveLength(8);
    expect(student.body.passwordHash).toBeUndefined();

    const other = await request(app.getHttpServer()).post('/v1/users').set(authed(adminToken)).send({ role: 'STUDENT', username: u('otro'), displayName: 'Otro', classroomId: ids.room }).expect(201);
    ids.other = other.body.id;

    const guardian = await request(app.getHttpServer()).post('/v1/users').set(authed(adminToken)).send({ role: 'GUARDIAN', username: u('madre'), displayName: 'Madre Prueba', password: 'Madre-Test-123' }).expect(201);
    ids.guardian = guardian.body.id;
    await request(app.getHttpServer()).post('/v1/guardian-links').set(authed(adminToken)).send({ guardianId: ids.guardian, studentId: ids.student }).expect(204);
  });

  it('valida entradas y rechaza campos desconocidos', async () => {
    await request(app.getHttpServer()).post('/v1/users').set(authed(adminToken)).send({ role: 'ADMIN', username: 'X', displayName: 'a' }).expect(400);
    await request(app.getHttpServer()).post('/v1/auth/login').send({ username: 'abc', password: 'xxxx', extra: 1 }).expect(400);
  });

  it('aplica RBAC por rol', async () => {
    const st = (await login(u('nino'), ids.studentPass).expect(200)).body.accessToken;
    await request(app.getHttpServer()).get('/v1/users').set(authed(st)).expect(403);
    await request(app.getHttpServer()).get('/v1/reports/overview').set(authed(st)).expect(403);
    await request(app.getHttpServer()).get(`/v1/reports/students/${ids.other}`).set(authed(st)).expect(403);
    await request(app.getHttpServer()).get(`/v1/reports/students/${ids.student}`).set(authed(st)).expect(200);

    const g = (await login(u('madre'), 'Madre-Test-123').expect(200)).body.accessToken;
    await request(app.getHttpServer()).get(`/v1/reports/students/${ids.student}`).set(authed(g)).expect(200);
    await request(app.getHttpServer()).get(`/v1/reports/students/${ids.other}`).set(authed(g)).expect(403);
    await request(app.getHttpServer()).post('/v1/users').set(authed(g)).send({}).expect(403);
  });

  it('recorre una lección: desbloqueo, recompensas e idempotencia', async () => {
    const tok = (await login(u('nino'), ids.studentPass).expect(200)).body.accessToken;
    const map = (await request(app.getHttpServer()).get('/v1/curriculum/map').set(authed(tok)).expect(200)).body;
    expect(map.level).toBe('EGB_1');
    const area = map.areas.find((a: { code: string }) => a.code === 'MATE');
    const [first, second] = area.units[0].lessons;
    expect(first.state).toBe('available');
    expect(second.state).toBe('locked');

    await request(app.getHttpServer()).get(`/v1/curriculum/lessons/${second.id}`).set(authed(tok)).expect(409);
    const lesson = (await request(app.getHttpServer()).get(`/v1/curriculum/lessons/${first.id}`).set(authed(tok)).expect(200)).body;
    expect(lesson.activities.length).toBeGreaterThanOrEqual(3);

    const clientId = randomUUID();
    const body = { lessonId: first.id, correct: lesson.activities.length, total: lesson.activities.length, durationSec: 90, clientId };
    const r1 = await request(app.getHttpServer()).post('/v1/progress/attempts').set(authed(tok)).send(body).expect(201);
    expect(r1.body.stars).toBe(3);
    expect(r1.body.newBadges).toEqual(expect.arrayContaining(['first_lesson', 'three_stars']));
    expect(r1.body.streak).toBe(1);

    const r2 = await request(app.getHttpServer()).post('/v1/progress/attempts').set(authed(tok)).send(body).expect(201);
    expect(r2.body.duplicate).toBe(true);

    await request(app.getHttpServer()).post('/v1/progress/attempts').set(authed(tok)).send({ ...body, clientId: undefined, correct: 99, total: lesson.activities.length }).expect(400);
    const map2 = (await request(app.getHttpServer()).get('/v1/curriculum/map').set(authed(tok)).expect(200)).body;
    expect(map2.areas.find((a: { code: string }) => a.code === 'MATE').units[0].lessons[1].state).toBe('available');

    const me = (await request(app.getHttpServer()).get('/v1/progress/me').set(authed(tok)).expect(200)).body;
    expect(me.xp).toBe(35);
    expect(me.todaySeconds).toBe(90);
  });

  it('un estudiante no puede entrar a niveles superiores al suyo', async () => {
    const tok = (await login(u('nino'), ids.studentPass).expect(200)).body.accessToken;
    await request(app.getHttpServer()).get('/v1/curriculum/map?level=EGB_5').set(authed(tok)).expect(409);
  });

  it('rota el refresh token y detecta su reutilización', async () => {
    const first = (await login(u('nino'), ids.studentPass).expect(200)).body;
    const rotated = (await request(app.getHttpServer()).post('/v1/auth/refresh').send({ refreshToken: first.refreshToken }).expect(200)).body;
    expect(rotated.refreshToken).not.toBe(first.refreshToken);
    await request(app.getHttpServer()).post('/v1/auth/refresh').send({ refreshToken: first.refreshToken }).expect(401);
    await request(app.getHttpServer()).post('/v1/auth/refresh').send({ refreshToken: rotated.refreshToken }).expect(401);
  });

  it('bloquea temporalmente tras 5 intentos fallidos', async () => {
    for (let i = 0; i < 5; i++) await login(u('otro'), 'incorrecta').expect(401);
    await login(u('otro'), ids.studentPass ?? 'x').expect(401);
    const row = await prisma.user.findUnique({ where: { username: u('otro') } });
    expect(row?.lockedUntil).not.toBeNull();
  });

  it('la desactivación revoca el acceso', async () => {
    const tokens = (await login(u('madre'), 'Madre-Test-123').expect(200)).body;
    await request(app.getHttpServer()).patch(`/v1/users/${ids.guardian}`).set(authed(adminToken)).send({ active: false }).expect(200);
    await request(app.getHttpServer()).post('/v1/auth/refresh').send({ refreshToken: tokens.refreshToken }).expect(401);
    await login(u('madre'), 'Madre-Test-123').expect(401);
  });
});
