const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  try {
    const res = await prisma.expense.create({
      data: {
        expenseDate: new Date(),
        type: 'DEBIT',
        category: 'Test',
        amount: 1000,
        inputBy: 'System'
      }
    });
    console.log('Success:', res);
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await prisma.$disconnect();
  }
}

main();
