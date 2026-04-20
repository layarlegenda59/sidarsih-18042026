// ============================================================
// MODULE: Iuran (Dues - Iuran Wajib Bulanan)
// GET  /api/iuran   → list iuran (filter: memberId, year, month)
// POST /api/iuran   → catat iuran baru
// ============================================================
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse, serverError, paginatedResponse } from "@/lib/response";
import { getPagination } from "@/lib/utils";

export async function GET(req: NextRequest) {
  try {
    const { page, limit, skip } = getPagination(req);
    const { searchParams } = new URL(req.url);
    const memberId = searchParams.get("memberId");
    const year = searchParams.get("year");
    const month = searchParams.get("month");

    const where = {
      ...(memberId ? { memberId } : {}),
      ...(year ? { periodYear: parseInt(year) } : {}),
      ...(month ? { periodMonth: parseInt(month) } : {}),
    };

    const [data, total] = await Promise.all([
      prisma.dues.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ periodYear: "desc" }, { periodMonth: "desc" }],
        include: {
          member: { select: { memberNumber: true, name: true } },
        },
      }),
      prisma.dues.count({ where }),
    ]);

    return paginatedResponse(data, total, page, limit);
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { memberId, paymentDate, periodMonth, periodYear, amount, paymentMethod, notes } = body;

    if (!memberId || !paymentDate || !periodMonth || !periodYear || amount === undefined || !paymentMethod) {
      return errorResponse(`Field wajib: memberId, paymentDate, periodMonth, periodYear, amount, paymentMethod. Terkirim: ${JSON.stringify({memberId, paymentDate, periodMonth, periodYear, amount, paymentMethod})}`);
    }

    const member = await prisma.member.findUnique({ where: { id: memberId } });
    if (!member) return errorResponse("Anggota tidak ditemukan", 404);

    const dues = await prisma.dues.create({
      data: {
        memberId,
        paymentDate: new Date(paymentDate),
        periodMonth: parseInt(periodMonth),
        periodYear: parseInt(periodYear),
        amount: parseInt(amount),
        paymentMethod,
        notes,
      },
      include: { member: { select: { memberNumber: true, name: true } } },
    });

    // SYNC TO ARUS KAS
    await prisma.expense.create({
      data: {
        expenseDate: new Date(paymentDate),
        type: "DEBIT",
        category: "Iuran Wajib",
        amount: parseInt(amount),
        notes: `Penerimaan Iuran: ${dues.member.name} (${dues.periodMonth}/${dues.periodYear})`,
        inputBy: "Sistem (Auto-Sync)",
        duesId: dues.id
      }
    });

    return successResponse(dues, "Iuran berhasil dicatat & masuk Arus Kas", 201);
  } catch (err) {
    return serverError(err);
  }
}
