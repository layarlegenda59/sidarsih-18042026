import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Parse connection string for explicit config
const dbUrl = process.env.DATABASE_URL || "";
const urlParts = new URL(dbUrl);

const pool = new pg.Pool({
  user: urlParts.username,
  password: urlParts.password,
  host: urlParts.hostname,
  port: parseInt(urlParts.port || "5432"),
  database: urlParts.pathname.split("/")[1],
});
const adapter = new PrismaPg(pool);

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
