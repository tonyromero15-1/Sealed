import { motion, useReducedMotion } from "framer-motion";
import { formatGNOT, formatInt, shortAddr } from "../lib/format";
import type { Auction, Bid } from "../lib/sealed";

// The money shot: every revealed bid as a bar, highest price first. A bar is
// as wide as the amount it asked for and as tall as its price; the part that
// was filled is wax-coloured. One glowing line marks the clearing price that
// every winner pays, whatever they bid.
export function ClearingChart({ a, bids, me }: { a: Auction; bids: Bid[]; me: string | null }) {
  const reduce = useReducedMotion();
  const want = (b: Bid) => (b.amount > a.supply ? a.supply : b.amount);
  const shown = bids.filter((b) => b.revealed).sort((x, y) => (x.price === y.price ? x.bidder.localeCompare(y.bidder) : x.price > y.price ? -1 : 1));
  const hidden = bids.length - shown.length;
  if (shown.length === 0) return null;

  const totalWant = shown.reduce((s, b) => s + want(b), 0n);
  const maxX = Number(totalWant > a.supply ? totalWant : a.supply);
  const maxPrice = shown.reduce((m, b) => (b.price > m ? b.price : m), a.reservePrice);
  const maxY = Number(maxPrice) * 1.22 || 1;
  const pctY = (p: bigint) => (Number(p) / maxY) * 100;
  const pctX = (n: bigint | number) => (Number(n) / maxX) * 100;

  let x = 0n;
  const bars = shown.map((b) => {
    const left = x;
    x += want(b);
    return { b, left, w: want(b) };
  });
  const clearingPct = pctY(a.clearingPrice);

  return (
    <div className="mt-6">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div className="eyebrow">Clearing price</div>
        <div className="text-xs text-ink-500">bar width = tokens asked · height = price bid · wax = tokens won</div>
      </div>
      {/* The box (which has real size) triggers the animation when scrolled into view. */}
      <motion.div
        className="relative h-64 rounded-2xl border border-ink-700/70 bg-ink-950/70 sm:h-72"
        initial={reduce ? "show" : "hidden"}
        whileInView="show"
        viewport={{ once: true, amount: 0.3 }}
      >
        <div className="absolute inset-x-3 bottom-8 top-10 sm:inset-x-5">
          {/* supply marker */}
          <div className="absolute bottom-0 top-0 border-l border-dashed border-ink-300/40" style={{ left: `${Math.min(100, pctX(a.supply))}%` }}>
            <span className="absolute -bottom-6 -translate-x-1/2 whitespace-nowrap text-[10px] text-ink-300">supply {formatInt(a.supply)}</span>
          </div>
          {/* bids */}
          {bars.map(({ b, left, w }, i) => {
            const filledPct = w > 0n ? (Number(b.filled) / Number(w)) * 100 : 0;
            const below = b.price < a.reservePrice;
            return (
              <motion.div
                key={b.bidder}
                className="absolute bottom-0 px-[1.5px]"
                style={{ left: `${pctX(left)}%`, width: `${pctX(w)}%`, height: `${pctY(b.price)}%`, originY: 1 }}
                variants={{
                  hidden: { scaleY: 0, opacity: 0 },
                  show: { scaleY: 1, opacity: 1, transition: { duration: reduce ? 0 : 0.55, delay: reduce ? 0 : 0.1 + i * 0.12, ease: [0.2, 0.8, 0.2, 1] } },
                }}
              >
                <div className={`relative h-full overflow-hidden rounded-t-md border ${below ? "border-ink-700 bg-ink-850" : "border-ink-500/50 bg-ink-800"} ${b.bidder === me ? "ring-2 ring-ink-100/70" : ""}`}>
                  <div className="absolute inset-y-0 left-0 bg-gradient-to-t from-wax-deep via-wax to-wax-amber" style={{ width: `${filledPct}%` }} />
                </div>
                <div className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] text-ink-300 sm:text-[11px]">
                  {formatGNOT(b.price).replace(" GNOT", "")}
                  {b.bidder === me && <span className="ml-1 rounded bg-ink-100 px-1 text-[9px] font-semibold text-ink-950">you</span>}
                </div>
              </motion.div>
            );
          })}
          {/* reserve price (drawn over the bars) */}
          {a.reservePrice > 0n && (
            <div className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-ink-100/35" style={{ bottom: `${pctY(a.reservePrice)}%` }}>
              <span className="absolute -top-2 left-1 rounded bg-ink-950/80 px-1 text-[10px] leading-4 text-ink-300">reserve {formatGNOT(a.reservePrice)}</span>
            </div>
          )}
          {/* the clearing line */}
          {a.clearingPrice > 0n && (
            <motion.div
              className="absolute inset-x-0 z-20"
              style={{ bottom: `${clearingPct}%`, originX: 0 }}
              variants={{
                hidden: { scaleX: 0, opacity: 0 },
                show: { scaleX: 1, opacity: 1, transition: { duration: reduce ? 0 : 0.7, delay: reduce ? 0 : 0.25 + bars.length * 0.12, ease: "easeOut" } },
              }}
            >
              <div className="h-[3px] rounded-full bg-gradient-to-r from-wax via-seal to-wax-amber shadow-[0_0_14px_3px_rgba(245,165,36,0.55)]" />
              <div className="absolute -top-9 right-0 whitespace-nowrap rounded-full border border-seal/40 bg-ink-950/90 px-3 py-0.5 font-display text-lg italic text-seal-soft shadow-wax sm:text-xl">
                everyone pays this · <span className="font-mono not-italic text-base text-ink-100">{formatGNOT(a.clearingPrice)}</span>
              </div>
            </motion.div>
          )}
        </div>
      </motion.div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-500">
        {bars.map(({ b }) => (
          <span key={b.bidder} className={b.bidder === me ? "text-ink-100" : ""}>
            {formatGNOT(b.price)} · {shortAddr(b.bidder)}: won {formatInt(b.filled)} of {formatInt(b.amount)}
          </span>
        ))}
        {hidden > 0 && <span>{hidden} sealed {hidden === 1 ? "bid was" : "bids were"} never opened (10% forfeited)</span>}
      </div>
    </div>
  );
}
