import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const dues = await prisma.dues.count();
  const savings = await prisma.saving.count();
  const members = await prisma.member.count();
  const loans = await prisma.loan.count();
  
  console.log("=== DATABASE STATS ===");
  console.log(`Total Anggota: ${members}`);
  console.log(`Total Iuran: ${dues}`);
  console.log(`Total Simpanan: ${savings}`);
  console.log(`Total Pinjaman: ${loans}`);
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
