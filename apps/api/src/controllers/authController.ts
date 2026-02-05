import type { Request, Response } from "express";
import { authService, AuthError } from "../services/authService";
import { getAuthCookieName } from "../middlewares/auth";
import { getTokenExpiresIn } from "../utils/jwt";

const MFA_COOKIE = "mfa_token";

function parseExpiresToSeconds(value: string): number | null {
  const match = /^(\d+)([smhd])?$/.exec(value.trim());
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = match[2] ?? "s";
  if (!Number.isFinite(amount)) return null;

  switch (unit) {
    case "s":
      return amount;
    case "m":
      return amount * 60;
    case "h":
      return amount * 60 * 60;
    case "d":
      return amount * 60 * 60 * 24;
    default:
      return null;
  }
}

function getCookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";").map(part => part.trim());
  const match = parts.find(part => part.startsWith(`${name}=`));
  if (!match) return null;
  return decodeURIComponent(match.slice(name.length + 1));
}

function setAuthCookie(res: Response, token: string) {
  const isProd = process.env.NODE_ENV === "production";
  const maxAgeSeconds = parseExpiresToSeconds(getTokenExpiresIn());
  const parts = [
    `${getAuthCookieName()}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
  ];

  if (typeof maxAgeSeconds === "number") {
    parts.push(`Max-Age=${maxAgeSeconds}`);
  }
  if (isProd) {
    parts.push("Secure");
  }

  res.setHeader("Set-Cookie", parts.join("; "));
}

function setMfaCookie(res: Response, token: string) {
  const isProd = process.env.NODE_ENV === "production";
  const maxAgeSeconds = parseExpiresToSeconds(process.env.DUO_PREAUTH_EXPIRES_IN || "5m");
  const parts = [
    `${MFA_COOKIE}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
  ];

  if (typeof maxAgeSeconds === "number") {
    parts.push(`Max-Age=${maxAgeSeconds}`);
  }
  if (isProd) {
    parts.push("Secure");
  }

  res.setHeader("Set-Cookie", parts.join("; "));
}

function clearAuthCookie(res: Response) {
  const isProd = process.env.NODE_ENV === "production";
  const parts = [
    `${getAuthCookieName()}=`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (isProd) {
    parts.push("Secure");
  }
  res.setHeader("Set-Cookie", parts.join("; "));
}

function clearMfaCookie(res: Response) {
  const isProd = process.env.NODE_ENV === "production";
  const parts = [
    `${MFA_COOKIE}=`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (isProd) {
    parts.push("Secure");
  }
  res.setHeader("Set-Cookie", parts.join("; "));
}

export const authController = {
  login: async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body ?? {};

      if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required" });
      }

      const result = await authService.login(email, password);

      if ("mfaRequired" in result && result.mfaRequired) {
        clearAuthCookie(res);
        setMfaCookie(res, result.mfaToken);
        return res.json({ mfaRequired: true, authUrl: result.authUrl });
      }

      setAuthCookie(res, result.token);
      return res.json({ user: result.user });
    } catch (err: any) {
      const msg = err?.message ?? "Login failed";
      const lower = msg.toLowerCase();
      if (lower.includes("mfa not configured")) {
        return res.status(500).json({ error: "MFA is not configured on the server" });
      }
      if (lower.includes("mfa")) {
        return res.status(403).json({ error: msg });
      }
      if (lower.includes("password change required")) {
        return res.status(403).json({ error: "Password change required" });
      }
      if (err instanceof AuthError || lower.includes("invalid")) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      console.error(err);
      return res.status(500).json({ error: msg });
    }
  },

  me: async (req: Request, res: Response) => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const user = await authService.getUserById(userId);
      if (!user) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      return res.json({ user });
    } catch (err: any) {
      console.error(err);
      return res.status(500).json({ error: "Failed to load user" });
    }
  },

  logout: async (_req: Request, res: Response) => {
    clearAuthCookie(res);
    clearMfaCookie(res);
    return res.json({ ok: true });
  },

  changePassword: async (req: Request, res: Response) => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { currentPassword, newPassword } = req.body ?? {};
      if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: "Current and new password are required" });
      }

      await authService.changePassword(userId, currentPassword, newPassword);
      clearAuthCookie(res);
      return res.json({ ok: true });
    } catch (err: any) {
      const msg = err?.message ?? "Password change failed";
      if (err instanceof AuthError || msg.toLowerCase().includes("invalid")) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      console.error(err);
      return res.status(500).json({ error: msg });
    }
  },

  duoCallback: async (req: Request, res: Response) => {
    try {
      const duoCode = String(req.query.duo_code || req.query.code || "");
      const state = String(req.query.state || "");
      if (!duoCode || !state) {
        return res.status(400).json({ error: "Missing Duo response" });
      }

      const mfaToken = getCookieValue(req.headers.cookie, MFA_COOKIE);
      if (!mfaToken) {
        return res.status(401).json({ error: "MFA session expired" });
      }

      const { token } = await authService.finalizeMfa(duoCode, state, mfaToken);
      clearMfaCookie(res);
      setAuthCookie(res, token);

      const redirect = (process.env.APP_BASE_URL || "/").trim();
      return res.redirect(redirect);
    } catch (err: any) {
      clearMfaCookie(res);
      const msg = err?.message ?? "MFA failed";
      if (err instanceof AuthError) {
        return res.status(401).json({ error: msg });
      }
      console.error(err);
      return res.status(500).json({ error: msg });
    }
  },
};

export default authController;
