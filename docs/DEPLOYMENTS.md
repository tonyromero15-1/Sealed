# Deployments

## sealed/v2 on onyx-1 (2026-11-30)

| Package | Height | Tx hash (hex) | Status |
|---|---:|---|---|
| `gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v2` | 1,530,364 | `c5210a3870e1356024372f03a5a7511fda417d5496cb03bcb4c9c6ed1a340bba` | **live**; gpas: `passed 2026-11-30T18:33:47Z` |

- Source: commit `ff4441f`, folder `realms/sealed/v2`, uploaded source-only
  (`read.gno render.gno sealed.gno settle.gno gnomod.toml`).
- Gas: 52.4M at submission, 66M measured for a full deploy on a local chain
  (the enable budget is 100M).
- Storage deposit: 5.3 GNOT. Total cost 5.4 GNOT.
- Approval was automatic. Onyx's approver now runs in automatic mode
  ("packages that pass the checks are enabled automatically"), and v2 went
  from parked to live about 1.5 minutes after submission.
- v1 and tavern/v1 are untouched. v1 stays live as the record of auction #1.

### What changed from v1

| Area | v1 | v2 |
|---|---|---|
| Reads | none exported (frontends read internals via `vm/qeval`) | `AuctionCount`, `GetAuction`, `GetAuctions(offset, limit)`, `GetBid`, `GetBids(offset, limit)` return JSON: ids, counts and times as numbers, amounts as plain digit strings |
| Tie at the clearing price | each tied bid gets floor(share). Units lost to rounding stay unsold, so **a level can sell nothing** (e.g. 2 bidders tie for the last 1 unit) | floor(share) plus largest remainder, with exact ties broken by a hash of all revealed salts. The whole remaining supply sells, and commit or reveal time never matters |
| Over-asking | a bid for more than the supply took a bigger pro-rata share of a tied level | a bid counts for at most the supply |
| Phase length | any length; a 1-second reveal window was accepted | each phase at least 60 s, at most 30 days |
| Reveal salts | not stored | stored, so anyone can re-hash every revealed commitment (`scripts/verify.py`) |
| Unrevealed bid, before the reveal window closes | read as "No reveal (-10%)" | reads as "Sealed" (full deposit) until the window closes |

Unchanged: the commitment format, the deposit rules, the 10% forfeit
shared by winners and burned if nobody wins, the pull-pattern claims, and
the 200-bid cap.

## onyx-1 (2026-11-26)

Deployer: `g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40` (testnet-only key)
Source: commit `9f07bf4`, uploaded with `scripts/deploy-onyx.sh` (source files
only, no `_test.gno`).

| Package | Height | Tx hash (hex) | Status |
|---|---:|---|---|
| `gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/tavern/v1` | 1,435,523 | `ad847bdebfa818eafecdc553254eb7fd47930b97c2af8ffe498fa86d36641558` | **live** |
| `gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v1` | 1,435,526 | `f354739e4688f85eafc28ef4e9ee1406a075176ada9875776cb939c790fd5961` | **live** |

The same hashes in base64, as gnokey prints them:
`rYR73r+oGOr+zcVTJU63/UeTC5fCr4/+SY+obTZkFVg=` (tavern) and
`81RznkaI+F6vwo706e4UBqB1F2ramHV3bLk5x5D9WWE=` (sealed).

Each submission cost 0.1 GNOT in gas. Both were parked (inert) at first and
were **enabled by an approver by 2026-11-27**. The storage deposit was taken
then: 5.81 GNOT for both (balance 299.8 → 293.99 GNOT).

Live pages:
- https://onyx.testnets.gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v1
- https://onyx.testnets.gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/tavern/v1

SEALED realm address (sellers approve this on their token):
`g19ewgjgpz7duvzr7w9wk356yclhu40gs00wr6wl`.
Token key for `CreateAuction`:
`gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/tavern/v1.TAVERN`.

When deployed, 162 packages were parked on Onyx (`vm/qinertpaths`).

### Check status

```sh
gnokey query vm/qpkgmeta_json --data "gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v1" \
  -remote https://rpc.onyx.testnets.gno.land:443
# "status":"live"                        -> enabled
# "status":"inert" ... "pending":true    -> still parked
# Live pages render at:
#   https://onyx.testnets.gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v1
```

These paths are now fixed. Fixes ship as `v2` next to them (and need a new
approval, so deploy early).
