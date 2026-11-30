import { ADENA_URL, CHAIN_ID, FAUCET_URL, LOW_BALANCE } from "../config";
import { formatGNOT } from "../lib/format";
import { Notice } from "./ui";

// First-time help: no wallet -> install link; no GNOT -> faucet link.
export function WalletHelp({ hasWallet, address, balance }: { hasWallet: boolean; address: string | null; balance: bigint | null }) {
  if (!hasWallet) {
    return (
      <Notice tone="warn">
        <b>You need the Adena wallet to bid or launch.</b> It's a free browser extension for Gno.land.{" "}
        <a className="font-semibold underline" href={ADENA_URL} target="_blank" rel="noreferrer">Install Adena ↗</a>, create an
        account, then reload this page. You can browse auctions without it.
      </Notice>
    );
  }
  if (address && balance !== null && balance < LOW_BALANCE) {
    return (
      <Notice tone="warn">
        <b>Your wallet has {formatGNOT(balance)} on {CHAIN_ID}.</b> Test GNOT is free:{" "}
        <a className="font-semibold underline" href={FAUCET_URL} target="_blank" rel="noreferrer">open the faucet ↗</a>, pick
        <b> Onyx</b>, paste <span className="break-all font-mono text-xs">{address}</span> and request 100 GNOT. It arrives in seconds.
      </Notice>
    );
  }
  return null;
}
