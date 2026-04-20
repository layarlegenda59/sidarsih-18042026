// ============================================================
// MODULE: Pinjaman [id]
// GET    /api/pinjaman/[id]  → detail pinjaman + semua cicilan
// PUT    /api/pinjaman/[id]  → update status/data pinjaman
// DELETE /api/pinjaman/[id]  → hapus pinjaman (hanya jika belum ada cicilan)
// ============================================================
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse, notFound, serverError } from "@/lib/response";

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const loan = await prisma.loan.findUnique({
      where: { id },
      include: {
        member: { select: { memberNumber: true, name: true } },
        installments: { orderBy: { paymentDate: "asc" } },
      },
    });
    if (!loan) return notFound("Pinjaman tidak ditemukan");

    // Hitung sisa pokok
    const totalPaidPrincipal = loan.installments.reduce((s, i) => s + i.principalAmount, 0);
    const remainingPrincipal = loan.principalAmount - totalPaidPrincipal;

    return successResponse({ ...loan, remainingPrincipal });
  } catch (err) {
    return serverError(err);
  }
}

export async function PUT(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { status, purpose, interestRate } = body;

    const exists = await prisma.loan.findUnique({ where: { id } });
    if (!exists) return notFound("Pinjaman tidak ditemukan");

    if (status && !["ACTIVE", "PAID_OFF"].includes(status)) {
      return errorResponse("Status harus ACTIVE atau PAID_OFF");
    }

    const updated = await prisma.loan.update({
      where: { id },
      data: {
        ...(status !== undefined && { status }),
        ...(purpose !== undefined && { purpose }),
        ...(interestRate !== undefined && { interestRate: parseFloat(interestRate) }),
      },
    });
    return successResponse(updated, "Pinjaman berhasil diupdate");
  } catch (err) {
    return serverError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const loan = await prisma.loan.findUnique({
      where: { id },
      include: { _count: { select: { installments: true } } },
    });
    if (!loan) return notFound("Pinjaman tidak ditemukan");
    if (loan._count.installments > 0) {
      return errorResponse("Pinjaman tidak bisa dihapus karena sudah ada cicilan", 409);
    }

    await prisma.$transaction([
      prisma.expense.deleteMany({ where: { loanId: id, category: "Pinjaman Anggota" } }),
      prisma.loan.delete({ where: { id } })
    ]);
    return successResponse(null, "Pinjaman & data Arus Kas terkait berhasil dihapus");
  } catch (err) {
    return serverError(err);
  }
}
