# SEALED

**Sealed-bid token launches. Speed becomes worthless.**

| | |
|---|---|
| 🌐 **Live site** | [LIVE SITE: paste the Vercel link here] |
| ⛓️ **Realm on Onyx (v2)** | https://onyx.testnets.gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v2 |
| 🎬 **Demo video** | [DEMO VIDEO: paste the link here] |
| 🏆 Built for | Gnome Tavern hackathon (Gno.land × DoraHacks), written in Gno, live on the `onyx-1` testnet |

## Try it in 2 minutes

1. **Wallet:** install [Adena](https://www.adena.app) (a browser extension) and create an account.
2. **Free test GNOT:** open [faucet.gno.land](https://faucet.gno.land), pick **Onyx**, paste your `g1…` address and request 100 GNOT.
3. **Open the live site** and press **Connect Adena**. The site switches Adena to Onyx for you.
4. **Bid:** open an auction in the 🔒 Commit phase, enter a price and an amount, and press **Seal my bid**. Keep the backup file it downloads, then approve in Adena.
5. **Reveal, then claim:** when the countdown reaches 🔓 Reveal, press **Reveal my bid**. After that window closes, anyone can press **Settle**, and you press **Claim** for your tokens and change.

No auction open? Go to **Launch**, press **Get 10,000 test TAVERN**, and launch your own with short windows (2 min to bid, 1 min to reveal).

## How it works

1. **Commit.** You send only `sha256(you | price | amount | salt)` plus a GNOT deposit. Nobody can see your bid, not even the seller.
2. **Reveal.** After bidding closes, you open your bid. The realm re-hashes it and checks that your deposit covers `price × amount`.
3. **Settle.** Bids fill from the highest price down until the supply runs out. **Every winner pays the same price: the lowest winning bid.** Then everyone pulls their own funds with `Claim`.

## Why sealed bids beat bots

- **On a normal launch, speed is everything.** Bots watch the mempool, buy in the first block, and sell to humans at a markup.
- **Here there is nothing to watch.** Bids are hashes until bidding closes, so there's no price to react to and no order to jump.
- **Speed is worth zero.** Commit time and reveal time never affect who wins or what they pay. Equal bids at the clearing price split pro-rata.
- **There's no reason to overpay.** Winners pay the clearing price, not their own bid, so the best strategy is simply bidding what the token is worth to you.
- **Faking demand doesn't pay.** If a seller sprays fake bids and never reveals them, those bids lose 10% of their deposit, and that goes to the real winners, never to the seller.

## Edge cases handled (50 tests)

| Case | What happens |
|---|---|
| Wrong salt, wrong price, too-small deposit | Reveal rejected |
| Second bid from the same address | Rejected: one sealed bid per address |
| Commit, reveal or settle outside its window | Rejected |
| Bidder never reveals | Loses 10%; the 10% goes to the winners by tokens won, and is burned if nobody wins |
| Zero bids, or nothing at the reserve price | Nothing sells; the seller gets every token back and bidders get full refunds |
| Tie at the clearing price | Pro-rata. Units lost to rounding go to the largest remainders, with exact ties broken by a hash of every revealed salt (no bidder controls it, and timing never matters) |
| More tied bidders than units left | Still sells every unit (this sold nothing in v1; fixed in v2) |
| A bid for more than the whole supply | Counts as the supply, so over-asking can't grab a bigger share |
| Claiming twice, or claiming with nothing owed | Rejected; each party is paid exactly once |
| A stranger settles | Allowed. Settling moves no funds |
| Very short windows | Each phase lasts at least 60 s, at most 30 days |
| A deposit sent through another contract | Rejected: commits must come straight from a wallet |

`gno test ./realms/...` runs them: v1 21, v2 29. Web: `cd web && npm test` (11), including proof that the page hashes bids exactly like the realm.

## Verify any auction yourself

`scripts/verify.py` reads an auction's bids and reveals from the chain, recomputes the clearing price and every payout with its own code, and prints **MATCH** or **MISMATCH**. On v2 it also re-hashes every revealed bid against its commitment.

```sh
python3 scripts/verify.py --realm gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v2 --id 1
python3 scripts/verify.py --realm gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v1 --id 1
# ... MATCH: the realm's results equal an independent recomputation from the revealed bids.
```

## On-chain record (onyx-1)

| What | Where | Proof |
|---|---|---|
| `sealed/v2` (current) | `gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v2` | tx `c5210a38…340bba`, [DEPLOYMENTS](docs/DEPLOYMENTS.md) |
| `sealed/v1` (first version, kept as is) | `…/sealed/v1` | [DEPLOYMENTS](docs/DEPLOYMENTS.md) |
| `tavern/v1` (demo token) | `…/tavern/v1` | [DEPLOYMENTS](docs/DEPLOYMENTS.md) |
| v1 auction #1: 3 bids, 1 no-show | [page](https://onyx.testnets.gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v1:auction/1) | every tx and page in [LIVE-DEMO](docs/LIVE-DEMO.md); verify.py MATCH |
| v2 auction #1: tie-break on chain | [page](https://onyx.testnets.gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v2:auction/1) | winner predicted before settling, then matched: [LIVE-DEMO-V2](docs/LIVE-DEMO-V2.md) |
| v2 auction #2: the demo video's auction | [page](https://onyx.testnets.gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v2:auction/2) | settled at 0.08 GNOT; verify.py MATCH ([LIVE-DEMO-V2](docs/LIVE-DEMO-V2.md#v2-auction-2-the-demo-videos-auction)) |

## Known limitations

- **Reveals are public as they happen.** Later revealers can see earlier bids before deciding to reveal. The 10% forfeit limits this, but it is still information.
- **Deposits are visible** and cap `price × amount`. Bidders can over-deposit to hide their size (the page has a "hide my size" option); the extra is refunded.
- **Future work: encrypted bids** (threshold or timelock encryption), so nothing leaks until settlement and there's no separate reveal step.
- **The token's own realm controls its ledger.** A malicious token could interfere with escrowed tokens. SEALED is as trustworthy as the token being sold.
- **Up to 200 bids per auction**, so `Settle` always fits in a block. Forfeit rounding dust (under 1 ugnot per winner) is burned.

## For developers

```
realms/sealed/v2/  current realm: sealed.gno (entry points), settle.gno (clearing, ties,
                   forfeits), read.gno (JSON reads), render.gno (gnoweb pages), tests
realms/sealed/v1/  first version, byte-for-byte as deployed
realms/tavern/     demo GRC20 with a faucet
web/               the site: Vite + React + Tailwind + Adena (see web/README.md)
scripts/           setup-gno.sh, demo-local.sh, demo-onyx.sh, deploy-onyx.sh, verify.py, ...
docs/              RESEARCH, DEPLOYMENTS, LIVE-DEMO, LIVE-DEMO-V2, LOCAL-DEMO, img/
```

| v2 function | Who | What |
|---|---|---|
| `CreateAuction(token, supply, reservePrice, commitEnd, revealEnd)` | seller | Escrows a GRC20 (by its `grc20reg` key) after the seller approves `Address()` |
| `Commit(id, commitment)` + `-send <deposit>ugnot` | bidder | One sealed bid per address; deposit ≥ 0.1 GNOT |
| `Reveal(id, price, amount, salt)` | bidder | Must match the commitment |
| `Settle(id)` / `Claim(id)` | anyone / each party | Fix the results / pull what you're owed |
| `GetAuctions`, `GetAuction`, `GetBid`, `GetBids`, `AuctionCount` | read-only | JSON (amounts as digit strings) |

Prices are ugnot per token unit (1 GNOT = 1,000,000 ugnot).

```sh
scripts/setup-gno.sh                 # gno tools at Onyx's version
gno test ./realms/...                # realm tests
scripts/demo-local.sh                # full auction on a local chain, then verify.py
cd web && npm install && npm run dev # the site, against Onyx
```

No keys or mnemonics are in this repo. Everything ran with testnet-only keys.
