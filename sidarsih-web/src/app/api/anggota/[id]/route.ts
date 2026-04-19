// ============================================================
// MODULE: Anggota [id]
// GET    /api/anggota/[id]  → detail anggota + history
// PUT    /api/anggota/[id]  → update anggota
// DELETE /api/anggota/[id]  → hapus anggota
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
    const member = await prisma.member.findUnique({
      where: { id },
      include: {
        dues: { orderBy: { paymentDate: "desc" }, take: 12 },
        savings: { orderBy: { paymentDate: "desc" }, take: 12 },
        loans: {
          orderBy: { disbursementDate: "desc" },
          include: { installments: true },
        },
      },
    });
    if (!member) return notFound("Anggota tidak ditemukan");
    return successResponse(member);
  } catch (err) {
    return serverError(err);
  }
}

export async function PUT(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { name, phone, address, rw, kelurahan, status } = body;

    const exists = await prisma.member.findUnique({ where: { id } });
    if (!exists) return notFound("Anggota tidak ditemukan");

    const updated = await prisma.member.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(phone !== undefined && { phone }),
        ...(address !== undefined && { address }),
        ...(rw !== undefined && { rw }),
        ...(kelurahan !== undefined && { kelurahan }),
        ...(status !== undefined && { status }),
      },
    });
    return successResponse(updated, "Anggota berhasil diupdate");
  } catch (err) {
    return serverError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const exists = await prisma.member.findUnique({ where: { id } });
    if (!exists) return notFound("Anggota tidak ditemukan");

    await prisma.member.delete({ where: { id } });
    return successResponse(null, "Anggota berhasil dihapus");
  } catch (err) {
    return serverError(err);
  }
}
