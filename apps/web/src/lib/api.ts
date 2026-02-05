export type AuthUser = {
  id: string;
  email: string;
  isActive: boolean;
  mfaEnabled: boolean;
  mustChangePassword: boolean;
  createdAt: string;
};

export type LoginResponse =
  | { mfaRequired: false; user: AuthUser }
  | { mfaRequired: true; authUrl: string };

function resolveApiBase(): string {
  const envBase = import.meta.env.VITE_API_URL;
  if (envBase && envBase.trim() !== "") return envBase;

  if (typeof window === "undefined") return "http://localhost:3001";

  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    return "http://localhost:3001";
  }

  return `${window.location.protocol}//api.${host}`;
}

const API_BASE = resolveApiBase();

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    credentials: "include",
  });

  if (!res.ok) {
    let message = "Request failed";
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore parse errors
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export function login(email: string, password: string) {
  return request<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function logout() {
  return request<{ ok: boolean }>("/auth/logout", { method: "POST" });
}

export function getMe() {
  return request<{ user: AuthUser }>("/auth/me");
}

export function changePassword(currentPassword: string, newPassword: string) {
  return request<{ ok: boolean }>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}
