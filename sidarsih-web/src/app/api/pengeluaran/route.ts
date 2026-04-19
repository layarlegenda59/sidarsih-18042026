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
    const { expenseDate, type, category, notes, amount, hasProof, inputBy } = body;

    if (!expenseDate || !category || amount === undefined || !inputBy) {
      return errorResponse(`Field wajib tidak lengkap: ${!expenseDate ? 'Tanggal ' : ''}${!category ? 'Kategori ' : ''}${amount === undefined ? 'Nominal ' : ''}${!inputBy ? 'Penginput' : ''}`);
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

    return successResponse(expense, "Berhasil mencatat transaksi", 201);
  } catch (err: any) {
    console.error("DEBUG POST ARUS KAS ERROR:", err);
    return errorResponse(`Server Error: ${err.message}`, 500);
  }
}
