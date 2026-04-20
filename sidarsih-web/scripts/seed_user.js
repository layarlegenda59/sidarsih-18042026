const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  const hash = await bcrypt.hash('password123', 10);
  const user = await prisma.user.upsert({
    where: { email: 'admin@sidarsih.com' },
    update: {},
    create: {
      email: 'admin@sidarsih.com',
      name: 'Admin SIDARSIH',
      password: hash,
      role: 'SUPER_ADMIN',
    },
  });
  console.log('Seeded default user:', user.email);
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
