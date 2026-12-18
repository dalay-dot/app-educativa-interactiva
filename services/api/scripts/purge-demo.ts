/**
 * Elimina los datos de demostración (usuarios marcados isDemo, sus matrículas, progreso y asignaciones)
 * y luego las aulas y años lectivos que queden vacíos. Los datos reales no se tocan.
 *   node dist/scripts/purge-demo.js
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

export async function purgeDemo(prisma: PrismaClient) {
  const users = await prisma.user.deleteMany({ where: { isDemo: true } });
  const classrooms = await prisma.classroom.deleteMany({ where: { enrollments: { none: {} }, teachers: { none: {} } } });
  const years = await prisma.schoolYear.deleteMany({ where: { classrooms: { none: {} }, isCurrent: false } });
  return { users: users.count, classrooms: classrooms.count, years: years.count };
}

if (require.main === module) {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  purgeDemo(prisma).then((r) => { console.log('Demo eliminada:', r); return prisma.$disconnect(); }).catch((e) => { console.error(e); process.exit(1); });
}
