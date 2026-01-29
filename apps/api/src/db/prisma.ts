import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

function getDatabaseUrl(): string {
  // Local dev: use .env DATABASE_URL
  if (process.env.DATABASE_URL && process.env.DATABASE_URL.trim() !== "") {
    return process.env.DATABASE_URL.trim();
  }

  // Upsun: build from PLATFORM_RELATIONSHIPS at runtime
  const relB64 = process.env.PLATFORM_RELATIONSHIPS;
  if (!relB64) {
    throw new Error("No DATABASE_URL and no PLATFORM_RELATIONSHIPS found.");
  }

  const rel = JSON.parse(Buffer.from(relB64, "base64").toString("utf8"));
  const d = rel.database?.[0];
  if (!d) throw new Error("PLATFORM_RELATIONSHIPS does not contain 'database'.");

  const dbName = String(d.path || "").replace(/^\//, "");
  return `postgresql://${encodeURIComponent(d.username)}:${encodeURIComponent(d.password)}@${d.host}:${d.port}/${dbName}`;
}

const adapter = new PrismaPg({ connectionString: getDatabaseUrl() });

export const prisma = new PrismaClient({
  adapter,
});
