import { NextRequest } from "next/server";

/**
 * Extract pagination params from query string
 * Defaults: page=1, limit=20
 */
export function getPagination(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1"));
  const limit = Math.min(5000, Math.max(1, parseInt(searchParams.get("limit") ?? "20")));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

/**
 * Simple bearer-token auth check for API routes.
 * The token is stored in the env var API_SECRET.
 * Returns true if request is authorized.
 */
export function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.API_SECRET;
  if (!secret) return true; // No secret configured → open in dev
  const auth = req.headers.get("authorization") ?? "";
  return auth === `Bearer ${secret}`;
}
