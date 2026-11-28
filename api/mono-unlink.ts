import { guard, mono, readBody, type ApiRequest, type ApiResponse } from "./_lib/http.js";

/** Revokes Trackee's access to a linked account at Mono. */
export default async function handler(req: ApiRequest, res: ApiResponse) {
  const key = guard(req, res); if (!key) return;
  const accountId = String(readBody(req).accountId || "").trim();
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(accountId)) { res.status(400).json({ error: "bad_account" }); return; }
  try {
    const result = await mono(`/v2/accounts/${accountId}/unlink`, key, { method: "POST" });
    if (!result.ok && result.status !== 404) { res.status(502).json({ error: "unlink_failed", message: "The bank connection could not be revoked remotely." }); return; }
    res.status(200).json({ ok: true });
  } catch { res.status(502).json({ error: "network", message: "Could not reach the bank-linking service." }); }
}
