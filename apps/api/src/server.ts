import express from "express";
import cors from "cors";
import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const app = express();
const prisma = new PrismaClient();

/**
 * CORS setup
 * - Local dev: allow localhost:5173
 * - Upsun: allow main domain via env var
 */
const allowedOrigins = [
  "http://localhost:5173",
  ...(process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",").map(o => o.trim())
    : [])
];

app.use(cors({
  origin: (origin, callback) => {
    // allow server-to-server or curl requests
    if (!origin) return callback(null, true);

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    callback(new Error(`CORS blocked for origin: ${origin}`));
  }
}));

app.use(express.json());

/**
 * Health check
 */
app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

/**
 * 🔍 Database overview (temporary admin endpoint)
 * Later we’ll protect this with auth + SystemAdmin role
 */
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
      counts: {
        users: userCount,
        roles: roleCount,
        userRoles: userRoleCount,
      },
      latestUsers,
    });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({
      error: "Failed to load DB overview",
      details: err?.message,
    });
  }
});

const port = process.env.PORT ? Number(process.env.PORT) : 3001;
app.listen(port, () => {
  console.log(`API running on port ${port}`);
});
