// ============================================================
// MODULE: Auth (Login)
// POST /api/auth/login   → autentikasi admin
// POST /api/auth/logout  → (stateless — hapus token di client)
// GET  /api/auth/me      → cek session (via simple token)
// ============================================================
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse, serverError } from "@/lib/response";
import crypto from "crypto";

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return errorResponse("email dan password wajib diisi");
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return errorResponse("Email atau password salah", 401);

    const hashedInput = hashPassword(password);
    if (user.password !== hashedInput) {
      return errorResponse("Email atau password salah", 401);
    }

    // Generate simple session token
    const token = crypto.randomBytes(32).toString("hex");

    return successResponse(
      {
        token,
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
      },
      "Login berhasil"
    );
  } catch (err) {
    return serverError(err);
  }
}

export async function GET(req: NextRequest) {
  // Dummy "me" endpoint — expand with JWT/session as needed
  const auth = req.headers.get("authorization");
  if (!auth) return errorResponse("Unauthorized", 401);
  return successResponse({ authenticated: true }, "OK");
}
