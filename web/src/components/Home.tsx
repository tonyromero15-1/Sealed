import { useNow, useLoader } from "../hooks";
import { formatCountdown, formatGNOT, formatInt } from "../lib/format";
import { auctionKey, listAuctions, phaseAt, type Auction } from "../lib/sealed";
import { BotsVsSealed } from "./BotsVsSealed";
import { Envelope, TokenAvatar, WaxSeal } from "./brand";
import { phaseEnd, phaseFraction } from "./phase";
import { ProofStrip } from "./ProofStrip";
import { Link, Notice, PhaseBadge } from "./ui";

const STEPS = [
  {
    t: "Seal your bid",
    d: "Say what price you'd pay per token and how many you want. Your bid goes into a sealed envelope (a hash) with a deposit. Nobody, not even the seller, can read it.",
    art: <Envelope width={56} />,
  },
  {
    t: "Open it",
    d: "When bidding closes, everyone opens their envelope. The chain checks each one matches what was sealed. Don't open yours and you get 90% of your deposit back.",
    art: <Envelope width={56} open sealed={false} />,
  },
  {
    t: "One price for all",
    d: "The highest bids win, and every winner pays the same price: the lowest winning bid. Being first, fast, or a bot gets you nothing.",
    art: <WaxSeal size={46} letter="=" />,
  },
];

export function Home() {
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-12 sm:gap-16">
      <Hero />
      <ProofStrip />
      <HowItWorks />
      <Auctions />
    </section>
  );
}

function Hero() {
  return (
    <div className="grid items-center gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
      <div>
        <div className="eyebrow mb-4 flex items-center gap-2">
          <WaxSeal size={22} /> Token launches on Gno.land
        </div>
        <h1 className="font-display text-[3.2rem] leading-[0.95] tracking-tight text-ink-100 sm:text-7xl">
          Sealed bids.
          <br />
          <span className="text-wax italic">Speed becomes worthless.</span>
        </h1>
        <p className="mt-6 max-w-md text-base leading-relaxed text-ink-300 sm:text-lg">
          On a normal launch, a bot buys first and you pay its markup. On SEALED every bid stays sealed until
          bidding closes, then every winner pays the <span className="text-ink-100">same price</span>.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href="#auctions" className="btn-primary">Browse auctions</a>
          <Link to="/launch" className="btn-ghost">Launch a token</Link>
        </div>
      </div>
      <BotsVsSealed />
    </div>
  );
}

function HowItWorks() {
  return (
    <div>
      <div className="eyebrow mb-2">How it works</div>
      <h2 className="font-display text-3xl text-ink-100 sm:text-4xl">Three steps. Nothing to race for.</h2>
      <ol className="mt-6 grid gap-4 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.t} className="card relative p-6">
            <div className="flex items-start justify-between">
              <div className="h-12">{s.art}</div>
              <span className="font-display text-4xl leading-none text-ink-700">{i + 1}</span>
            </div>
            <div className="mt-4 font-display text-2xl text-ink-100">{s.t}</div>
            <div className="mt-2 text-sm leading-relaxed text-ink-300">{s.d}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Auctions() {
  const now = useNow();
  const { data, error } = useLoader(listAuctions, [], 15_000);
  return (
    <div id="auctions" className="scroll-mt-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="eyebrow mb-2">On chain now</div>
          <h2 className="font-display text-3xl text-ink-100 sm:text-4xl">Auctions</h2>
        </div>
        <Link to="/launch" className="text-sm text-ink-300 hover:text-seal">Launch your own →</Link>
      </div>
      {error && <Notice tone="error">Could not reach the chain: {error}</Notice>}
      {!data && !error && <div className="text-ink-500">Loading from Onyx…</div>}
      {data && data.auctions.length === 0 && (
        <Notice>
          No auctions yet. <Link to="/launch" className="underline">Launch the first one.</Link>
        </Notice>
      )}
      <div className="grid gap-4">
        {data?.auctions.map((a) => <AuctionCard key={auctionKey(a)} a={a} now={now} />)}
      </div>
    </div>
  );
}

export function VersionTag({ a }: { a: Auction }) {
  return a.realm.version === "v2" ? (
    <span className="rounded-md border border-seal/40 bg-seal-dim/60 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-seal">v2</span>
  ) : (
    <span className="rounded-md border border-ink-700 bg-ink-850 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink-300">v1 · archive</span>
  );
}

function AuctionCard({ a, now }: { a: Auction; now: number }) {
  const phase = phaseAt(a, now);
  const end = phaseEnd(a, phase);
  return (
    <Link
      to={`/auction/${a.realm.version}/${a.id}`}
      className="card group grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-4 p-5 transition hover:-translate-y-0.5 hover:border-seal/50 sm:grid-cols-[auto_1fr_auto_auto] sm:gap-x-6"
    >
      <TokenAvatar symbol={a.symbol} size={52} />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <VersionTag a={a} />
          <span className="font-mono text-xs text-ink-500">auction #{a.id}</span>
        </div>
        <div className="mt-1 font-display text-2xl text-ink-100">
          {formatInt(a.supply)} {a.symbol}
        </div>
        <div className="text-xs text-ink-500">reserve {formatGNOT(a.reservePrice)} · {a.sealedBids} sealed {a.sealedBids === 1 ? "bid" : "bids"}</div>
      </div>
      <div className="col-span-2 flex items-center justify-between gap-4 border-t border-ink-700/70 pt-4 sm:col-span-1 sm:block sm:border-0 sm:pt-0">
        <PhaseBadge phase={phase} fraction={phaseFraction(a, phase, now)} />
        <div className="sm:hidden"><BigTime a={a} phase={phase} end={end} now={now} /></div>
      </div>
      <div className="hidden min-w-[9rem] text-right sm:block"><BigTime a={a} phase={phase} end={end} now={now} /></div>
    </Link>
  );
}

function BigTime({ a, phase, end, now }: { a: Auction; phase: string; end: number; now: number }) {
  if (end) {
    return (
      <div className="text-right">
        <div className="num text-2xl font-semibold text-ink-100">{formatCountdown(end - now)}</div>
        <div className="text-[11px] text-ink-500">{phase === "Commit" ? "to bid" : "to reveal"}</div>
      </div>
    );
  }
  if (phase === "Settled") {
    return (
      <div className="text-right">
        <div className="num text-2xl font-semibold text-wax">{formatGNOT(a.clearingPrice).replace(" GNOT", "")}</div>
        <div className="text-[11px] text-ink-500">GNOT · everyone paid</div>
      </div>
    );
  }
  return <div className="text-right text-sm text-ink-300">reveal closed</div>;
}
