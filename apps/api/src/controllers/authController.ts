import type { Request, Response } from "express";
import { authService, AuthError } from "../services/authService";

export const authController = {
  login: async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body ?? {};

      if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required" });
      }

      const result = await authService.login(email, password);

      // For now: return token in JSON (we’ll switch to HttpOnly cookie next)
      return res.json(result);
    } catch (err: any) {
      const msg = err?.message ?? "Login failed";
      // Keep it simple: invalid credentials -> 401
      if (err instanceof AuthError || msg.toLowerCase().includes("invalid")) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      console.error(err);
      return res.status(500).json({ error: msg });
    }
  },
};

export default authController;
