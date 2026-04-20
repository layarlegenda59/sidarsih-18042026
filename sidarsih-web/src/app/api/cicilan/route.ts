// ============================================================
// MODULE: Cicilan (Loan Installment)
// GET  /api/cicilan         → list cicilan (filter: loanId, memberId)
// POST /api/cicilan         → catat cicilan baru
// ============================================================
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse, serverError, paginatedResponse } from "@/lib/response";
import { getPagination } from "@/lib/utils";

export async function GET(req: NextRequest) {
  try {
    const { page, limit, skip } = getPagination(req);
    const { searchParams } = new URL(req.url);
    const loanId = searchParams.get("loanId");
    const memberId = searchParams.get("memberId");

    const where = {
      ...(loanId ? { loanId } : {}),
      ...(memberId ? { loan: { memberId } } : {}),
    };

    const [data, total] = await Promise.all([
      prisma.loanInstallment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { paymentDate: "desc" },
        include: {
          loan: {
            select: {
              principalAmount: true,
              tenorMonths: true,
              member: { select: { memberNumber: true, name: true } },
            },
          },
        },
      }),
      prisma.loanInstallment.count({ where }),
    ]);

    return paginatedResponse(data, total, page, limit);
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { loanId, paymentDate, principalAmount, interestAmount, notes } = body;

    if (!loanId || !paymentDate || principalAmount === undefined || principalAmount === null || principalAmount === "" || 
        interestAmount === undefined || interestAmount === null) {
      return errorResponse("Field wajib: loanId, paymentDate, principalAmount, interestAmount");
    }

    const loan = await prisma.loan.findUnique({ where: { id: loanId } });
    if (!loan) return errorResponse("Pinjaman tidak ditemukan", 404);
    if (loan.status === "PAID_OFF") return errorResponse("Pinjaman sudah lunas", 409);

    const principal = parseInt(principalAmount);
    const interest = parseInt(interestAmount) || 0;
    
    if (isNaN(principal) || principal <= 0) {
      return errorResponse("Nominal cicilan (pokok) harus lebih dari 0", 400);
    }
    
    const total = principal + interest;

    const installment = await prisma.loanInstallment.create({
      data: {
        loanId,
        paymentDate: new Date(paymentDate),
        principalAmount: principal,
        interestAmount: interest,
        totalAmount: total,
        notes,
      },
    });

    // Cek apakah sudah lunas
    const allInstallments = await prisma.loanInstallment.findMany({ where: { loanId } });
    const totalPaid = allInstallments.reduce((s, i) => s + i.principalAmount, 0);
    if (totalPaid >= loan.principalAmount) {
      await prisma.loan.update({ where: { id: loanId }, data: { status: "PAID_OFF" } });
    }

    // SYNC TO ARUS KAS
    const loanWithMember = await prisma.loan.findUnique({
      where: { id: loanId },
      include: { member: { select: { name: true } } }
    });

    await prisma.expense.create({
      data: {
        expenseDate: new Date(paymentDate),
        type: "DEBIT",
        category: "Cicilan Pinjaman",
        amount: total,
        notes: `Cicilan Pinjaman: ${loanWithMember?.member.name}`,
        inputBy: "Sistem (Auto-Sync)",
        installmentId: installment.id
      }
    });

    return successResponse(installment, "Cicilan berhasil dicatat & masuk Arus Kas", 201);
  } catch (err: any) {
    console.error("Error creating installment:", err);
    if (err.code) {
      return errorResponse(`Database error: ${err.message}`, 500);
    }
    return serverError(err);
  }
}
