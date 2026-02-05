import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";

const isPlatformEnv = Boolean(
  process.env.PLATFORM_PROJECT ||
    process.env.PLATFORM_ENVIRONMENT ||
    process.env.PLATFORM_RELATIONSHIPS
);

if (!isPlatformEnv) {
  const envPaths = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "apps/api/.env"),
    path.resolve(__dirname, "../.env"),
  ];
  let loadedEnvPath: string | null = null;
  for (const envPath of envPaths) {
    if (fs.existsSync(envPath)) {
      dotenv.config({ path: envPath, override: true });
      loadedEnvPath = envPath;
      break;
    }
  }
  if (loadedEnvPath) {
    process.env.ENV_PATH_LOADED = loadedEnvPath;
  }
}
import authRoutes from "./routes/authRoutes";

const app = express();
app.set("trust proxy", 1);

/**
 * CORS setup
 * - Local dev: allow localhost:5173
 * - Allow any *.platformsh.site (Upsun temp domains)
 * - Optionally allow extra origins via CORS_ORIGIN="https://a.com,https://b.com"
 */
function normalizeOrigin(origin: string): string {
  try {
    const url = new URL(origin);
    const isDefaultPort =
      (url.protocol === "https:" && url.port === "443") ||
      (url.protocol === "http:" && url.port === "80") ||
      url.port === "";
    const portPart = isDefaultPort ? "" : `:${url.port}`;
    return `${url.protocol}//${url.hostname}${portPart}`;
  } catch {
    return origin.replace(/\/$/, "");
  }
}

const extraOrigins = (process.env.CORS_ORIGIN ?? "")
  .split(",")
  .map(s => s.trim())
  .filter(Boolean)
  .map(normalizeOrigin);

const appBaseOriginRaw = (process.env.APP_BASE_URL ?? "").trim();
if (appBaseOriginRaw) {
  extraOrigins.push(normalizeOrigin(appBaseOriginRaw));
}

const originSuffixes = (process.env.CORS_ORIGIN_SUFFIX ?? "")
  .split(",")
  .map(s => s.trim().replace(/^\./, "").toLowerCase())
  .filter(Boolean);

function originMatchesSuffix(origin: string): boolean {
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return originSuffixes.some(suffix => host === suffix || host.endsWith(`.${suffix}`));
  } catch {
    return false;
  }
}

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);

    const normalizedOrigin = normalizeOrigin(origin);
    const isLocal = normalizedOrigin === "http://localhost:5173";
    const isUpsunTemp = /^https:\/\/.*\.platformsh\.site$/i.test(normalizedOrigin);
    const isExtra = extraOrigins.includes(normalizedOrigin);
    const isSuffix = originMatchesSuffix(normalizedOrigin);

    if (isLocal || isUpsunTemp || isExtra || isSuffix) {
      return callback(null, true);
    }

    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
}));

app.use(express.json());

app.use("/auth", authRoutes);

/**
 * Block ALL admin routes explicitly
 * (prevents accidental exposure later)
 */
app.use("/admin", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

/**
 * Health check
 */
app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

const port = process.env.PORT ? Number(process.env.PORT) : 3001;
app.listen(port, () => {
  console.log(`API running on port ${port}`);
});
