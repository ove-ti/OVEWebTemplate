import express from "express";
import cors from "cors";
import "dotenv/config";
import { prisma } from "./db/prisma";

const app = express();

/**
 * CORS setup
 * - Local dev: allow localhost:5173
 * - Allow any *.platformsh.site (Upsun temp domains)
 * - Optionally allow extra origins via CORS_ORIGIN="https://a.com,https://b.com"
 */
const extraOrigins = (process.env.CORS_ORIGIN ?? "")
  .split(",")
  .map(s => s.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);

    const isLocal = origin === "http://localhost:5173";
    const isUpsunTemp = /^https:\/\/.*\.platformsh\.site$/i.test(origin);
    const isExtra = extraOrigins.includes(origin);

    if (isLocal || isUpsunTemp || isExtra) return callback(null, true);

    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
}));

app.use(express.json());

app.get("/health", (_req, res) => res.json({ ok: true }));

app.get("/admin/db/overview", async (_req, res) => {
  try {
    const [userCount, roleCount, userRoleCount] = await Promise.all([
      prisma.user.count(),
      prisma.role.count(),
      prisma.userRole.count(),
    ]);

    const latestUsers = await prisma.user.findMany({
      take: 10,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        isActive: true,
        mfaEnabled: true,
        createdAt: true,
      },
    });

    res.json({
      counts: { users: userCount, roles: roleCount, userRoles: userRoleCount },
      latestUsers,
    });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err?.message ?? "Failed to load DB overview" });
  }
});

const port = process.env.PORT ? Number(process.env.PORT) : 3001;
app.listen(port, () => console.log(`API running on port ${port}`));
