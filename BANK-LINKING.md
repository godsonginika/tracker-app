# Read-only bank linking (Mono) — setup

Trackee can link a bank account read-only so the balance and transactions
appear automatically. It uses Mono (https://mono.co).

## 1. Get keys (sandbox first)
1. Create a Mono developer account and an app with the **Connect** product.
2. Copy the **test** public key (`test_pk_…`) and **test** secret key (`test_sk_…`).

## 2. Add them
- Vercel → Project → Settings → Environment Variables:
  - `VITE_MONO_PUBLIC_KEY` = your public key (safe in the browser)
  - `MONO_SECRET_KEY` = your secret key (server only; never prefix with `VITE_`)
- Redeploy. Local `vite dev` has no `/api`, so test on the deployed URL (or `vercel dev`).

## 3. Use it
Accounts → **Connect bank** → Continue → pick a bank in Mono's window.
In sandbox, Mono provides test banks/credentials. Use **Sync** on the account card to refresh.

## Notes
- Read-only: the functions in `api/` only make GET requests (plus the one-time code exchange).
- A linked account shows the bank's balance; imported transactions never change that balance.
- Deleting an imported transaction keeps it deleted on future syncs.
- Switch to live keys only after confirming pricing and that your bank is supported.

## Automatic sync and unlinking
- Linked accounts refresh themselves when you open Trackee, when you return to it, and every 5 minutes while it is open (only if the last sync is 15+ minutes old). Trackee cannot sync while it is closed.
- Unlink: Accounts → pencil icon on the card → **Unlink bank**. Syncing stops, Mono's access is revoked, and your history and current balance are kept.
