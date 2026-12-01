import { useCallback, useState } from "react";
import { GNOWEB_URL, type RealmInfo } from "../config";
import { useLoader, useNow } from "../hooks";
import { formatCountdown, formatGNOT, formatInt, formatTime, shortAddr } from "../lib/format";
import { getAuction, getBid, listBids, phaseAt, type Auction, type Bid } from "../lib/sealed";
import { BidActions } from "./BidActions";
import { Stamp, TokenAvatar } from "./brand";
import { ClearingChart } from "./ClearingChart";
import { VersionTag } from "./Home";
import { phaseFraction } from "./phase";
import { Link, Mono, Notice, PhaseBadge, Stat } from "./ui";

export function AuctionPage({ realm, id, address, onConnect }: { realm: RealmInfo; id: number; address: string | null; onConnect: () => void }) {
  const now = useNow();
  const [flash, setFlash] = useState<string | null>(null);
  const load = useCallback(async () => {
    const a = await getAuction(realm, id);
    const [mine, bids] = await Promise.all([
      address ? getBid(realm, id, address) : Promise.resolve(null),
      a.settled ? listBids(realm, id, a.sealedBids) : Promise.resolve([] as Bid[]),
    ]);
    return { a, mine, bids };
  }, [realm, id, address]);
  const { data, error, refresh } = useLoader(load, [load], 8_000);

  if (error) return <Notice tone="error">Could not load {realm.version} auction #{id}: {error} <Link to="/" className="underline">Back to all auctions</Link></Notice>;
  if (!data) return <div className="text-ink-500">Loading auction #{id} from Onyx…</div>;
  const { a, mine, bids } = data;
  const phase = phaseAt(a, now);
  const end = phase === "Commit" ? a.commitEnd : phase === "Reveal" ? a.revealEnd : 0;

  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <Link to="/" className="w-fit text-sm text-ink-300 hover:text-seal">← All auctions</Link>

      <div className="card min-w-0 p-5 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <TokenAvatar symbol={a.symbol} size={56} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <VersionTag a={a} />
                <span className="font-mono text-xs text-ink-500">auction #{a.id}</span>
                {a.realm.version === "v1" && <span className="text-xs text-ink-500">the first live auction, kept as a record</span>}
              </div>
              <h1 className="mt-1 font-display text-4xl leading-none text-ink-100 sm:text-5xl">
                {formatInt(a.supply)} {a.symbol}
              </h1>
            </div>
          </div>
          <div className="text-right">
            <PhaseBadge phase={phase} fraction={phaseFraction(a, phase, now)} />
            {end > 0 && (
              <div className="mt-2">
                <div className="num text-3xl font-semibold text-wax sm:text-4xl">{formatCountdown(end - now)}</div>
                <div className="text-[11px] text-ink-500">{phase === "Commit" ? "left to place a sealed bid" : "left to reveal"}</div>
              </div>
            )}
          </div>
        </div>
        <Timeline a={a} now={now} />
        <div className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-4">
          <Stat label="Sealed bids" value={a.sealedBids} hint={phase === "Commit" ? "contents hidden until bidding closes" : `${a.revealed} revealed`} />
          <Stat label="Reserve" value={formatGNOT(a.reservePrice)} hint={`per ${a.symbol}`} />
          <Stat label="Commit ends" value={formatTime(a.commitEnd)} />
          <Stat label="Reveal ends" value={formatTime(a.revealEnd)} />
        </div>
        <div className="mt-5 grid gap-1">
          <Mono>token {a.token}</Mono>
          <Mono>seller {a.seller}</Mono>
        </div>
      </div>

      {flash && <Notice tone="ok">{flash} · it shows here once it is in a block.</Notice>}
      <BidActions
        auction={a}
        phase={phase}
        address={address}
        myBid={mine}
        onConnect={onConnect}
        onDone={(m) => {
          setFlash(m);
          setTimeout(refresh, 3000);
        }}
      />

      {a.settled && <Results a={a} bids={bids} me={address} />}

      <a className="text-xs text-ink-500 hover:text-seal" href={`${GNOWEB_URL}/${a.realm.path.replace(/^gno\.land\//, "")}:auction/${a.id}`} target="_blank" rel="noreferrer">
        View this auction's realm page on gnoweb ↗
      </a>
    </section>
  );
}

function Timeline({ a, now }: { a: Auction; now: number }) {
  const total = a.revealEnd - a.createdAt;
  const pct = (t: number) => Math.min(100, Math.max(0, ((t - a.createdAt) / total) * 100));
  const at = a.settled ? 100 : pct(now);
  return (
    <div className="mt-8">
      <div className="relative h-2.5 rounded-full bg-ink-800">
        <div className="absolute inset-y-0 left-0 rounded-full bg-wax shadow-[0_0_12px_rgba(240,138,60,.45)]" style={{ width: `${at}%` }} />
        <div className="absolute -top-1 h-[18px] w-0.5 rounded bg-ink-100/80" style={{ left: `${pct(a.commitEnd)}%` }} />
      </div>
      <div className="mt-2 flex justify-between text-[11px] font-medium uppercase tracking-wider text-ink-500">
        <span>Seal</span>
        <span>Open</span>
        <span>Settle</span>
      </div>
    </div>
  );
}

function Results({ a, bids, me }: { a: Auction; bids: Bid[]; me: string | null }) {
  const sorted = [...bids].sort((x, y) => (x.revealed !== y.revealed ? (x.revealed ? -1 : 1) : x.price === y.price ? 0 : x.price > y.price ? -1 : 1));
  return (
    <div className="card relative min-w-0 p-5 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="eyebrow">Opened together · settled on chain</div>
          <h2 className="mt-1 font-display text-3xl text-ink-100 sm:text-4xl">Results</h2>
        </div>
        <Stamp className="mt-1" />
      </div>
      {a.sold > 0n ? <ClearingChart a={a} bids={bids} me={me} /> : <div className="mt-6"><Notice>No bid reached the reserve price, so nothing was sold and every token goes back to the seller.</Notice></div>}
      <div className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-4">
        <Stat label="Clearing price" value={<span className="text-wax">{formatGNOT(a.clearingPrice)}</span>} hint={`every winner pays this per ${a.symbol}`} />
        <Stat label="Sold" value={`${formatInt(a.sold)} / ${formatInt(a.supply)}`} />
        <Stat label="Total raised" value={formatGNOT(a.raised)} hint={a.sellerClaimed ? "seller claimed ✓" : "to the seller"} />
        <Stat label="Forfeits" value={formatGNOT(a.forfeits)} hint={a.burned > 0n ? `${formatGNOT(a.burned)} burned` : "shared by winners"} />
      </div>
      {/* Phones: one card per bid */}
      <div className="mt-8 grid gap-2 sm:hidden">
        {sorted.map((b) => (
          <div key={b.bidder} className={`rounded-xl border p-3 text-sm ${b.bidder === me ? "border-seal/50 bg-seal-dim/40" : "border-ink-700"}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs">{shortAddr(b.bidder)}{b.bidder === me && <span className="ml-1 text-seal">you</span>}</span>
              <span className="text-xs font-semibold">{b.status}{b.claimed ? " · claimed ✓" : ""}</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
              <div><div className="text-ink-500">Bid</div>{b.revealed ? `${formatGNOT(b.price)} × ${formatInt(b.amount)}` : "sealed"}</div>
              <div><div className="text-ink-500">Won</div>{formatInt(b.filled)} for {formatGNOT(b.cost)}</div>
              <div><div className="text-ink-500">Gets back</div>{formatGNOT(b.refund + b.forfeitShare)}</div>
            </div>
          </div>
        ))}
      </div>
      {/* Wider screens: the full table */}
      <div className="mt-8 hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[640px] whitespace-nowrap text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-ink-500">
            <tr>
              <th className="py-2">Bidder</th><th className="text-right">Bid</th><th className="text-right">Wanted</th><th className="text-right">Won</th>
              <th className="text-right">Pays</th><th className="text-right">Refund</th><th className="text-right">Forfeit share</th><th className="pl-4">Result</th><th>Claimed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-800">
            {sorted.map((b) => (
              <tr key={b.bidder} className={b.bidder === me ? "bg-seal-dim/40" : ""}>
                <td className="py-2 font-mono text-xs">{shortAddr(b.bidder)}{b.bidder === me && <span className="ml-1 text-seal">you</span>}</td>
                <td className="text-right">{b.revealed ? formatGNOT(b.price) : "sealed"}</td>
                <td className="text-right">{b.revealed ? formatInt(b.amount) : "—"}</td>
                <td className="text-right">{formatInt(b.filled)}</td>
                <td className="text-right">{formatGNOT(b.cost)}</td>
                <td className="text-right">{formatGNOT(b.refund)}</td>
                <td className="text-right text-seal">{b.forfeitShare > 0n ? `+${formatGNOT(b.forfeitShare)}` : "—"}</td>
                <td className="pl-4">{b.status}</td>
                <td>{b.claimed ? "✓" : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
