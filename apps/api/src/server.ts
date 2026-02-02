import express from "express";
import cors from "cors";
import "dotenv/config";
import authRoutes from "./routes/authRoutes";

const app = express();
app.set("trust proxy", 1);

/**
 * CORS setup
 * - Local dev: allow localhost:5173
 * - Allow any *.platformsh.site (Upsun temp domains)
 * - Optionally allow extra origins via CORS_ORIGIN="https://a.com,https://b.com"
 */
const extraOrigins = (process.env.CORS_ORIGIN ?? "")
  .split(",")
  .map(s => s.trim().replace(/\/$/, ""))
  .filter(Boolean);

const appBaseOrigin = (process.env.APP_BASE_URL ?? "").trim().replace(/\/$/, "");
if (appBaseOrigin) {
  extraOrigins.push(appBaseOrigin);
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

    const isLocal = origin === "http://localhost:5173";
    const isUpsunTemp = /^https:\/\/.*\.platformsh\.site$/i.test(origin);
    const isExtra = extraOrigins.includes(origin);
    const isSuffix = originMatchesSuffix(origin);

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
