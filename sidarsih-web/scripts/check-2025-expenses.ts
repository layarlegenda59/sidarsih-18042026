// Script to check 2025 expenses data
import { prisma } from '../src/lib/prisma';

async function check2025Expenses() {
  try {
    // Check expenses for 2025
    const expenses2025 = await prisma.expense.findMany({
      where: {
        expenseDate: {
          gte: new Date('2025-01-01'),
          lt: new Date('2026-01-01')
        }
      },
      orderBy: { expenseDate: 'asc' }
    });

    console.log('=== DATA PENGELUARAN TAHUN 2025 ===');
    console.log(`Total data: ${expenses2025.length}`);
    
    if (expenses2025.length === 0) {
      console.log('Tidak ada data pengeluaran untuk tahun 2025.');
      return;
    }

    // Show summary by category
    const byCategory = expenses2025.reduce((acc, exp) => {
      acc[exp.category] = (acc[exp.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    console.log('\n--- Ringkasan per Kategori ---');
    Object.entries(byCategory).forEach(([cat, count]) => {
      console.log(`  ${cat}: ${count} data`);
    });

    // Show all records
    console.log('\n--- Detail Data ---');
    expenses2025.forEach((exp, idx) => {
      console.log(`${idx + 1}. ${exp.expenseDate.toISOString().split('T')[0]} | ${exp.type} | ${exp.category} | Rp ${exp.amount.toLocaleString()} | ${exp.notes}`);
    });

    // Calculate total amounts
    const totalDebit = expenses2025
      .filter(e => e.type === 'DEBIT')
      .reduce((sum, e) => sum + e.amount, 0);
    const totalCredit = expenses2025
      .filter(e => e.type === 'CREDIT')
      .reduce((sum, e) => sum + e.amount, 0);

    console.log('\n--- Total ---');
    console.log(`  Pemasukan (Debit): Rp ${totalDebit.toLocaleString()}`);
    console.log(`  Pengeluaran (Credit): Rp ${totalCredit.toLocaleString()}`);

    console.log('\n====================================');
    console.log('Data sudah ada di database!');
    console.log('Jika ingin hapus, jalankan: npx ts-node scripts/delete-2025-expenses.ts');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

check2025Expenses();
