import { afterEach, describe, expect, it, vi } from "vitest";
import sync from "../../api/mono-sync";
import exchange from "../../api/mono-exchange";

function run(handler: (q: any, r: any) => Promise<void>, method: string, body: unknown) {
  return new Promise<{ code: number; json: any }>(resolve => {
    let code = 200;
    const res = { status(c: number) { code = c; return res; }, json(j: unknown) { resolve({ code, json: j }); }, setHeader() {} };
    void handler({ method, body, headers: {} }, res);
  });
}
afterEach(() => { delete process.env.MONO_SECRET_KEY; vi.unstubAllGlobals(); });

describe("mono serverless functions", () => {
  it("reports not_configured without a secret key and rejects non-POST", async () => {
    expect((await run(sync, "POST", { accountId: "abcdef12" })).code).toBe(501);
    process.env.MONO_SECRET_KEY = "test_sk_x";
    expect((await run(sync, "GET", {})).code).toBe(405);
  });
  it("validates input before calling Mono", async () => {
    process.env.MONO_SECRET_KEY = "test_sk_x";
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    expect((await run(sync, "POST", { accountId: "../etc" })).code).toBe(400);
    expect((await run(exchange, "POST", {})).code).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
  it("exchanges a code and returns a normalised, read-only snapshot", async () => {
    process.env.MONO_SECRET_KEY = "test_sk_x";
    const f = vi.fn(async (url: string, init: any) => {
      const j = (b: unknown) => new Response(JSON.stringify(b), { status: 200 });
      if (url.endsWith("/v2/accounts/auth")) return j({ data: { id: "acc_123456" } });
      if (url.endsWith("/balance")) return j({ data: { balance: 500000 } });
      if (url.includes("/transactions")) return j({ data: [{ id: "t1", narration: "Airtime", amount: 10000, type: "debit", date: "2026-11-05T00:00:00Z" }] });
      return j({ data: { account: { name: "Ada", institution: { name: "Kuda" } } } });
    });
    vi.stubGlobal("fetch", f);
    expect((await run(exchange, "POST", { code: "c1" })).json).toEqual({ accountId: "acc_123456" });
    const out = (await run(sync, "POST", { accountId: "acc_123456" })).json;
    expect(out.balance).toBe(5000);
    expect(out.transactions[0]).toMatchObject({ amount: 100, type: "expense" });
    expect(out.account.institution).toBe("Kuda");
    const methods = f.mock.calls.filter(c => !String(c[0]).endsWith("/auth")).map(c => c[1].method);
    expect(methods.every((m: string) => m === "GET")).toBe(true);
  });
});

import unlink from "../../api/mono-unlink";
describe("mono-unlink", () => {
  it("validates and calls Mono's unlink endpoint", async () => {
    process.env.MONO_SECRET_KEY = "test_sk_x";
    const f = vi.fn(async (..._a: unknown[]) => new Response("{}", { status: 200 })); vi.stubGlobal("fetch", f);
    expect((await run(unlink, "POST", { accountId: "../x" })).code).toBe(400);
    expect((await run(unlink, "POST", { accountId: "acc_123456" })).json).toEqual({ ok: true });
    expect(String(f.mock.calls[0][0])).toContain("/v2/accounts/acc_123456/unlink");
  });
});
