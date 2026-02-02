import { Router } from "express";
import { authController } from "../controllers/authController";
import { prisma } from "../db/prisma";

const router = Router();

/**
 * Auth endpoints
 */
router.post("/login", authController.login);

/**
 * TEMP DEBUG — remove after verification
 * Confirms users exist + hashing format
 */
router.get("/debug/users", async (_req, res) => {
  const users = await prisma.user.findMany({
    select: {
      email: true,
      isActive: true,
      passwordHash: true,
    },
    take: 5,
  });

  res.json(users);
});

export const authRoutes = router;
export default router;
import { Router } from "express";
import { authController } from "../controllers/authController";
import { prisma } from "../db/prisma";

const router = Router();

/**
 * Auth endpoints
 */
router.post("/login", authController.login);

/**
 * TEMP DEBUG — remove after verification
 * Confirms users exist + hashing format
 */
router.get("/debug/users", async (_req, res) => {
  const users = await prisma.user.findMany({
    select: {
      email: true,
      isActive: true,
      passwordHash: true,
    },
    take: 5,
  });

  res.json(users);
});

export const authRoutes = router;
