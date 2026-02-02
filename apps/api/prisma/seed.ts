/// <reference types="node" />
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "../src/utils/password";

function getDatabaseUrl(): string {
  if (process.env.DATABASE_URL && process.env.DATABASE_URL.trim() !== "") {
    return process.env.DATABASE_URL.trim();
  }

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
const prisma = new PrismaClient({ adapter });

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin2@example.com";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "ChangeMe123!";

  const role = await prisma.role.upsert({
    where: { name: "SystemAdmin" },
    update: {},
    create: { name: "SystemAdmin" },
  });

  const passwordHash = await hashPassword(adminPassword);
  const user = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { isActive: true, passwordHash },
    create: {
      email: adminEmail,
      passwordHash,
      isActive: true,
      mfaEnabled: true,
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: user.id, roleId: role.id } },
    update: {},
    create: { userId: user.id, roleId: role.id },
  });

  console.log(`Seeded SystemAdmin + ${adminEmail}`);
}

main()
  .catch((e) => {
    if (e?.code === "ECONNREFUSED") {
      console.error("Database connection refused. Ensure your Upsun tunnel is running and DATABASE_URL points to it.");
    }
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
