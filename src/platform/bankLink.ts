/** Client side of read-only bank linking (Mono Connect + Trackee's own /api functions). */
import type { BankSnapshotInput } from "../domain/finance";

export interface BankSnapshot extends BankSnapshotInput { account: { name: string; institution: string; accountNumberLast4?: string } }

declare global { interface Window { Connect?: new (opts: { key: string; onSuccess: (d: { code: string }) => void; onClose?: () => void }) => { setup(): void; open(): void } } }

const publicKey = (): string => String(import.meta.env.VITE_MONO_PUBLIC_KEY || "").trim();
export const bankLinkingConfigured = (): boolean => publicKey().length > 0;

export class BankLinkError extends Error { constructor(message: string, readonly code = "error") { super(message); } }

function loadConnectScript(): Promise<void> {
  if (window.Connect) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.src = "https://connect.withmono.com/connect.js"; el.async = true;
    el.onload = () => resolve();
    el.onerror = () => reject(new BankLinkError("Could not load the bank connection window. Check your internet and try again.", "script"));
    document.head.appendChild(el);
  });
}

/** Opens Mono's secure window; resolves with a one-time code, or null if the user closed it. */
export async function openBankConnect(): Promise<string | null> {
  if (!bankLinkingConfigured()) throw new BankLinkError("Bank linking is not set up yet. Add VITE_MONO_PUBLIC_KEY to enable it.", "not_configured");
  await loadConnectScript();
  const Connect = window.Connect; if (!Connect) throw new BankLinkError("Bank connection window is unavailable.", "script");
  return new Promise(resolve => {
    let done = false; const finish = (v: string | null) => { if (!done) { done = true; resolve(v); } };
    const widget = new Connect({ key: publicKey(), onSuccess: d => finish(d.code), onClose: () => finish(null) });
    widget.setup(); widget.open();
  });
}

async function post<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try { response = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); }
  catch { throw new BankLinkError("You appear to be offline. Bank sync needs an internet connection.", "offline"); }
  const type = response.headers.get("content-type") || "";
  const json = type.includes("json") ? await response.json().catch(() => ({})) : null;
  if (!json) throw new BankLinkError("Bank sync is only available on the deployed app, not in local development.", "no_api");
  if (!response.ok) throw new BankLinkError((json as { message?: string }).message || "Bank sync failed. Please try again.", (json as { error?: string }).error);
  return json as T;
}

export const exchangeCode = (code: string) => post<{ accountId: string }>("/api/mono-exchange", { code });
export const syncAccount = (accountId: string, days = 90) => post<BankSnapshot>("/api/mono-sync", { accountId, days });

export const unlinkRemote = (accountId: string) => post<{ ok: true }>("/api/mono-unlink", { accountId });

export function timeAgo(ts?: number, now = Date.now()): string {
  if (!ts) return "never";
  const m = Math.floor((now - ts) / 60000);
  if (m < 1) return "just now"; if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h} h ago`;
  return `${Math.floor(h / 24)} d ago`;
}
