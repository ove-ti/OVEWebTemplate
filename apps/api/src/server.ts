import express from "express";
import cors from "cors";
import "dotenv/config";

const app = express();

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

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

const port = process.env.PORT ? Number(process.env.PORT) : 3001;
app.listen(port, () => {
  console.log(`API running on port ${port}`);
});
