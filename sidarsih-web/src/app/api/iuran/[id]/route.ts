// ============================================================
// MODULE: Iuran [id]
// GET    /api/iuran/[id]  → detail iuran
// PUT    /api/iuran/[id]  → update iuran
// DELETE /api/iuran/[id]  → hapus iuran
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
    const dues = await prisma.dues.findUnique({
      where: { id },
      include: { member: { select: { memberNumber: true, name: true } } },
    });
    if (!dues) return notFound("Iuran tidak ditemukan");
    return successResponse(dues);
  } catch (err) {
    return serverError(err);
  }
}

export async function PUT(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { paymentDate, periodMonth, periodYear, amount, paymentMethod, notes } = body;

    const exists = await prisma.dues.findUnique({ where: { id } });
    if (!exists) return notFound("Iuran tidak ditemukan");

    const updated = await prisma.dues.update({
      where: { id },
      data: {
        ...(paymentDate && { paymentDate: new Date(paymentDate) }),
        ...(periodMonth !== undefined && { periodMonth: parseInt(periodMonth) }),
        ...(periodYear !== undefined && { periodYear: parseInt(periodYear) }),
        ...(amount !== undefined && { amount: parseInt(amount) }),
        ...(paymentMethod !== undefined && { paymentMethod }),
        ...(notes !== undefined && { notes }),
      },
    });
    return successResponse(updated, "Iuran berhasil diupdate");
  } catch (err) {
    return serverError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const exists = await prisma.dues.findUnique({ where: { id } });
    if (!exists) return notFound("Iuran tidak ditemukan");

    await prisma.$transaction([
      prisma.expense.deleteMany({ where: { duesId: id } }),
      prisma.dues.delete({ where: { id } })
    ]);
    return successResponse(null, "Iuran & data Arus Kas terkait berhasil dihapus");
  } catch (err) {
    return serverError(err);
  }
}
