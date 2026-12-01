import { useEffect, useMemo, useState } from "react";
import { MIN_PHASE_SECS, REALM_V2, TAVERN_KEY, TAVERN_REALM } from "../config";
import { useLoader } from "../hooks";
import { sendCall, sendCalls, type Call } from "../lib/adena";
import { formatGNOT, formatInt, parseGNOT, parseUnits } from "../lib/format";
import { parseScalar, qeval } from "../lib/rpc";
import { realmAddress } from "../lib/sealed";
import { tokenAllowance, tokenBalance, tokenInfo } from "../lib/tokens";
import { Link, Mono, Notice } from "./ui";

// Seller flow: pick a GRC20, set supply, reserve and windows, then one Adena
// transaction that approves SEALED for the supply (if needed) and creates
// the auction on v2.
export function LaunchPage({ address, onConnect }: { address: string | null; onConnect: () => void }) {
  const [tokenChoice, setTokenChoice] = useState<"tavern" | "custom">("tavern");
  const [customKey, setCustomKey] = useState("");
  const key = tokenChoice === "tavern" ? TAVERN_KEY : customKey.trim();
  const [supply, setSupply] = useState("100");
  const [reserve, setReserve] = useState("0.05");
  const [commitMin, setCommitMin] = useState("10");
  const [revealMin, setRevealMin] = useState("10");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: number | null; hash: string } | null>(null);

  // The v2 realm address sellers approve (also tells us v2 is live).
  const v2 = useLoader(() => realmAddress(REALM_V2), [], 60_000);
  const sealedAddr = v2.data;

  const tok = useLoader(
    async () => {
      if (!key) return null;
      const info = await tokenInfo(key);
      if (!address || !sealedAddr) return { info, balance: null, allowance: null };
      const [balance, allowance] = await Promise.all([tokenBalance(key, address), tokenAllowance(key, address, sealedAddr)]);
      return { info, balance, allowance };
    },
    [key, address, sealedAddr],
    8_000,
  );

  type Form =
    | { ok: true; supply: bigint; reserve: bigint; commitSecs: number; revealSecs: number }
    | { ok: false; error: string };
  const form = useMemo((): Form => {
    try {
      const s = parseUnits(supply);
      const r = parseGNOT(reserve);
      const cm = Number(commitMin);
      const rm = Number(revealMin);
      if (!(cm * 60 >= MIN_PHASE_SECS + 60 && rm * 60 >= MIN_PHASE_SECS)) throw new Error("each window must be at least 2 minutes for bidding and 1 for revealing");
      if (cm > 30 * 24 * 60 || rm > 30 * 24 * 60) throw new Error("each window can last at most 30 days");
      return { ok: true, supply: s, reserve: r, commitSecs: Math.round(cm * 60), revealSecs: Math.round(rm * 60) };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  }, [supply, reserve, commitMin, revealMin]);

  useEffect(() => setDone(null), [key]);

  const t = tok.data;
  const short = t && t.balance !== null && form.ok && t.balance < form.supply;
  const needsApprove = t && t.allowance !== null && form.ok && t.allowance < form.supply;

  const faucet = async () => {
    if (!address) return;
    setBusy("faucet");
    setErr(null);
    try {
      await sendCall(address, TAVERN_REALM, "Faucet", []);
      setTimeout(tok.refresh, 3000);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const launch = async () => {
    if (!address || !sealedAddr || !t || !form.ok) return;
    setBusy("launch");
    setErr(null);
    try {
      // Times are block time. A small buffer covers signing and inclusion.
      const now = Math.floor(Date.now() / 1000);
      const commitEnd = now + form.commitSecs + 20;
      const revealEnd = commitEnd + form.revealSecs;
      const calls: Call[] = [];
      if (needsApprove) calls.push({ pkgPath: t.info.realm, func: "Approve", args: [sealedAddr, form.supply.toString()] });
      calls.push({
        pkgPath: REALM_V2.path,
        func: "CreateAuction",
        args: [key, form.supply.toString(), form.reserve.toString(), String(commitEnd), String(revealEnd)],
      });
      const hash = await sendCalls(address, calls);
      // The new auction is the newest one; find it once the tx is in a block.
      let id: number | null = null;
      for (let i = 0; i < 8 && id === null; i++) {
        await new Promise((r) => setTimeout(r, 2500));
        try {
          const n = Number(parseScalar(await qeval(REALM_V2.path, "AuctionCount()")));
          const lit = await qeval(REALM_V2.path, `GetAuction(${n})`);
          if (lit.includes(address) && lit.includes(key)) id = n;
        } catch {
          /* not yet */
        }
      }
      setDone({ id, hash });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <Link to="/" className="w-fit text-sm text-ink-300 hover:text-seal">← All auctions</Link>
      <div>
        <div className="eyebrow mb-2">For sellers</div>
        <h1 className="font-display text-5xl leading-none text-ink-100 sm:text-6xl">Launch a token</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-300">
          Sell a fixed supply of your GRC20 in a sealed-bid auction. Buyers can't see each other's bids, and everyone who
          wins pays the same price, so there's nothing for bots to snipe. Unsold tokens come back to you.
        </p>
      </div>

      {v2.error && <Notice tone="warn">SEALED v2 isn't readable on chain right now ({v2.error}). Launching is disabled until it is.</Notice>}

      <div className="card grid gap-6 p-6 sm:p-8">
        <div>
          <span className="label">Token</span>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className={`card flex cursor-pointer items-start gap-3 p-3 ${tokenChoice === "tavern" ? "border-seal/60" : ""}`}>
              <input type="radio" className="mt-1 accent-[#f5a524]" checked={tokenChoice === "tavern"} onChange={() => setTokenChoice("tavern")} />
              <span>
                <span className="font-medium">TAVERN</span> <span className="text-xs text-ink-500">demo token, free faucet</span>
              </span>
            </label>
            <label className={`card flex cursor-pointer items-start gap-3 p-3 ${tokenChoice === "custom" ? "border-seal/60" : ""}`}>
              <input type="radio" className="mt-1 accent-[#f5a524]" checked={tokenChoice === "custom"} onChange={() => setTokenChoice("custom")} />
              <span>
                <span className="font-medium">Any GRC20</span> <span className="text-xs text-ink-500">by its registry key</span>
              </span>
            </label>
          </div>
          {tokenChoice === "custom" && (
            <div className="mt-3">
              <input className="input" placeholder="gno.land/r/you/mytoken.SYMBOL" value={customKey} onChange={(e) => setCustomKey(e.target.value)} />
              <p className="mt-1 text-xs text-ink-500">
                The token must be registered in r/nt/grc20reg (key = realm path + "." + symbol) and its realm must have
                the standard <span className="font-mono">Approve(spender, amount)</span>. Example: <span className="font-mono">gno.land/r/gnoland/wugnot.wugnot</span>
              </p>
            </div>
          )}
          {key && tok.error && <div className="mt-3"><Notice tone="error">{tok.error}</Notice></div>}
          {t && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <span className="text-ink-300">Symbol <b className="text-ink-100">{t.info.symbol}</b></span>
              {t.info.decimals > 0 && <span className="text-xs text-seal-soft">{t.info.decimals} decimals: amounts below are in base units</span>}
              {t.balance !== null && <span className="text-ink-300">You hold <b className="text-ink-100">{formatInt(t.balance)}</b></span>}
              {tokenChoice === "tavern" && address && (
                <button className="btn-ghost py-1.5" onClick={faucet} disabled={busy !== null}>
                  {busy === "faucet" ? "Waiting for Adena…" : "Get 10,000 test TAVERN"}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className="label">Supply for sale</span>
            <input className="input" inputMode="numeric" value={supply} onChange={(e) => setSupply(e.target.value)} />
          </label>
          <label>
            <span className="label">Reserve price (GNOT per token)</span>
            <input className="input" inputMode="decimal" value={reserve} onChange={(e) => setReserve(e.target.value)} />
            <span className="mt-1 block text-xs text-ink-500">Bids below this never win.</span>
          </label>
          <label>
            <span className="label">Bidding window (minutes)</span>
            <input className="input" inputMode="numeric" value={commitMin} onChange={(e) => setCommitMin(e.target.value)} />
          </label>
          <label>
            <span className="label">Reveal window (minutes)</span>
            <input className="input" inputMode="numeric" value={revealMin} onChange={(e) => setRevealMin(e.target.value)} />
          </label>
        </div>

        {!form.ok && <Notice tone="error">{form.error}</Notice>}
        {short && <Notice tone="warn">You hold fewer {t?.info.symbol} than the supply you want to sell.</Notice>}

        {form.ok && t && (
          <div className="rounded-xl border border-ink-700 bg-ink-950 p-4 text-sm">
            <div className="mb-2 font-semibold">What happens when you press Launch</div>
            <ol className="list-decimal space-y-1 pl-5 text-ink-300">
              {needsApprove && <li>Allow SEALED to take {formatInt(form.supply)} {t.info.symbol} from your wallet (Approve).</li>}
              <li>SEALED moves {formatInt(form.supply)} {t.info.symbol} into escrow and opens auction bidding for {commitMin} min, then reveals for {revealMin} min.</li>
              <li>After it settles, press Claim on the auction page: you get the GNOT raised plus any unsold tokens.</li>
            </ol>
            <p className="mt-2 text-xs text-ink-500">{needsApprove ? "Both steps go in one transaction: one Adena popup." : "Already approved: one transaction."} Reserve {formatGNOT(form.reserve)} per token.</p>
          </div>
        )}

        {!address ? (
          <button className="btn-primary" onClick={onConnect}>Connect Adena to launch</button>
        ) : (
          <button className="btn-primary" onClick={launch} disabled={busy !== null || !t || !sealedAddr || !form.ok || !!short}>
            {busy === "launch" ? "Waiting for Adena…" : "🚀 Launch auction"}
          </button>
        )}
        {err && <Notice tone="error">{err}</Notice>}
        {done && (
          <Notice tone="ok">
            Auction created{done.hash && <> · tx <Mono>{done.hash}</Mono></>}.{" "}
            {done.id ? <Link to={`/auction/v2/${done.id}`} className="font-semibold underline">Open auction #{done.id} →</Link> : "It will appear on the home page in a few seconds."}
          </Notice>
        )}
      </div>
    </section>
  );
}
