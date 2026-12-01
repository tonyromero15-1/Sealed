import { useCallback } from "react";
import { useLoader } from "../hooks";
import { formatGNOT } from "../lib/format";
import { listAuctions, listBids } from "../lib/sealed";

const VERIFY_URL = "https://github.com/tonyromero15-1/Sealed/blob/main/scripts/verify.py";

// Live numbers, read from the chain on every load: auctions settled, GNOT
// sealed in deposits, bids revealed. Every result can be re-checked with
// scripts/verify.py.
export function ProofStrip() {
  const load = useCallback(async () => {
    const { auctions } = await listAuctions();
    const settled = auctions.filter((a) => a.settled).length;
    const revealed = auctions.reduce((n, a) => n + a.revealed, 0);
    const bids = await Promise.all(auctions.slice(0, 30).map((a) => listBids(a.realm, a.id, a.sealedBids)));
    const sealed = bids.flat().reduce((s, b) => s + b.deposit, 0n);
    return { settled, revealed, sealed, total: auctions.length };
  }, []);
  const { data } = useLoader(load, [load], 30_000);

  const items = [
    { k: "auctions settled", v: data ? String(data.settled) : "…" },
    { k: "sealed in bids", v: data ? formatGNOT(data.sealed) : "…" },
    { k: "bids revealed", v: data ? String(data.revealed) : "…" },
  ];
  return (
    <section aria-label="Live numbers from the Onyx chain" className="card grid grid-cols-2 gap-px overflow-hidden bg-ink-700/60 p-0 sm:grid-cols-4">
      {items.map((it) => (
        <div key={it.k} className="bg-ink-900/95 px-5 py-4">
          <div className="num text-2xl font-semibold text-ink-100 sm:text-3xl">{it.v}</div>
          <div className="mt-1 text-xs text-ink-300">{it.k}</div>
        </div>
      ))}
      <a href={VERIFY_URL} target="_blank" rel="noreferrer" className="group bg-ink-900/95 px-5 py-4 transition hover:bg-ink-850">
        <div className="flex items-center gap-2 text-sm font-semibold text-seal">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" /><path d="M8.5 12.2l2.4 2.4 4.6-5" /></svg>
          Every result
        </div>
        <div className="mt-1 text-xs text-ink-300">
          independently verifiable with <span className="font-mono text-ink-100 group-hover:text-seal">verify.py ↗</span>
        </div>
      </a>
      <div className="col-span-2 flex items-center gap-2 bg-ink-900/95 px-5 py-2 text-[11px] text-ink-500 sm:col-span-4">
        <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:hidden" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" /></span>
        live from onyx-1{data ? ` · ${data.total} auctions` : ""}
      </div>
    </section>
  );
}
