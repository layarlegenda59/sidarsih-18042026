// ============================================================
// MODULE: Simpanan (Saving - Wajib & Sukarela)
// GET  /api/simpanan   → list simpanan (filter: memberId, type, year)
// POST /api/simpanan   → catat simpanan baru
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
    const savingType = searchParams.get("type"); // WAJIB | SUKARELA
    const year = searchParams.get("year");

    const where = {
      ...(memberId ? { memberId } : {}),
      ...(savingType ? { savingType } : {}),
      ...(year ? { paymentDate: { gte: new Date(`${year}-01-01`), lt: new Date(`${parseInt(year) + 1}-01-01`) } } : {}),
    };

    const [data, total] = await Promise.all([
      prisma.saving.findMany({
        where,
        skip,
        take: limit,
        orderBy: { paymentDate: "desc" },
        include: {
          member: { select: { memberNumber: true, name: true } },
        },
      }),
      prisma.saving.count({ where }),
    ]);

    return paginatedResponse(data, total, page, limit);
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { memberId, paymentDate, savingType, amount, paymentMethod, notes } = body;

    if (!memberId || !paymentDate || !savingType || amount === undefined || !paymentMethod) {
      return errorResponse("Field wajib: memberId, paymentDate, savingType, amount, paymentMethod");
    }
    if (!["WAJIB", "SUKARELA"].includes(savingType)) {
      return errorResponse("savingType harus WAJIB atau SUKARELA");
    }

    const member = await prisma.member.findUnique({ where: { id: memberId } });
    if (!member) return errorResponse("Anggota tidak ditemukan", 404);

    const saving = await prisma.saving.create({
      data: {
        memberId,
        paymentDate: new Date(paymentDate),
        savingType,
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
        category: `Simpanan ${savingType === 'WAJIB' ? 'Wajib' : 'Sukarela'}`,
        amount: parseInt(amount),
        notes: `Simpanan ${savingType === 'WAJIB' ? 'Wajib' : 'Sukarela'}: ${saving.member.name}`,
        inputBy: "Sistem (Auto-Sync)",
        savingId: saving.id
      }
    });

    return successResponse(saving, "Simpanan berhasil dicatat & masuk Arus Kas", 201);
  } catch (err) {
    return serverError(err);
  }
}
