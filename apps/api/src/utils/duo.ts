import { Client } from "@duosecurity/duo_universal";
import type { StringValue } from "ms";

let client: Client | null = null;

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value.trim();
}

export function isDuoConfigured(): boolean {
  return Boolean(process.env.DUO_IKEY && process.env.DUO_SKEY && process.env.DUO_HOST);
}

function parseExpiresIn(raw: string | undefined): StringValue | number | undefined {
  if (!raw || raw.trim() === "") return "5m";
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  return trimmed as StringValue;
}

export function getDuoPreauthExpiresIn(): StringValue | number | undefined {
  return parseExpiresIn(process.env.DUO_PREAUTH_EXPIRES_IN);
}

export function getDuoClient(): Client {
  if (client) return client;

  client = new Client({
    clientId: getRequiredEnv("DUO_IKEY"),
    clientSecret: getRequiredEnv("DUO_SKEY"),
    apiHost: getRequiredEnv("DUO_HOST"),
    redirectUrl: getRequiredEnv("DUO_REDIRECT_URL"),
  });

  return client;
}
