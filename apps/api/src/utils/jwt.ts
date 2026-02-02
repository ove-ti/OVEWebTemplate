import jwt, { type SignOptions, type Secret } from "jsonwebtoken";
import type { StringValue } from "ms";

const SECRET: Secret = process.env.JWT_SECRET || "dev_secret";
type ExpiresIn = StringValue | number | undefined;

function parseExpiresIn(raw: string | undefined): ExpiresIn {
  if (!raw || raw.trim() === "") return "7d";
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  return trimmed as StringValue;
}

const DEFAULT_EXPIRES_IN: ExpiresIn = parseExpiresIn(process.env.JWT_EXPIRES_IN);

function normalizeExpiresIn(value: ExpiresIn): ExpiresIn {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (trimmed === "") return undefined;
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  return trimmed as StringValue;
}

export function signToken(payload: object, expiresIn: ExpiresIn = DEFAULT_EXPIRES_IN) {
  const normalized = normalizeExpiresIn(expiresIn);
  const options: SignOptions = { expiresIn: normalized };
  return jwt.sign(payload, SECRET, options);
}

export function verifyToken<T = any>(token: string): T {
  return jwt.verify(token, SECRET) as T;
}

export function getTokenExpiresIn(): string {
  return String(DEFAULT_EXPIRES_IN);
}
