import { useCallback, useEffect, useState } from "react";
import { AuctionPage } from "./components/AuctionPage";
import { Home } from "./components/Home";
import { LaunchPage } from "./components/LaunchPage";
import { Link, Notice } from "./components/ui";
import { WalletHelp } from "./components/WalletHelp";
import { WaxSeal } from "./components/brand";
import { CHAIN_ID, REALM_V1, REALM_V2 } from "./config";
import { useRoute } from "./hooks";
import { connect, hasAdena, onAccountChange } from "./lib/adena";
import { formatGNOT, shortAddr } from "./lib/format";
import { bankBalance } from "./lib/rpc";

export default function App() {
  const route = useRoute();
  const [address, setAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState<bigint | null>(null);
  const [walletErr, setWalletErr] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  // Adena injects window.adena shortly after load; check again a moment later.
  const [wallet, setWallet] = useState(hasAdena());
  useEffect(() => {
    const t = setTimeout(() => setWallet(hasAdena()), 800);
    return () => clearTimeout(t);
  }, []);

  const refreshBalance = useCallback(async (a: string | null) => {
    if (!a) return setBalance(null);
    try {
      setBalance(await bankBalance(a));
    } catch {
      setBalance(null);
    }
  }, []);

  useEffect(() => {
    refreshBalance(address);
    const t = setInterval(() => refreshBalance(address), 20_000);
    return () => clearInterval(t);
  }, [address, refreshBalance]);

  const doConnect = async () => {
    setWalletErr(null);
    if (!hasAdena()) {
      setWallet(false);
      return;
    }
    setConnecting(true);
    try {
      setAddress(await connect());
    } catch (e) {
      setWalletErr(String((e as Error)?.message ?? e));
    } finally {
      setConnecting(false);
    }
  };

  useEffect(() => {
    if (wallet) onAccountChange((a) => setAddress(a || null));
  }, [wallet]);

  return (
    <div className="mx-auto min-h-screen max-w-5xl px-4 pb-24 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 py-5 sm:py-6">
        <Link to="/" className="flex items-center gap-2.5 text-lg font-bold tracking-[0.22em] text-ink-100">
          <WaxSeal size={34} />
          SEALED
        </Link>
        <div className="flex items-center gap-2 sm:gap-3">
          <Link to="/launch" className="hidden rounded-xl px-3 py-2 text-sm text-ink-300 hover:text-seal sm:inline">Launch</Link>
          <span className="hidden rounded-full border border-ink-700 px-2.5 py-1 text-xs text-ink-300 md:inline">{CHAIN_ID}</span>
          {address ? (
            <span className="rounded-xl border border-ink-700 px-3 py-2 font-mono text-xs">
              {shortAddr(address)}
              {balance !== null && <span className="ml-2 hidden text-ink-500 sm:inline">{formatGNOT(balance)}</span>}
            </span>
          ) : (
            <button className="btn-primary" onClick={doConnect} disabled={connecting}>
              {connecting ? "Connecting…" : "Connect Adena"}
            </button>
          )}
        </div>
      </header>

      <div className="mb-6 grid gap-3">
        <WalletHelp hasWallet={wallet} address={address} balance={balance} />
        {walletErr && <Notice tone="error">{walletErr}</Notice>}
      </div>

      <main className="min-w-0">
        {route.page === "home" && <Home />}
        {route.page === "launch" && <LaunchPage address={address} onConnect={doConnect} />}
        {route.page === "auction" && (
          <AuctionPage
            key={`${route.version}-${route.id}`}
            realm={route.version === "v1" ? REALM_V1 : REALM_V2}
            id={route.id}
            address={address}
            onConnect={doConnect}
          />
        )}
        {route.page === "notfound" && (
          <Notice>
            There's no page here. <Link to="/" className="underline">Go to all auctions</Link>.
          </Notice>
        )}
      </main>
      <footer className="mt-24 flex flex-col items-center gap-3 text-center text-xs text-ink-500">
        <WaxSeal size={28} />
        <div>Sealed-bid, uniform-price auctions on Gno.land · every winner pays the same price</div>
      </footer>
    </div>
  );
}
