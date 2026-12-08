/**
 * Creates or resets an admin login.
 *   pnpm --filter api admin:create owner@rerabody.com 'a-long-password'
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

async function main() {
  const [email, password] = process.argv.slice(2);
  if (!email || !password) {
    console.error('Usage: pnpm --filter api admin:create <email> <password>');
    process.exit(1);
  }
  if (password.length < 12) {
    console.error('Use a password of at least 12 characters.');
    process.exit(1);
  }
  const prisma = new PrismaClient();
  const passwordHash = await bcrypt.hash(password, 12);
  const normalized = email.trim().toLowerCase();
  await prisma.adminUser.upsert({
    where: { email: normalized },
    update: { passwordHash },
    create: { email: normalized, passwordHash },
  });
  await prisma.$disconnect();
  console.log(`Admin login ready for ${normalized}`);
}

void main();
