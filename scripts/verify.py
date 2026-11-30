#!/usr/bin/env python3
"""Independently re-check a SEALED auction from chain state.

Reads the auction and every bid straight from a Gno RPC node, recomputes the
clearing price, every fill, cost, refund and forfeit share with its own
implementation of the rules (nothing here calls the realm's settlement code),
and compares with what the realm recorded. Prints MATCH or MISMATCH and exits
0 or 1.

    scripts/verify.py --realm gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v1 --id 1
    scripts/verify.py --realm gno.land/r/g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40/sealed/v2 --id 1

v2 exposes GetAuction / GetBids (JSON) and stores reveal salts, so the
verifier also re-hashes every revealed bid against its commitment. v1 has no
exported reads, so the verifier reads its fields through vm/qeval, and v1 kept
no salts, so that one check is skipped for v1 (the realm checked each reveal
when it accepted it).

Python 3 standard library only.
"""
import argparse
import base64
import hashlib
import json
import re
import sys
import urllib.request

DEFAULT_RPC = "https://rpc.onyx.testnets.gno.land"
FORFEIT_PERCENT = 10


# ---------------------------------------------------------------------------
# RPC

class Chain:
    def __init__(self, rpc):
        self.rpc = rpc.rstrip("/").removesuffix(":443")

    def query(self, path, data):
        body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "abci_query",
                           "params": {"path": path, "data": base64.b64encode(data.encode()).decode()}})
        req = urllib.request.Request(self.rpc, body.encode(), {"content-type": "application/json"})
        with urllib.request.urlopen(req, timeout=60) as r:
            res = json.load(r)["result"]["response"]["ResponseBase"]
        if res.get("Error"):
            raise RuntimeError(f"{path} {data}: {res.get('Log', '')[:300]}")
        return base64.b64decode(res["Data"]).decode() if res.get("Data") else ""

    def qeval(self, realm, expr):
        return self.query("vm/qeval", f"{realm}.{expr}")


def gno_string(lit):
    """First value of a qeval result, e.g. ("abc" string) -> abc."""
    m = re.match(r'^\(("(?:[^"\\]|\\.)*") string\)', lit.strip())
    if not m:
        raise ValueError("unexpected qeval value: " + lit[:120])
    return json.loads(m.group(1))


def gno_scalar(lit):
    m = re.match(r"^\(([^ ]+) [\w.]+\)", lit.strip())
    if not m:
        raise ValueError("unexpected qeval value: " + lit[:120])
    return m.group(1)


# ---------------------------------------------------------------------------
# Readers: both return (auction dict, list of bid dicts) with plain ints.

def read_v2(chain, realm, aid):
    a = json.loads(gno_string(chain.qeval(realm, f"GetAuction({aid})")))
    bids, offset = [], 0
    while True:
        page = json.loads(gno_string(chain.qeval(realm, f"GetBids({aid}, {offset}, 50)")))
        bids += page["bids"]
        offset += len(page["bids"])
        if not page["bids"] or offset >= page["total"]:
            break
    ints = ("supply", "reservePrice", "clearingPrice", "sold", "raised", "forfeits", "burned")
    for k in ints:
        a[k] = int(a[k])
    for b in bids:
        for k in ("deposit", "price", "amount", "filled", "cost", "refund", "forfeitShare"):
            b[k] = int(b[k])
    return a, bids


def read_v1(chain, realm, aid):
    A = f"mustGetAuction({aid})"
    fields = ["Supply", "ReservePrice", "clearingPrice", "sold", "raised", "forfeits", "burned"]
    expr = ' + "|" + '.join([f"formatInt({A}.{f})" for f in fields] + [f"check({A}.settled)"])
    vals = gno_string(chain.qeval(realm, expr)).split("|")
    num = lambda s: int(s.replace(",", ""))
    a = dict(zip(["supply", "reservePrice", "clearingPrice", "sold", "raised", "forfeits", "burned"], map(num, vals[:7])))
    a["settled"] = vals[7] == "✓"
    a["id"] = aid
    n = int(gno_scalar(chain.qeval(realm, f"{A}.bids.Size()")))
    bids = []
    for i in range(n):
        addr = gno_string(chain.qeval(realm, f"{A}.bids.GetByIndex({i})"))
        B = f'{A}.getBid("{addr}")'
        O = f"{A}.outcomeOf({B})"
        parts = [f"{B}.Commitment", f"formatInt({B}.Deposit)", f"check({B}.Revealed)", f"formatInt({B}.Price)",
                 f"formatInt({B}.Amount)", f"formatInt({O}.Filled)", f"formatInt({O}.Cost)",
                 f"formatInt({O}.Refund)", f"formatInt({O}.ForfeitShare)"]
        v = gno_string(chain.qeval(realm, ' + "|" + '.join(parts))).split("|")
        bids.append({"bidder": addr, "commitment": v[0], "deposit": num(v[1]), "revealed": v[2] == "✓",
                     "price": num(v[3]), "amount": num(v[4]), "salt": "", "filled": num(v[5]),
                     "cost": num(v[6]), "refund": num(v[7]), "forfeitShare": num(v[8])})
    return a, bids


# ---------------------------------------------------------------------------
# Independent settlement

def sha256_hex(s):
    return hashlib.sha256(s.encode()).hexdigest()


def forfeit_of(d):
    return d // 100 * FORFEIT_PERCENT + (d % 100) * FORFEIT_PERCENT // 100


def recompute(a, bids, version):
    supply, reserve = a["supply"], a["reservePrice"]
    want = (lambda b: min(b["amount"], supply)) if version == "v2" else (lambda b: b["amount"])
    fill = {b["bidder"]: 0 for b in bids}
    forfeits = sum(forfeit_of(b["deposit"]) for b in bids if not b["revealed"])
    valid = sorted((b for b in bids if b["revealed"] and b["price"] >= reserve),
                   key=lambda b: (-b["price"], b["bidder"]))
    remaining, clearing, i = supply, 0, 0
    while i < len(valid) and remaining > 0:
        price = valid[i]["price"]
        level = [b for b in valid[i:] if b["price"] == price]
        demand = sum(want(b) for b in level)
        if demand <= remaining:
            for b in level:
                fill[b["bidder"]] = want(b)
            remaining -= demand
            clearing = price
        else:
            base = {b["bidder"]: want(b) * remaining // demand for b in level}
            for b in level:
                fill[b["bidder"]] = base[b["bidder"]]
            if version == "v2":
                # Largest remainder; exact ties broken by a hash of all revealed salts.
                msg = f"sealed/tiebreak/v2|{a['id']}" + "".join(
                    f"|{b['bidder']}:{b['salt']}" for b in sorted(bids, key=lambda b: b["bidder"]) if b["revealed"])
                seed = sha256_hex(msg)
                order = sorted(level, key=lambda b: (-(want(b) * remaining % demand), sha256_hex(seed + "|" + b["bidder"])))
                for b in order[: remaining - sum(base.values())]:
                    fill[b["bidder"]] += 1
                clearing = price
            elif sum(base.values()) > 0:
                clearing = price  # v1: rounding dust stays unsold
            remaining = 0
        i += len(level)
    sold = sum(fill.values())
    out = {}
    for b in bids:
        f = fill[b["bidder"]]
        if b["revealed"]:
            cost = f * clearing
            share = f * forfeits // sold if sold and f else 0
            out[b["bidder"]] = {"filled": f, "cost": cost, "refund": b["deposit"] - cost, "forfeitShare": share}
        else:
            out[b["bidder"]] = {"filled": 0, "cost": 0, "refund": b["deposit"] - forfeit_of(b["deposit"]), "forfeitShare": 0}
    shared = sum(o["forfeitShare"] for o in out.values())
    totals = {"clearingPrice": clearing, "sold": sold, "raised": clearing * sold,
              "forfeits": forfeits, "burned": forfeits - shared}
    return totals, out


# ---------------------------------------------------------------------------

def gnot(u):
    s = f"{u // 1_000_000:,}"
    frac = f"{u % 1_000_000:06d}".rstrip("0")
    return f"{s}.{frac} GNOT" if frac else f"{s} GNOT"


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    p.add_argument("--rpc", default=DEFAULT_RPC)
    p.add_argument("--realm", required=True)
    p.add_argument("--id", type=int, required=True)
    args = p.parse_args()
    version = "v2" if args.realm.rstrip("/").endswith("/v2") else "v1"
    chain = Chain(args.rpc)
    a, bids = (read_v2 if version == "v2" else read_v1)(chain, args.realm, args.id)

    print(f"SEALED {version} auction #{args.id} on {args.rpc}")
    print(f"  realm   {args.realm}")
    print(f"  supply  {a['supply']}  reserve {gnot(a['reservePrice'])}  bids {len(bids)}"
          f" ({sum(b['revealed'] for b in bids)} revealed)")
    if not a["settled"]:
        print("not settled yet: nothing to verify")
        return 1

    problems = []
    if version == "v2":
        for b in bids:
            if b["revealed"]:
                h = sha256_hex(f"{b['bidder']}|{b['price']}|{b['amount']}|{b['salt']}")
                if h != b["commitment"]:
                    problems.append(f"commitment mismatch for {b['bidder']}")
        print(f"  commitments re-hashed: {sum(b['revealed'] for b in bids)} revealed bids checked")
    else:
        print("  commitments: v1 stores no salts, so they are not re-hashed (the realm checked each reveal)")

    totals, out = recompute(a, bids, version)
    print("\n  totals            recomputed        on chain")
    for k, v in totals.items():
        chain_v = a[k]
        ok = "ok" if v == chain_v else "DIFF"
        show = (lambda x: gnot(x)) if k != "sold" else str
        print(f"  {k:14s} {show(v):>16s}  {show(chain_v):>16s}  {ok}")
        if v != chain_v:
            problems.append(f"{k}: recomputed {v}, chain {chain_v}")

    print("\n  bidder                 bid          want  won   pays          refund        share    check")
    for b in sorted(bids, key=lambda b: (not b["revealed"], -b["price"], b["bidder"])):
        mine = out[b["bidder"]]
        diffs = [k for k in ("filled", "cost", "refund", "forfeitShare") if mine[k] != b[k]]
        price = gnot(b["price"]) if b["revealed"] else "sealed"
        print(f"  {b['bidder'][:10]}…{b['bidder'][-4:]}  {price:>12s} {b['amount'] if b['revealed'] else '-':>5} "
              f"{mine['filled']:>4}  {gnot(mine['cost']):>12s}  {gnot(mine['refund']):>12s}  "
              f"{gnot(mine['forfeitShare']):>9s}  {'ok' if not diffs else 'DIFF ' + ','.join(diffs)}")
        problems += [f"{b['bidder']} {k}: recomputed {mine[k]}, chain {b[k]}" for k in diffs]

    print()
    if problems:
        print("MISMATCH")
        for pr in problems:
            print("  -", pr)
        return 1
    print("MATCH: the realm's results equal an independent recomputation from the revealed bids.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
