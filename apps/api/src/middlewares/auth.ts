import type { Request, Response, NextFunction } from "express";
import { authRepo } from "../repos/authRepo";
import { verifyToken } from "../utils/jwt";

const AUTH_COOKIE = "auth_token";

function getCookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";").map(part => part.trim());
  const match = parts.find(part => part.startsWith(`${name}=`));
  if (!match) return null;
  return decodeURIComponent(match.slice(name.length + 1));
}

export function getTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice("Bearer ".length);
  }

  return getCookieValue(req.headers.cookie, AUTH_COOKIE);
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = getTokenFromRequest(req);
  if (!token) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const payload = verifyToken<{ userId: string; mfa?: boolean }>(token);
    const user = await authRepo.findUserById(payload.userId);
    if (!user || !user.isActive) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (user.mfaEnabled && payload.mfa !== true) {
      return res.status(401).json({ error: "MFA required" });
    }
    req.user = { userId: payload.userId };
    return next();
  } catch {
    return res.status(401).json({ error: "Unauthorized" });
  }
}

export function getAuthCookieName() {
  return AUTH_COOKIE;
}
