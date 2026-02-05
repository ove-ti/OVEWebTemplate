import { Client } from "@duosecurity/duo_universal";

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

export function getDuoPreauthExpiresIn(): string {
  return (process.env.DUO_PREAUTH_EXPIRES_IN || "5m").trim();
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
