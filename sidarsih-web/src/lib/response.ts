import { NextResponse } from "next/server";

export function successResponse(data: unknown, message = "OK", status = 200) {
  return NextResponse.json({ success: true, message, data }, { status });
}

export function errorResponse(message: string, status = 400, errors?: unknown) {
  return NextResponse.json({ success: false, message, errors }, { status });
}

export function notFound(message = "Data tidak ditemukan") {
  return errorResponse(message, 404);
}

export function serverError(err: unknown) {
  console.error(err);
  return errorResponse("Terjadi kesalahan server", 500);
}

export function paginatedResponse(
  data: unknown[],
  total: number,
  page: number,
  limit: number
) {
  return NextResponse.json({
    success: true,
    data,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  });
}
