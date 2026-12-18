import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { AREAS, buildCurriculum } from './content/build';

async function main() {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const units = buildCurriculum();

  for (const a of AREAS) {
    await prisma.area.upsert({ where: { code: a.code }, update: { name: a.name, color: a.color, icon: a.icon }, create: { code: a.code, name: a.name, color: a.color, icon: a.icon } });
  }

  let lessons = 0, activities = 0;
  for (const u of units) {
    await prisma.unit.upsert({
      where: { id: u.id },
      update: { title: u.title, summary: u.summary, order: u.order },
      create: { id: u.id, level: u.level as never, areaCode: u.areaCode, order: u.order, title: u.title, summary: u.summary },
    });
    for (const l of u.lessons) {
      await prisma.lesson.upsert({
        where: { id: l.id },
        update: { title: l.title, objective: l.objective, order: l.order },
        create: { id: l.id, unitId: u.id, order: l.order, title: l.title, objective: l.objective },
      });
      await prisma.activity.deleteMany({ where: { lessonId: l.id } });
      await prisma.activity.createMany({ data: l.activities.map((a) => ({ id: a.id, lessonId: l.id, order: a.order, type: a.type, config: a.config as never })) });
      lessons++;
      activities += l.activities.length;
    }
  }
  console.log(`Contenido cargado: ${units.length} unidades, ${lessons} lecciones, ${activities} actividades`);
  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
