/** Minimal request/response types so the functions need no extra dependency. */
export interface ApiRequest { method?: string; body?: unknown; headers: Record<string, string | string[] | undefined> }
export interface ApiResponse {
  status(code: number): ApiResponse;
  json(body: unknown): void;
  setHeader(name: string, value: string): void;
}

export const MONO_BASE = "https://api.withmono.com";

export function secretKey(): string | null {
  const key = process.env.MONO_SECRET_KEY;
  return key && key.trim() ? key.trim() : null;
}

export function readBody(req: ApiRequest): Record<string, unknown> {
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  return req.body && typeof req.body === "object" ? (req.body as Record<string, unknown>) : {};
}

export async function mono(path: string, key: string, init: { method?: string; body?: unknown; realTime?: boolean } = {}) {
  const response = await fetch(`${MONO_BASE}${path}`, {
    method: init.method || "GET",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "mono-sec-key": key,
      ...(init.realTime ? { "x-real-time": "true" } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const json = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, json };
}

export function guard(req: ApiRequest, res: ApiResponse): string | null {
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") { res.status(405).json({ error: "method_not_allowed" }); return null; }
  const key = secretKey();
  if (!key) { res.status(501).json({ error: "not_configured", message: "Bank linking is not set up on this deployment yet (MONO_SECRET_KEY is missing)." }); return null; }
  return key;
}
