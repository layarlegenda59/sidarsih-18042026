// ============================================================
// MODULE: Anggota (Member)
// GET  /api/anggota      → list semua anggota (dengan pagination & search)
// POST /api/anggota      → tambah anggota baru
// ============================================================
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse, serverError, paginatedResponse } from "@/lib/response";
import { getPagination } from "@/lib/utils";

export async function GET(req: NextRequest) {
  try {
    const { page, limit, skip } = getPagination(req);
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("q") ?? "";
    const status = searchParams.get("status"); // ACTIVE | INACTIVE

    const where = {
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { memberNumber: { contains: search, mode: "insensitive" as const } },
              { phone: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
      ...(status ? { status } : {}),
    };

    const [data, total] = await Promise.all([
      prisma.member.findMany({
        where,
        // Remove DB-level orderBy to sort numerically in JS for small datasets
        // orderBy: { memberNumber: "asc" },
        select: {
          id: true,
          memberNumber: true,
          name: true,
          phone: true,
          address: true,
          rw: true,
          kelurahan: true,
          status: true,
          createdAt: true,
          _count: { select: { dues: true, savings: true, loans: true } },
        },
      }),
      prisma.member.count({ where }),
    ]);

    // Numeric sort in Javascript
    const sortedData = data.sort((a, b) => {
      const numA = parseInt(String(a.memberNumber).replace(/\D/g, '')) || 0;
      const numB = parseInt(String(b.memberNumber).replace(/\D/g, '')) || 0;
      return numA - numB;
    });

    // Manual pagination after sort
    const paginatedData = sortedData.slice(skip, skip + limit);

    return paginatedResponse(paginatedData, total, page, limit);
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { memberNumber, name, phone, address, rw, kelurahan, status } = body;

    if (!memberNumber || !name) {
      return errorResponse("Nomor Anggota dan Nama wajib diisi");
    }

    // Check for existing memberNumber
    const existingMember = await prisma.member.findUnique({ where: { memberNumber } });
    if (existingMember) {
      return errorResponse("Nomor Anggota sudah terdaftar", 409);
    }

    // Check for existing phone if provided
    if (phone) {
      const existingPhone = await prisma.member.findUnique({ where: { phone } });
      if (existingPhone) {
        return errorResponse("Nomor WhatsApp sudah terdaftar oleh anggota lain", 409);
      }
    }

    const member = await prisma.member.create({
      data: { memberNumber, name, phone, address, rw, kelurahan, status: status ?? "ACTIVE" },
    });

    return successResponse(member, "Anggota berhasil ditambahkan", 201);
  } catch (err: any) {
    if (err.code === 'P2002') {
      const field = err.meta?.target?.[0] || 'data';
      return errorResponse(`${field === 'memberNumber' ? 'Nomor Anggota' : 'Nomor WhatsApp'} sudah terdaftar`, 409);
    }
    return serverError(err);
  }
}
