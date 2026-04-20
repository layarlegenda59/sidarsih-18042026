// ============================================================
// MODULE: Pengeluaran [id]
// GET    /api/pengeluaran/[id]  → detail pengeluaran
// PUT    /api/pengeluaran/[id]  → update pengeluaran
// DELETE /api/pengeluaran/[id]  → hapus pengeluaran
// ============================================================
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { successResponse, notFound, serverError } from "@/lib/response";

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const expense = await prisma.expense.findUnique({ where: { id } });
    if (!expense) return notFound("Pengeluaran tidak ditemukan");
    return successResponse(expense);
  } catch (err) {
    return serverError(err);
  }
}

export async function PUT(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { expenseDate, type, category, notes, amount, hasProof, inputBy, memberId, tenorMonths } = body;

    const exists = await prisma.expense.findUnique({ where: { id }, include: { loan: true } });
    if (!exists) return notFound("Transaksi tidak ditemukan");

    const updated = await prisma.expense.update({
      where: { id },
      data: {
        ...(expenseDate && { expenseDate: new Date(expenseDate) }),
        ...(type !== undefined && { type }),
        ...(category !== undefined && { category }),
        ...(notes !== undefined && { notes }),
        ...(amount !== undefined && { amount: parseInt(amount) }),
        ...(hasProof !== undefined && { hasProof: Boolean(hasProof) }),
        ...(inputBy !== undefined && { inputBy }),
      },
      include: { loan: { include: { member: { select: { id: true, memberNumber: true, name: true } } } } }
    });

    // Jika ini Pinjaman Anggota dan ada loan terkait, update juga loan-nya
    if (exists.category === "Pinjaman Anggota" && exists.loan && memberId) {
      await prisma.loan.update({
        where: { id: exists.loan.id },
        data: {
          ...(memberId && { memberId }),
          ...(tenorMonths !== undefined && { tenorMonths: parseInt(tenorMonths) || 6 }),
          ...(amount !== undefined && { principalAmount: parseInt(amount) || 0 }),
          ...(expenseDate && { disbursementDate: new Date(expenseDate) }),
          ...(notes !== undefined && { purpose: notes || "Pinjaman dari Arus Kas" }),
        }
      });
    }

    // Jika ini Partisipasi Anggota/Iuran Partisipasi Acara, update juga Dues record terkait
    const isPartisipasiCategory = category === "Partisipasi Anggota" || category === "Iuran Partisipasi Acara";
    const wasPartisipasiCategory = exists.category === "Partisipasi Anggota" || exists.category === "Iuran Partisipasi Acara";
    
    if ((isPartisipasiCategory || wasPartisipasiCategory) && type === "DEBIT") {
      // Cari member virtual "Partisipasi Acara"
      let acaraMember = await prisma.member.findFirst({
        where: { name: "Partisipasi Acara" }
      });
      
      if (!acaraMember) {
        // Buat member virtual jika belum ada
        const lastMember = await prisma.member.findFirst({ orderBy: { memberNumber: "desc" } });
        const lastNumMatch = lastMember?.memberNumber.match(/\d+$/);
        const nextNumber = String((lastNumMatch ? parseInt(lastNumMatch[0]) : 0) + 1);
        acaraMember = await prisma.member.create({
          data: {
            memberNumber: nextNumber,
            name: "Partisipasi Acara",
            phone: "-",
            address: "Kontribusi spontan dari acara",
            rw: "-",
            kelurahan: "-",
            status: "ACTIVE"
          }
        });
      }

      const newExpenseDate = expenseDate ? new Date(expenseDate) : exists.expenseDate;
      const year = newExpenseDate.getFullYear();
      const month = newExpenseDate.getMonth() + 1;
      const newAmount = amount !== undefined ? parseInt(amount) || 0 : exists.amount;

      // Cari Dues record yang lama (jika ada)
      const oldExpenseDate = exists.expenseDate;
      const oldYear = oldExpenseDate.getFullYear();
      const oldMonth = oldExpenseDate.getMonth() + 1;

      const existingDues = await prisma.dues.findFirst({
        where: {
          memberId: acaraMember.id,
          amount: exists.amount,
          periodYear: oldYear,
          periodMonth: oldMonth
        }
      });

      if (existingDues) {
        // Update Dues yang sudah ada
        await prisma.dues.update({
          where: { id: existingDues.id },
          data: {
            amount: newAmount,
            paymentDate: newExpenseDate,
            periodYear: year,
            periodMonth: month,
            notes: notes !== undefined ? notes : existingDues.notes
          }
        });
      } else {
        // Buat Dues baru jika belum ada
        await prisma.dues.create({
          data: {
            memberId: acaraMember.id,
            paymentDate: newExpenseDate,
            periodMonth: month,
            periodYear: year,
            amount: newAmount,
            paymentMethod: "Tunai",
            notes: notes || "Iuran partisipasi dari acara"
          }
        });
      }
    }

    return successResponse(updated, "Pengeluaran berhasil diupdate");
  } catch (err) {
    return serverError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const exists = await prisma.expense.findUnique({ where: { id }, include: { loan: true } });
    if (!exists) return notFound("Pengeluaran tidak ditemukan");

    // Jika ini Pinjaman Anggota dan ada loan terkait tanpa cicilan, hapus juga loan-nya
    if (exists.category === "Pinjaman Anggota" && exists.loan) {
      const loanWithInstallments = await prisma.loan.findUnique({
        where: { id: exists.loan.id },
        include: { _count: { select: { installments: true } } }
      });
      if (loanWithInstallments && loanWithInstallments._count.installments === 0) {
        await prisma.loan.delete({ where: { id: exists.loan.id } });
      }
    }

    // Jika ini Partisipasi Anggota/Iuran Partisipasi Acara, hapus juga Dues record terkait
    const isPartisipasiCategory = exists.category === "Partisipasi Anggota" || exists.category === "Iuran Partisipasi Acara";
    if (isPartisipasiCategory && exists.type === "DEBIT") {
      // Cari member virtual "Partisipasi Acara"
      const acaraMember = await prisma.member.findFirst({
        where: { name: "Partisipasi Acara" }
      });
      
      if (acaraMember) {
        // Cari dan hapus Dues record yang match (same date, amount, member)
        const expenseDate = new Date(exists.expenseDate);
        const year = expenseDate.getFullYear();
        const month = expenseDate.getMonth() + 1;
        
        await prisma.dues.deleteMany({
          where: {
            memberId: acaraMember.id,
            amount: exists.amount,
            periodYear: year,
            periodMonth: month
          }
        });
      }
    }

    await prisma.expense.delete({ where: { id } });
    return successResponse(null, "Pengeluaran berhasil dihapus");
  } catch (err) {
    return serverError(err);
  }
}
