// ============================================================
// MODULE: Auth (Login)
// POST /api/auth/login   → autentikasi admin
// POST /api/auth/logout  → (stateless — hapus token di client)
// GET  /api/auth/me      → cek session (via simple token)
// ============================================================
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse, serverError } from "@/lib/response";
import bcrypt from "bcrypt";
import { cookies } from "next/headers";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = body;
    
    console.log(`[Login API] Attempt for: ${email}`);

    if (!email || !password) {
      return errorResponse("email dan password wajib diisi");
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
        console.log(`[Login API] User not found: ${email}`);
        return errorResponse("Email atau password salah", 401);
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      console.log(`[Login API] Password mismatch for: ${email}`);
      return errorResponse("Email atau password salah", 401);
    }

    // Generate simple session token
    const token = crypto.randomBytes(32).toString("hex");

    const cookieStore = await cookies();
    
    // Setting secure flag based on environment or forwarded proto
    const isProxySecure = req.headers.get("x-forwarded-proto") === "https";
    const secure = process.env.NODE_ENV === "production" || isProxySecure;

    console.log(`[Login API] Login successful for: ${email}. Setting cookie. Secure: ${secure}`);

    cookieStore.set("auth_token", token, {
      httpOnly: true,
      secure: secure,
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 1 week
      sameSite: "lax"
    });

    return successResponse(
      {
        token,
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
      },
      "Login berhasil"
    );
  } catch (err) {
    console.error(`[Login API] Error:`, err);
    return serverError(err);
  }
}

export async function DELETE(req: NextRequest) {
  const cookieStore = await cookies();
  cookieStore.delete("auth_token");
  return successResponse(null, "Logout berhasil");
}

export async function GET(req: NextRequest) {
  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token");
  console.log(`[Login API] GET /me, token exists: ${!!token}`);
  if (!token) return errorResponse("Unauthorized", 401);
  return successResponse({ authenticated: true }, "OK");
}
