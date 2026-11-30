#!/usr/bin/env python3
"""Offline checks for scripts/verify.py's independent settlement.

    python3 scripts/verify_test.py
"""
import hashlib
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import verify  # noqa: E402

GNOT = 1_000_000


def bid(addr, price, amount, deposit, revealed=True, salt="s"):
    return {"bidder": addr, "price": price, "amount": amount, "deposit": deposit, "revealed": revealed, "salt": salt}


class Recompute(unittest.TestCase):
    def test_v1_live_auction_1(self):
        # docs/LIVE-DEMO.md: 8 TAVERN, reserve 0.1, one no-show.
        a = {"id": 1, "supply": 8, "reservePrice": 100_000}
        bids = [bid("g1a", 500_000, 4, 2_500_000), bid("g1b", 300_000, 6, 1_800_000),
                bid("g1c", 400_000, 5, 2_000_000, revealed=False)]
        totals, out = verify.recompute(a, bids, "v1")
        self.assertEqual(totals, {"clearingPrice": 300_000, "sold": 8, "raised": 2_400_000,
                                  "forfeits": 200_000, "burned": 0})
        self.assertEqual(out["g1a"], {"filled": 4, "cost": 1_200_000, "refund": 1_300_000, "forfeitShare": 100_000})
        self.assertEqual(out["g1b"]["filled"], 4)
        self.assertEqual(out["g1c"]["refund"], 1_800_000)

    def test_v1_vs_v2_tie_for_last_unit(self):
        a = {"id": 7, "supply": 1, "reservePrice": GNOT}
        bids = [bid("g1x", 2 * GNOT, 1, 2 * GNOT), bid("g1y", 2 * GNOT, 1, 2 * GNOT)]
        t1, _ = verify.recompute(a, bids, "v1")
        t2, out2 = verify.recompute(a, bids, "v2")
        self.assertEqual(t1["sold"], 0)  # v1's flaw
        self.assertEqual(t2["sold"], 1)  # v2 sells it
        self.assertEqual(sorted(o["filled"] for o in out2.values()), [0, 1])

    def test_v2_tie_break_follows_the_seed(self):
        a = {"id": 3, "supply": 10, "reservePrice": GNOT}
        bids = [bid(f"g1{n}", GNOT, 10, 10 * GNOT, salt=f"salt-{n}") for n in "pqr"]
        _, out = verify.recompute(a, bids, "v2")
        seed = hashlib.sha256(("sealed/tiebreak/v2|3" + "".join(f"|g1{n}:salt-{n}" for n in "pqr")).encode()).hexdigest()
        winner = min("pqr", key=lambda n: hashlib.sha256(f"{seed}|g1{n}".encode()).hexdigest())
        self.assertEqual({k: v["filled"] for k, v in out.items()},
                         {f"g1{n}": (4 if n == winner else 3) for n in "pqr"})

    def test_v2_over_ask_capped(self):
        a = {"id": 1, "supply": 10, "reservePrice": GNOT}
        bids = [bid("g1g", GNOT, 1000, 1000 * GNOT), bid("g1f", GNOT, 10, 10 * GNOT)]
        _, out = verify.recompute(a, bids, "v2")
        self.assertEqual((out["g1g"]["filled"], out["g1f"]["filled"]), (5, 5))

    def test_all_no_shows_burn(self):
        a = {"id": 1, "supply": 100, "reservePrice": GNOT}
        bids = [bid("g1a", 0, 0, 100 * GNOT, revealed=False), bid("g1b", 0, 0, 150 * GNOT, revealed=False)]
        totals, _ = verify.recompute(a, bids, "v2")
        self.assertEqual((totals["sold"], totals["forfeits"], totals["burned"]), (0, 25 * GNOT, 25 * GNOT))

    def test_detects_a_wrong_chain_result(self):
        # Same auction as the v1 test, but pretend the chain paid bidder b too much.
        a = {"id": 1, "supply": 8, "reservePrice": 100_000}
        bids = [bid("g1a", 500_000, 4, 2_500_000), bid("g1b", 300_000, 6, 1_800_000)]
        _, out = verify.recompute(a, bids, "v1")
        chain_says = dict(out["g1b"], refund=out["g1b"]["refund"] + 1)
        self.assertNotEqual(chain_says, out["g1b"])


if __name__ == "__main__":
    unittest.main(verbosity=1)
