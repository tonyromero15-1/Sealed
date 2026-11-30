# SEALED v2: live auction on onyx-1

The first auction on
`gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v2`, run on
2026-11-30 with `scripts/demo-onyx.sh`. It was built to exercise v2's new
tie rule on the real chain.

Realm page: https://onyx.testnets.gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v2:auction/1

Setup: 8 TAVERN, reserve 0.1 GNOT, 10 min commit window, 10 min reveal
window. Everyone reveals.

| Bidder | Sealed bid | Deposit |
|---|---|---:|
| bidder1 | 0.5 GNOT × 3 | 2 GNOT (over-deposit) |
| bidder2 | 0.3 GNOT × 3 | 0.9 GNOT |
| bidder3 | 0.3 GNOT × 3 | 0.9 GNOT |

bidder1 takes 3, leaving 5 for bidder2 and bidder3, who tie at 0.3 wanting
3 each. Pro-rata gives each 2.5, so each gets 2 and one unit is left.
**v1 would have left it unsold.** v2 gives it to the largest remainder.
The two remainders are equal, so the unit goes to the lower tie rank,
sha256(seed|address), where the seed is a hash of every revealed salt.
That outcome was computed from the revealed salts **before** settlement
(bidder3), then compared with what the chain did.

```
sealed: gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v2 (g138cdtlwqjq4c3d9qrcue27ca4sv8v09wzf288y)
seller: g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40
bidder1: g16cyxw8jdpj8wy2gqd0kr0v77x84fpjc673dely
bidder2: g1k2trtw2n2nezjap8hewgcxzs6878h2e0xh0enm
bidder3: g1vmyhlck6znd3al9rqfeghl7ewcuffl0l3r36h6
```

## Result

| Check | Predicted before settling | On onyx-1 |
|---|---|---|
| Clearing price | 0.3 GNOT | 0.3 GNOT ✅ |
| Sold | **8 of 8** (v1 would sell 7) | 8 ✅ |
| bidder1 (0.5 × 3) | 3 TAVERN, pays 0.9, gets 1.1 GNOT back | 3, 0.9, 1.1 ✅ |
| Tie-break unit | **bidder3** (lower rank from the revealed salts) | bidder3 ✅ |
| bidder3 (0.3 × 3) | 3 TAVERN, pays 0.9, 0 back | 3, 0.9, 0 ✅ |
| bidder2 (0.3 × 3) | 2 TAVERN, pays 0.6, 0.3 back | 2, 0.6, 0.3 ✅ |
| Seller | 2.4 GNOT, 0 unsold | 2.4 GNOT, escrow 0 ✅ |
| Commitments | re-hash from stored salts | 3 of 3 match ✅ |

(The TAVERN balances below include tokens these bidders won in v1 auction
#1: bidder1 4 + 3 = 7, bidder2 4 + 2 = 6.)

## Independent check (`scripts/verify.py`)

```
SEALED v2 auction #1 on https://rpc.onyx.testnets.gno.land
  realm   gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v2
  supply  8  reserve 0.1 GNOT  bids 3 (3 revealed)
  commitments re-hashed: 3 revealed bids checked

  totals            recomputed        on chain
  clearingPrice          0.3 GNOT          0.3 GNOT  ok
  sold                          8                 8  ok
  raised                 2.4 GNOT          2.4 GNOT  ok
  forfeits                 0 GNOT            0 GNOT  ok
  burned                   0 GNOT            0 GNOT  ok

  bidder                 bid          want  won   pays          refund        share    check
  g16cyxw8jd…dely      0.5 GNOT     3    3      0.9 GNOT      1.1 GNOT     0 GNOT  ok
  g1k2trtw2n…0enm      0.3 GNOT     3    2      0.6 GNOT      0.3 GNOT     0 GNOT  ok
  g1vmyhlck6…36h6      0.3 GNOT     3    3      0.9 GNOT        0 GNOT     0 GNOT  ok

MATCH: the realm's results equal an independent recomputation from the revealed bids.
```

## Every transaction

| # | Step | Height | Tx hash |
|---:|---|---:|---|
| 1 | fund bidder1 | 1530391 | `5d0b1d69cc16ee64507fc44cdf8cb0fa988bb5c92b5cd74814ad669373726970` |
| 2 | fund bidder2 | 1530392 | `72c1c86d36ea4b5b07b5bd9405d2f9078e551a776508703968479b9ea5eb1999` |
| 3 | fund bidder3 | 1530393 | `32530ec2185170c1fd7d06ccbc583a7f289ca02f3a8b96ff1ea17f1c5de649f7` |
| 4 | tavern.Faucet | 1530394 | `655f5811080c64bab68492ec41c777a2bf154757d5837fc015e166276598b586` |
| 5 | tavern.Approve | 1530395 | `73e5bc4bb81981c2bb59635bbdeda91dcd1a76b6b41a4737806f78a2f1631a4a` |
| 6 | CreateAuction | 1530396 | `33a2a56b5d198cb2f6667b4ed0ef5fba11f4ba880d9eeb81c33dca9da136c2de` |
| 7 | Commit bidder1 | 1530398 | `4cd73e1e88e05f94b3922230d00eaf4326438804e9963055c57e45e9c141823b` |
| 8 | Commit bidder2 | 1530399 | `44f6f2310b73aa175fc5ad092ff5a282a99b4fc2265ccd6dfdf6c2f3d5f87c5a` |
| 9 | Commit bidder3 | 1530400 | `c6182494a373219619273e3d0bac9aa3684b5719336d31e87153720ce1a80ef7` |
| 10 | Reveal bidder1 | 1530569 | `b3580536a46ac549d61cde6f689245dd467771c9a684f06b9bc6f9458d1cb585` |
| 11 | Reveal bidder2 | 1530570 | `30d8290f24187456083737c8b48c8b21e6f22d1d8bd6883fd27b9049349a8f45` |
| 12 | Reveal bidder3 | 1530571 | `a9db4ce8df9bbe8eab6a6aece571cabca72dc00174174a7d058cd5b8c38355d6` |
| 13 | Settle | 1530738 | `54454dd13b3beb45094f3b4aebb6c80e6793c5ff28258e607de27b9960a5f2c1` |
| 14 | Claim bidder1 | 1530740 | `639d03c32f87d33400e714b2a1fdd95de276969d8cbc9693f78339b16f43e348` |
| 15 | Claim bidder2 | 1530741 | `a8313e163864e0b0850c5387b9089d043a429d261e95e9e3d22efe39a6b6bb50` |
| 16 | Claim bidder3 | 1530742 | `158f7ee5dd0c71923acb9caf1a834fca31db622ade9dbb9203d7eab514f27b7b` |
| 17 | Claim seller | 1530743 | `19d3e07b7d3612d2ca6f376a096a3f83cff9fc1493cdeb49b12aba013eee70df` |

## Pages

### Commit phase (3 sealed bids)

```markdown
# Auction #1: 8 TAVERN

[← All auctions](/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v2)

**🔒 Commit** · 9m 48s left

- **Token:** `gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/tavern/v1.TAVERN`
- **Seller:** `g15xk7p2…fj40`
- **Supply:** 8 TAVERN
- **Reserve price:** 0.1 GNOT per TAVERN
- **Commit ends:** 2026-11-30 18:45:32 UTC
- **Reveal ends:** 2026-11-30 18:55:32 UTC

## 🔒 3 sealed bids

Bid contents stay hidden. Only the count is public.

**To bid:** compute `sha256(yourAddress|price|amount|salt)` on your own machine, then call `Commit(1, <hash>)` and send a GNOT deposit of at least price × amount (deposit more to hide your bid size; the extra is refunded).
```

### Reveal phase

```markdown
# Auction #1: 8 TAVERN

[← All auctions](/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v2)

**🔓 Reveal** · 9m 40s left

- **Token:** `gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/tavern/v1.TAVERN`
- **Seller:** `g15xk7p2…fj40`
- **Supply:** 8 TAVERN
- **Reserve price:** 0.1 GNOT per TAVERN
- **Commit ends:** 2026-11-30 18:45:32 UTC
- **Reveal ends:** 2026-11-30 18:55:32 UTC

## 🔓 Reveal phase

**3 of 3** sealed bids revealed.

Call `Reveal(1, price, amount, salt)` before the window closes. A bid that is never revealed loses 10% of its deposit.
```

### Settled and claimed

```markdown
# Auction #1: 8 TAVERN

[← All auctions](/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v2)

**✅ Settled**

- **Token:** `gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/tavern/v1.TAVERN`
- **Seller:** `g15xk7p2…fj40`
- **Supply:** 8 TAVERN
- **Reserve price:** 0.1 GNOT per TAVERN
- **Commit ends:** 2026-11-30 18:45:32 UTC
- **Reveal ends:** 2026-11-30 18:55:32 UTC

## ✅ Results

| Clearing price | Sold | Total raised |
|---:|---:|---:|
| **0.3 GNOT** | 8 / 8 TAVERN | 2.4 GNOT |

Every winner pays **0.3 GNOT per TAVERN**, the lowest accepted bid, however high they bid and whenever they committed.

- **Seller proceeds:** 2.4 GNOT (claimed ✓)
- **Unsold, back to seller:** 0 TAVERN

### Bids

| Bidder | Bid price | Wanted | Won | Pays | Refund | Forfeit share | Result | Claimed |
|---|---:|---:|---:|---:|---:|---:|---|:---:|
| `g16cyxw8…dely` | 0.5 GNOT | 3 | 3 | 0.9 GNOT | 1.1 GNOT | — | 🏆 Won | ✓ |
| `g1k2trtw…0enm` | 0.3 GNOT | 3 | 2 | 0.6 GNOT | 0.3 GNOT | — | 🌗 Partial fill | ✓ |
| `g1vmyhlc…36h6` | 0.3 GNOT | 3 | 3 | 0.9 GNOT | 0 GNOT | — | 🏆 Won | ✓ |

Winners and refunds: call `Claim(1)`.
```

## Balances after claims

```
seller: "260672700ugnot" / TAVERN (19984 int64)
bidder1: "6732200ugnot" / TAVERN (7 int64)
bidder2: "7039900ugnot" / TAVERN (6 int64)
bidder3: "7431200ugnot" / TAVERN (3 int64)
sealed escrow TAVERN: (0 int64)
```
