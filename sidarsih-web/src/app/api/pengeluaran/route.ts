// ============================================================
// MODULE: Pengeluaran (Expense - OPEX)
// GET  /api/pengeluaran   → list pengeluaran (filter: category, year)
// POST /api/pengeluaran   → catat pengeluaran baru
// ============================================================
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse, serverError, paginatedResponse } from "@/lib/response";
import { getPagination } from "@/lib/utils";

export async function GET(req: NextRequest) {
  try {
    const { page, limit, skip } = getPagination(req);
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category");
    const year = searchParams.get("year");
    const q = searchParams.get("q");

    const where = {
      ...(category ? { category: { contains: category, mode: "insensitive" as const } } : {}),
      ...(year ? { expenseDate: { gte: new Date(`${year}-01-01`), lt: new Date(`${parseInt(year) + 1}-01-01`) } } : {}),
      ...(q ? { OR: [{ category: { contains: q, mode: "insensitive" as const } }, { notes: { contains: q, mode: "insensitive" as const } }] } : {}),
    };

    const [data, total, sums] = await Promise.all([
      prisma.expense.findMany({
        where,
        skip,
        take: limit,
        orderBy: { expenseDate: "desc" },
        include: {
          loan: {
            include: {
              member: { select: { id: true, memberNumber: true, name: true } }
            }
          }
        }
      }),
      prisma.expense.count({ where }),
      prisma.expense.groupBy({
        by: ['type'],
        where,
        _sum: { amount: true }
      }),
    ]);

    const totalDebit = sums.find(s => s.type === 'DEBIT')?._sum.amount ?? 0;
    const totalCredit = sums.find(s => s.type === 'CREDIT')?._sum.amount ?? 0;

    return successResponse({
      items: data,
      total,
      totalDebit,
      totalCredit,
      balance: totalDebit - totalCredit,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { expenseDate, type, category, notes, amount, hasProof, inputBy, memberId, tenorMonths } = body;

    if (!expenseDate || !category || amount === undefined || !inputBy) {
      return errorResponse(`Field wajib tidak lengkap: ${!expenseDate ? 'Tanggal ' : ''}${!category ? 'Kategori ' : ''}${amount === undefined ? 'Nominal ' : ''}${!inputBy ? 'Penginput' : ''}`);
    }

    // Jika kategori "Pinjaman Anggota", wajib ada memberId & tenorMonths
    if (category === "Pinjaman Anggota" && (!memberId || !tenorMonths)) {
      return errorResponse("Untuk kategori Pinjaman Anggota, wajib isi Anggota dan Tenor (bulan)");
    }

    const expense = await prisma.expense.create({
      data: {
        expenseDate: new Date(expenseDate),
        type: type || "CREDIT",
        category: String(category),
        notes: notes ? String(notes) : "",
        amount: parseInt(String(amount)) || 0,
        hasProof: Boolean(hasProof),
        inputBy: String(inputBy),
      },
    });

    // Auto-create Loan jika kategori "Pinjaman Anggota"
    let loan = null;
    if (category === "Pinjaman Anggota" && memberId) {
      loan = await prisma.loan.create({
        data: {
          memberId,
          disbursementDate: new Date(expenseDate),
          principalAmount: parseInt(String(amount)) || 0,
          tenorMonths: parseInt(String(tenorMonths)) || 6,
          interestRate: 0,
          purpose: notes || "Pinjaman dari Arus Kas",
          status: "ACTIVE",
        },
        include: { member: { select: { memberNumber: true, name: true } } },
      });

      // Update expense dengan loanId
      await prisma.expense.update({
        where: { id: expense.id },
        data: { loanId: loan.id }
      });
    }

    // Auto-create Dues (Iuran Wajib) jika kategori "Iuran Partisipasi Acara" atau "Partisipasi Anggota"
    let dues = null;
    const isPartisipasiCategory = category === "Iuran Partisipasi Acara" || category === "Partisipasi Anggota";
    if (isPartisipasiCategory && type === "DEBIT") {
      const expenseDateObj = new Date(expenseDate);
      // Cari atau buat member virtual untuk partisipasi acara
      let acaraMember = await prisma.member.findFirst({
        where: { name: "Partisipasi Acara" }
      });
      
      if (!acaraMember) {
        // Hitung member number berikutnya
        const lastMember = await prisma.member.findFirst({
          orderBy: { memberNumber: "desc" }
        });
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

      dues = await prisma.dues.create({
        data: {
          memberId: acaraMember.id,
          paymentDate: expenseDateObj,
          periodMonth: expenseDateObj.getMonth() + 1,
          periodYear: expenseDateObj.getFullYear(),
          amount: parseInt(String(amount)) || 0,
          paymentMethod: "Tunai",
          notes: notes || "Iuran partisipasi dari acara"
        }
      });
    }

    return successResponse({ expense: { ...expense, loanId: loan?.id, loan }, loan, dues }, "Berhasil mencatat transaksi" + (loan ? " & pinjaman" : dues ? " & iuran" : ""), 201);
  } catch (err: any) {
    console.error("DEBUG POST ARUS KAS ERROR:", err);
    return errorResponse(`Server Error: ${err.message}`, 500);
  }
}

// DELETE /api/pengeluaran?year=YYYY - Delete all expenses for a year
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const year = searchParams.get("year");

    if (!year) {
      return errorResponse("Parameter 'year' diperlukan", 400);
    }

    // First, get all expenses for this year to also delete associated loans
    const expenses = await prisma.expense.findMany({
      where: {
        expenseDate: {
          gte: new Date(`${year}-01-01`),
          lt: new Date(`${parseInt(year) + 1}-01-01`)
        }
      },
      include: { loan: true }
    });

    const expenseIds = expenses.map(e => e.id);
    const loanIds = expenses.filter(e => e.loanId).map(e => e.loanId);

    // Delete expenses
    const deletedExpenses = await prisma.expense.deleteMany({
      where: {
        id: { in: expenseIds }
      }
    });

    // Delete associated loans
    let deletedLoans = 0;
    if (loanIds.length > 0) {
      const loansResult = await prisma.loan.deleteMany({
        where: {
          id: { in: loanIds as string[] }
        }
      });
      deletedLoans = loansResult.count;
    }

    return successResponse({
      deletedExpenses: deletedExpenses.count,
      deletedLoans,
      year
    }, `Berhasil menghapus ${deletedExpenses.count} pengeluaran${deletedLoans > 0 ? ` dan ${deletedLoans} pinjaman` : ''} untuk tahun ${year}`);

  } catch (err: any) {
    console.error("DEBUG DELETE ARUS KAS ERROR:", err);
    return errorResponse(`Server Error: ${err.message}`, 500);
  }
}
