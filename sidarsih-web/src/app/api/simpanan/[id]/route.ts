// ============================================================
// MODULE: Simpanan [id]
// GET    /api/simpanan/[id]  → detail simpanan
// PUT    /api/simpanan/[id]  → update simpanan
// DELETE /api/simpanan/[id]  → hapus simpanan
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
    const saving = await prisma.saving.findUnique({
      where: { id },
      include: { member: { select: { memberNumber: true, name: true } } },
    });
    if (!saving) return notFound("Simpanan tidak ditemukan");
    return successResponse(saving);
  } catch (err) {
    return serverError(err);
  }
}

export async function PUT(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { paymentDate, savingType, amount, paymentMethod, notes } = body;

    const exists = await prisma.saving.findUnique({ where: { id } });
    if (!exists) return notFound("Simpanan tidak ditemukan");

    const updated = await prisma.saving.update({
      where: { id },
      data: {
        ...(paymentDate && { paymentDate: new Date(paymentDate) }),
        ...(savingType !== undefined && { savingType }),
        ...(amount !== undefined && { amount: parseInt(amount) }),
        ...(paymentMethod !== undefined && { paymentMethod }),
        ...(notes !== undefined && { notes }),
      },
    });
    return successResponse(updated, "Simpanan berhasil diupdate");
  } catch (err) {
    return serverError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const exists = await prisma.saving.findUnique({ where: { id } });
    if (!exists) return notFound("Simpanan tidak ditemukan");

    await prisma.$transaction([
      prisma.expense.deleteMany({ where: { savingId: id } }),
      prisma.saving.delete({ where: { id } })
    ]);
    return successResponse(null, "Simpanan & data Arus Kas terkait berhasil dihapus");
  } catch (err) {
    return serverError(err);
  }
}
