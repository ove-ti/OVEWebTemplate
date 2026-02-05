import { Router } from "express";
import { authController } from "../controllers/authController";
import { prisma } from "../db/prisma";
import { requireAuth } from "../middlewares/auth";

const router = Router();

/**
 * Auth endpoints
 */
router.post("/login", authController.login);
router.post("/logout", authController.logout);
router.get("/me", requireAuth, authController.me);
router.get("/duo/callback", authController.duoCallback);
router.post("/change-password", requireAuth, authController.changePassword);

/**
 * TEMP DEBUG - remove after verification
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
