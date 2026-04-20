// ============================================================
// MODULE: Pinjaman (Loan)
// GET  /api/pinjaman   → list pinjaman (filter: memberId, status)
// POST /api/pinjaman   → buat pinjaman baru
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
    const status = searchParams.get("status"); // ACTIVE | PAID_OFF

    const where = {
      ...(memberId ? { memberId } : {}),
      ...(status ? { status } : {}),
    };

    const [data, total] = await Promise.all([
      prisma.loan.findMany({
        where,
        skip,
        take: limit,
        orderBy: { disbursementDate: "desc" },
        include: {
          member: { select: { memberNumber: true, name: true } },
          installments: {
            select: {
              id: true,
              paymentDate: true,
              principalAmount: true,
              interestAmount: true,
              totalAmount: true,
              notes: true
            }
          },
          _count: { select: { installments: true } },
        },
      }),
      prisma.loan.count({ where }),
    ]);

    return paginatedResponse(data, total, page, limit);
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { memberId, disbursementDate, principalAmount, tenorMonths, interestRate, purpose } = body;

    if (!memberId || !disbursementDate || !principalAmount || !tenorMonths) {
      return errorResponse("Field wajib: memberId, disbursementDate, principalAmount, tenorMonths");
    }

    const member = await prisma.member.findUnique({ where: { id: memberId } });
    if (!member) return errorResponse("Anggota tidak ditemukan", 404);

    const loan = await prisma.loan.create({
      data: {
        memberId,
        disbursementDate: new Date(disbursementDate),
        principalAmount: parseInt(principalAmount),
        tenorMonths: parseInt(tenorMonths),
        interestRate: parseFloat(interestRate ?? "0"),
        purpose,
        status: "ACTIVE",
      },
      include: { member: { select: { memberNumber: true, name: true } } },
    });

    // SYNC TO ARUS KAS (CREDIT)
    await prisma.expense.create({
      data: {
        expenseDate: new Date(disbursementDate),
        type: "CREDIT",
        category: "Pinjaman Anggota",
        amount: parseInt(principalAmount),
        notes: `Pencairan Pinjaman: ${loan.member.name}`,
        inputBy: "Sistem (Auto-Sync)",
        loanId: loan.id
      }
    });

    return successResponse(loan, "Pinjaman berhasil dibuat & masuk Arus Kas", 201);
  } catch (err) {
    return serverError(err);
  }
}
