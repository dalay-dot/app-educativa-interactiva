/**
 * Crea el primer administrador. Uso (en el servidor):
 *   ADMIN_USERNAME=coordinacion ADMIN_NAME="Coordinación" npm run bootstrap:admin
 * La contraseña se genera aleatoria y se imprime UNA sola vez; debe cambiarse al primer ingreso.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { generatePassword, hashPassword } from '../src/common/passwords';

async function main() {
  const username = process.env.ADMIN_USERNAME;
  const displayName = process.env.ADMIN_NAME ?? 'Administración';
  if (!username || !/^[a-z0-9._-]{3,40}$/.test(username)) throw new Error('ADMIN_USERNAME inválido');

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  if (await prisma.user.findUnique({ where: { username } })) throw new Error('Ese usuario ya existe');
  const password = generatePassword(14);
  await prisma.user.create({ data: { role: 'ADMIN', username, displayName, passwordHash: await hashPassword(password), mustChangePassword: true } });
  console.log(`Administrador creado.\n  usuario:    ${username}\n  contraseña: ${password}\n(Guárdala ahora; no se vuelve a mostrar.)`);
  await prisma.$disconnect();
}

main().catch((e) => { console.error(e.message); process.exit(1); });
