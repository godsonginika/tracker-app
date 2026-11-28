import { guard, mono, readBody, type ApiRequest, type ApiResponse } from "./_lib/http.js";

/** Step 1 after the Mono Connect widget succeeds: swap the one-time code for a linked account id. */
export default async function handler(req: ApiRequest, res: ApiResponse) {
  const key = guard(req, res); if (!key) return;
  const code = String(readBody(req).code || "").trim();
  if (!code) { res.status(400).json({ error: "missing_code" }); return; }
  try {
    const result = await mono("/v2/accounts/auth", key, { method: "POST", body: { code } });
    const id = (result.json as { data?: { id?: string } })?.data?.id;
    if (!result.ok || !id) { res.status(502).json({ error: "exchange_failed", message: "The bank link could not be completed." }); return; }
    res.status(200).json({ accountId: id });
  } catch { res.status(502).json({ error: "network", message: "Could not reach the bank-linking service." }); }
}
