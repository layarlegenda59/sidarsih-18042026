// ============================================================
// MODULE: Pengeluaran [id]
// GET    /api/pengeluaran/[id]  → detail pengeluaran
// PUT    /api/pengeluaran/[id]  → update pengeluaran
// DELETE /api/pengeluaran/[id]  → hapus pengeluaran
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
    const expense = await prisma.expense.findUnique({ where: { id } });
    if (!expense) return notFound("Pengeluaran tidak ditemukan");
    return successResponse(expense);
  } catch (err) {
    return serverError(err);
  }
}

export async function PUT(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { expenseDate, type, category, notes, amount, hasProof, inputBy } = body;

    const exists = await prisma.expense.findUnique({ where: { id } });
    if (!exists) return notFound("Transaksi tidak ditemukan");

    const updated = await prisma.expense.update({
      where: { id },
      data: {
        ...(expenseDate && { expenseDate: new Date(expenseDate) }),
        ...(type !== undefined && { type }),
        ...(category !== undefined && { category }),
        ...(notes !== undefined && { notes }),
        ...(amount !== undefined && { amount: parseInt(amount) }),
        ...(hasProof !== undefined && { hasProof: Boolean(hasProof) }),
        ...(inputBy !== undefined && { inputBy }),
      },
    });
    return successResponse(updated, "Pengeluaran berhasil diupdate");
  } catch (err) {
    return serverError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const exists = await prisma.expense.findUnique({ where: { id } });
    if (!exists) return notFound("Pengeluaran tidak ditemukan");

    await prisma.expense.delete({ where: { id } });
    return successResponse(null, "Pengeluaran berhasil dihapus");
  } catch (err) {
    return serverError(err);
  }
}
