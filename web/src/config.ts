// Public configuration only. Every value can be overridden with a VITE_*
// variable at build time (see web/README.md). There are no secrets here and
// there must never be: this file ships to every browser.

const NS = "g15xk7p2u3q6epjq5kfyew2lku5epakfnat7fj40";

export const CHAIN_ID = import.meta.env.VITE_CHAIN_ID ?? "onyx-1";
export const CHAIN_NAME = import.meta.env.VITE_CHAIN_NAME ?? "Gno.land Onyx";
export const RPC_URL = import.meta.env.VITE_RPC_URL ?? "https://rpc.onyx.testnets.gno.land:443";
export const GNOWEB_URL = import.meta.env.VITE_GNOWEB_URL ?? "https://onyx.testnets.gno.land";
export const FAUCET_URL = import.meta.env.VITE_FAUCET_URL ?? "https://faucet.gno.land";
export const ADENA_URL = "https://www.adena.app";

export type Version = "v1" | "v2";
export interface RealmInfo {
  version: Version;
  path: string;
}

// v2 is where new auctions go. v1 stays readable: it holds the first live
// auction (docs/LIVE-DEMO.md).
export const REALM_V2: RealmInfo = { version: "v2", path: import.meta.env.VITE_REALM_V2 ?? `gno.land/r/${NS}/sealed/v2` };
export const REALM_V1: RealmInfo = { version: "v1", path: import.meta.env.VITE_REALM_V1 ?? `gno.land/r/${NS}/sealed/v1` };
export const REALMS: RealmInfo[] = [REALM_V2, REALM_V1];

// Demo token with an open faucet, and the GRC20 registry every token is found in.
export const TAVERN_REALM = import.meta.env.VITE_TAVERN_REALM ?? `gno.land/r/${NS}/tavern/v1`;
export const TAVERN_KEY = `${TAVERN_REALM}.TAVERN`;
export const GRC20REG = "gno.land/r/nt/grc20reg/v0";

// Mirrors the realm's constants.
export const MIN_DEPOSIT = 100_000n; // ugnot, 0.1 GNOT
export const FORFEIT_PERCENT = 10;
export const MIN_PHASE_SECS = 60;

// Fees: 1 ugnot per 1,000 gas on Onyx. Claim uses ~12M gas.
export const GAS_WANTED = 50_000_000;
export const GAS_FEE = 100_000; // ugnot
export const LOW_BALANCE = 1_000_000n; // below 1 GNOT we point to the faucet
