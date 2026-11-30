# SEALED web

Vite + React + TypeScript + Tailwind. Reads SEALED straight from the Onyx RPC
and sends transactions through the [Adena](https://docs.adena.app) wallet.
No backend and no secrets.

```sh
cd web
npm install
npm run dev        # http://localhost:5173
npm test           # vitest: commitment matches the realm, parsing, money formatting
npm run build      # static site in dist/
```

## Deploy (Vercel)

Import the GitHub repo in Vercel and set **Root Directory = `web`**. Vercel
detects Vite. `vercel.json` rewrites every path to `index.html`, so deep
links like `/auction/v2/1` and `/launch` load directly. No environment
variables are needed: the defaults point at onyx-1.

## Configuration (all optional, all public)

Set in Vercel's project settings or a local `.env.local` (see `.env.example`).
Everything is compiled into the page, so never put a secret here.

| Var | Default |
|---|---|
| `VITE_RPC_URL` | `https://rpc.onyx.testnets.gno.land:443` |
| `VITE_CHAIN_ID` | `onyx-1` |
| `VITE_REALM_V2` | `gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v2` |
| `VITE_REALM_V1` | `gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v1` |
| `VITE_TAVERN_REALM` | `gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/tavern/v1` |
| `VITE_GNOWEB_URL` | `https://onyx.testnets.gno.land` |
| `VITE_FAUCET_URL` | `https://faucet.gno.land` |

## Pages

- **`/` Home:** what SEALED is, a 3-step "How it works" for people who have
  never seen a sealed-bid auction, and every auction from v2 and v1, newest
  first. v1 auction #1 stays visible as the first live auction.
- **`/auction/<v1|v2>/<id>` Auction:** phase, live countdown, sealed-bid count
  (contents hidden), your own bid, and the actions for the current phase:
  - **Seal my bid:** price and amount, plus an optional "hide my size"
    extra deposit. The page makes a random salt and computes
    `sha256(address|price|amount|salt)` exactly like the realm. It saves the
    bid in the browser **and** downloads a backup file, and sending stays
    locked until you confirm you kept the backup.
  - **Reveal my bid:** uses the saved bid or an uploaded backup, checked
    locally against your on-chain commitment first.
  - **Settle** (anyone) and **Claim** (shows tokens, refund and forfeit
    share).
  - A results table after settlement.
- **`/launch` Launch (sellers):** token, supply, reserve, bidding and reveal
  windows. One Adena transaction approves SEALED for the supply (if
  needed) and calls `CreateAuction` on v2. The TAVERN demo token has a
  "Get 10,000 test TAVERN" button.

**Which tokens can be launched.** Any GRC20 that is:
1. registered in `r/nt/grc20reg`. SEALED finds tokens by their registry key
   (`<realm path>.<SYMBOL>`) and pulls the supply with the registry's
   `TransferFrom`;
2. in a realm that exposes the standard `Approve(spender, amount)`. A
   wallet can't approve through the registry (its write functions only
   accept calls from realms), so the page calls the token realm's own
   `Approve`. TAVERN and `wugnot` (`gno.land/r/gnoland/wugnot.wugnot`) both
   qualify.

Amounts are in the token's base units, so for a token with decimals the
page says so.

**First-time help.** Without Adena, a banner links to the install page (you
can still browse). With Adena but under 1 GNOT, a banner links to the
faucet with your address and "pick Onyx". The layout is tested at phone
width (390 px) with no sideways scrolling.

## How the page reads the chain

- **v2:** exported JSON reads: `GetAuctions(offset, limit)`, `GetAuction(id)`,
  `GetBid(id, addr)`, `GetBids(id, offset, limit)`. Amounts come as plain
  digit strings and are parsed to `BigInt`.
- **v1:** no exported reads, so the page reads v1 through `vm/qeval` with
  the realm's internal names, read-only. This only matters for the archived
  v1 auction.
- **Tokens:** `r/nt/grc20reg` `Get(key)` for symbol, decimals, balance and
  allowance. GNOT balance comes from the `bank/balances` query.

The v2 read functions resolved everything that was on the "missing" list
(count, auction, bid with outcome, paged bidders, plain numbers).

## Screenshots

| Desktop | Phone |
|---|---|
| ![Home](../docs/img/web-home.png) | ![Home on a phone](../docs/img/web-home-phone.png) |
| ![v2 auction #1 results](../docs/img/web-v2-results.png) | ![Results on a phone](../docs/img/web-v2-results-phone.png) |
| ![Launch page](../docs/img/web-launch.png) | ![Faucet hint for a new wallet](../docs/img/web-launch-phone-faucet.png) |
