import 'dotenv/config';
import { prisma } from '../lib/prisma';
import bcrypt from 'bcrypt';

async function main() {
  console.log('Seeding admin user...');
  const hash = await bcrypt.hash('password123', 10);
  
  const user = await prisma.user.upsert({
    where: { email: 'admin@sidarsih.com' },
    update: {
      password: hash
    },
    create: {
      email: 'admin@sidarsih.com',
      name: 'Admin SIDARSIH',
      password: hash,
      role: 'SUPER_ADMIN',
    },
  });
  
  console.log('✅ Success! seeded user:', user.email);
}

main()
  .catch(e => {
    console.error('❌ Error seeding user:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
