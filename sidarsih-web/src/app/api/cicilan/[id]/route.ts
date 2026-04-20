// ============================================================
// MODULE: Cicilan [id]
// GET    /api/cicilan/[id]  → detail cicilan
// PUT    /api/cicilan/[id]  → update cicilan
// DELETE /api/cicilan/[id]  → hapus cicilan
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
    const installment = await prisma.loanInstallment.findUnique({
      where: { id },
      include: {
        loan: {
          include: { member: { select: { memberNumber: true, name: true } } },
        },
      },
    });
    if (!installment) return notFound("Cicilan tidak ditemukan");
    return successResponse(installment);
  } catch (err) {
    return serverError(err);
  }
}

export async function PUT(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { paymentDate, principalAmount, interestAmount, notes } = body;

    const exists = await prisma.loanInstallment.findUnique({ where: { id } });
    if (!exists) return notFound("Cicilan tidak ditemukan");

    const principal = principalAmount !== undefined ? parseInt(principalAmount) : exists.principalAmount;
    const interest = interestAmount !== undefined ? parseInt(interestAmount) : exists.interestAmount;

    const updated = await prisma.loanInstallment.update({
      where: { id },
      data: {
        ...(paymentDate && { paymentDate: new Date(paymentDate) }),
        principalAmount: principal,
        interestAmount: interest,
        totalAmount: principal + interest,
        ...(notes !== undefined && { notes }),
      },
    });

    // Re-cek status pinjaman setelah cicilan diupdate
    const loan = await prisma.loan.findUnique({
      where: { id: exists.loanId },
      include: { installments: true },
    });

    if (loan) {
      const totalPaid = loan.installments.reduce((s, i) => s + i.principalAmount, 0);
      const isFullyPaid = totalPaid >= loan.principalAmount;
      
      if (isFullyPaid && loan.status !== "PAID_OFF") {
        await prisma.loan.update({ where: { id: loan.id }, data: { status: "PAID_OFF" } });
      } else if (!isFullyPaid && loan.status === "PAID_OFF") {
        await prisma.loan.update({ where: { id: loan.id }, data: { status: "ACTIVE" } });
      }
    }

    return successResponse(updated, "Cicilan berhasil diupdate");
  } catch (err) {
    return serverError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const exists = await prisma.loanInstallment.findUnique({ where: { id } });
    if (!exists) return notFound("Cicilan tidak ditemukan");

    await prisma.$transaction([
      prisma.expense.deleteMany({ where: { installmentId: id } }),
      prisma.loanInstallment.delete({ where: { id } })
    ]);

    // Re-cek status pinjaman setelah cicilan dihapus
    const loan = await prisma.loan.findUnique({
      where: { id: exists.loanId },
      include: { installments: true },
    });
    if (loan?.status === "PAID_OFF") {
      const totalPaid = loan.installments.reduce((s, i) => s + i.principalAmount, 0);
      if (totalPaid < loan.principalAmount) {
        await prisma.loan.update({ where: { id: exists.loanId }, data: { status: "ACTIVE" } });
      }
    }

    return successResponse(null, "Cicilan & data Arus Kas terkait berhasil dihapus");
  } catch (err) {
    return serverError(err);
  }
}
