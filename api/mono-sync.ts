import { guard, mono, readBody, type ApiRequest, type ApiResponse } from "./_lib/http.js";
import { normalizeAccount, normalizeBalance, normalizeTransactions } from "./_lib/normalize.js";

/** Read-only: fetches the live balance and recent transactions for a linked account. */
export default async function handler(req: ApiRequest, res: ApiResponse) {
  const key = guard(req, res); if (!key) return;
  const body = readBody(req);
  const accountId = String(body.accountId || "").trim();
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(accountId)) { res.status(400).json({ error: "bad_account" }); return; }
  const days = Math.min(Math.max(Number(body.days) || 90, 1), 365);
  const start = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  const end = new Date().toISOString().slice(0, 10);
  try {
    const [info, balance, txs] = await Promise.all([
      mono(`/v2/accounts/${accountId}`, key),
      mono(`/v2/accounts/${accountId}/balance`, key, { realTime: true }),
      mono(`/v2/accounts/${accountId}/transactions?start=${start}&end=${end}&paginate=false`, key, { realTime: true }),
    ]);
    if (!balance.ok && !txs.ok) { res.status(502).json({ error: "sync_failed", message: "The bank did not return any data. You may need to reconnect." }); return; }
    res.status(200).json({
      balance: balance.ok ? normalizeBalance(balance.json) : null,
      account: normalizeAccount(info.json),
      transactions: txs.ok ? normalizeTransactions(txs.json) : [],
      syncedAt: Date.now(),
    });
  } catch { res.status(502).json({ error: "network", message: "Could not reach the bank-linking service." }); }
}
