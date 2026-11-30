import { useNow, useLoader } from "../hooks";
import { formatCountdown, formatGNOT, formatInt } from "../lib/format";
import { auctionKey, listAuctions, phaseAt } from "../lib/sealed";
import { Link, Notice, PhaseBadge } from "./ui";

const STEPS = [
  {
    t: "Seal your bid",
    d: "Say what price you'd pay per token and how many you want. The page locks it in a sealed envelope (a hash) and you send it with a deposit. Nobody, not even the seller, can see your bid.",
  },
  {
    t: "Open it",
    d: "When bidding closes, press Reveal. The chain checks your opened bid matches the sealed one. If you don't open it, you get 90% of your deposit back.",
  },
  {
    t: "Everyone pays the same price",
    d: "The highest bids win, and every winner pays the same price: the lowest winning bid. Bidding first, fast, or with a bot gives you nothing.",
  },
];

export function Home() {
  const now = useNow();
  const { data, error } = useLoader(listAuctions, [], 15_000);

  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Sealed-bid token launches.</h1>
        <p className="mt-3 text-lg text-ink-300 sm:text-xl">Speed becomes worthless.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href="#auctions" className="btn-primary">Browse auctions</a>
          <Link to="/launch" className="btn-ghost">Launch a token</Link>
        </div>
      </div>

      <div>
        <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-seal">How it works</h2>
        <p className="mb-4 max-w-2xl text-sm text-ink-300">
          In a normal launch, bots buy in the first second and you pay their price. Here every bid is sealed until
          bidding closes, so there's nothing to race for.
        </p>
        <ol className="grid gap-3 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.t} className="card p-5">
              <div className="mb-2 grid h-8 w-8 place-items-center rounded-full bg-seal-dim font-bold text-seal">{i + 1}</div>
              <div className="font-semibold">{s.t}</div>
              <div className="mt-1 text-sm leading-relaxed text-ink-300">{s.d}</div>
            </li>
          ))}
        </ol>
      </div>

      <div id="auctions" className="scroll-mt-6">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-300">Auctions</h2>
        {error && <Notice tone="error">Could not reach the chain: {error}</Notice>}
        {!data && !error && <div className="text-ink-500">Loading from Onyx…</div>}
        {data && data.auctions.length === 0 && <Notice>No auctions yet. <Link to="/launch" className="underline">Launch the first one.</Link></Notice>}
        <div className="grid gap-3">
          {data?.auctions.map((a) => {
            const phase = phaseAt(a, now);
            const end = phase === "Commit" ? a.commitEnd : phase === "Reveal" ? a.revealEnd : 0;
            return (
              <Link key={auctionKey(a)} to={`/auction/${a.realm.version}/${a.id}`} className="card grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 p-4 transition hover:border-seal/60 sm:flex sm:flex-wrap sm:gap-x-6">
                <div className="min-w-0 sm:min-w-[11rem] sm:flex-1">
                  <div className="font-semibold">{formatInt(a.supply)} {a.symbol}</div>
                  <div className="text-xs text-ink-500">
                    #{a.id} · reserve {formatGNOT(a.reservePrice)}
                    {a.realm.version === "v1" && <span className="ml-1 inline-block whitespace-nowrap rounded bg-ink-800 px-1.5 py-0.5 text-ink-300">v1 · first live auction</span>}
                  </div>
                </div>
                <div className="justify-self-end"><PhaseBadge phase={phase} /></div>
                <div className="text-sm tabular-nums text-ink-300 sm:w-28">{end ? formatCountdown(end - now) + " left" : phase === "Settled" ? `cleared at ${formatGNOT(a.clearingPrice)}` : "—"}</div>
                <div className="justify-self-end text-sm text-ink-300 sm:w-24 sm:text-right">🔒 {a.sealedBids} sealed</div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
