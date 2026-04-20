import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse, serverError } from "@/lib/response";
import bcrypt from "bcrypt";

export async function GET(req: NextRequest) {
  try {
    const userCount = await prisma.user.count();
    if (userCount > 0) {
      return errorResponse("Setup sudah dilakukan, user sudah ada.", 403);
    }

    const hash = await bcrypt.hash("password123", 10);
    const user = await prisma.user.create({
      data: {
        email: "admin@sidarsih.com",
        name: "Admin SIDARSIH",
        password: hash,
        role: "SUPER_ADMIN",
      },
    });

    return successResponse(
      { email: user.email, password: "password123" },
      "Admin pertama berhasil dibuat."
    );
  } catch (err) {
    return serverError(err);
  }
}
