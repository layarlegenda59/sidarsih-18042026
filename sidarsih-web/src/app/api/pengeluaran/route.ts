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

    const [data, total, totalAmount] = await Promise.all([
      prisma.expense.findMany({
        where,
        skip,
        take: limit,
        orderBy: { expenseDate: "desc" },
      }),
      prisma.expense.count({ where }),
      prisma.expense.aggregate({ where, _sum: { amount: true } }),
    ]);

    return successResponse({
      items: data,
      total,
      totalAmount: totalAmount._sum.amount ?? 0,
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
    const { expenseDate, category, notes, amount, hasProof, inputBy } = body;

    if (!expenseDate || !category || !amount || !inputBy) {
      return errorResponse("Field wajib: expenseDate, category, amount, inputBy");
    }

    const expense = await prisma.expense.create({
      data: {
        expenseDate: new Date(expenseDate),
        category,
        notes,
        amount: parseInt(amount),
        hasProof: Boolean(hasProof),
        inputBy,
      },
    });

    return successResponse(expense, "Pengeluaran berhasil dicatat", 201);
  } catch (err) {
    return serverError(err);
  }
}
