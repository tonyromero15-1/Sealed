import { REALMS, type RealmInfo } from "../config";
import { parseFirstString, parseScalar, parseString, qeval } from "./rpc";

// Reads SEALED auctions from the chain.
//
// v2 exports JSON read functions (GetAuctions, GetAuction, GetBid, GetBids).
// v1 exports none, so v1 is read through vm/qeval with the realm's internal
// names (read-only). Both end up in the same shapes below.

export type Phase = "Commit" | "Reveal" | "Ready to settle" | "Settled";

export interface Auction {
  realm: RealmInfo;
  id: number;
  address: string; // the realm address sellers approve ("" if unknown)
  seller: string;
  token: string;
  symbol: string;
  decimals: number;
  supply: bigint;
  reservePrice: bigint; // ugnot per token unit
  commitEnd: number; // unix seconds
  revealEnd: number;
  createdAt: number;
  sealedBids: number;
  revealed: number;
  settled: boolean;
  clearingPrice: bigint;
  sold: bigint;
  raised: bigint;
  forfeits: bigint;
  burned: bigint;
  sellerClaimed: boolean;
}

export interface Bid {
  bidder: string;
  commitment: string;
  deposit: bigint;
  revealed: boolean;
  price: bigint;
  amount: bigint;
  claimed: boolean;
  filled: bigint;
  cost: bigint;
  refund: bigint;
  forfeitShare: bigint;
  status: string;
}

export const auctionKey = (a: { realm: RealmInfo; id: number }) => `${a.realm.version}-${a.id}`;

const ADDR_RE = /^g1[02-9ac-hj-np-z]{38}$/;
function assertId(id: number) {
  if (!Number.isInteger(id) || id < 1) throw new Error("bad auction id");
}
function assertAddr(addr: string) {
  if (!ADDR_RE.test(addr)) throw new Error("bad address");
}

// ---------------------------------------------------------------------------
// v2: exported JSON reads

/* eslint-disable @typescript-eslint/no-explicit-any */
function fromV2(realm: RealmInfo, j: any): Auction {
  return {
    realm,
    id: j.id,
    address: j.address,
    seller: j.seller,
    token: j.token,
    symbol: j.symbol,
    decimals: j.decimals,
    supply: BigInt(j.supply),
    reservePrice: BigInt(j.reservePrice),
    commitEnd: j.commitEnd,
    revealEnd: j.revealEnd,
    createdAt: j.createdAt,
    sealedBids: j.sealedBids,
    revealed: j.revealedBids,
    settled: j.settled,
    clearingPrice: BigInt(j.clearingPrice),
    sold: BigInt(j.sold),
    raised: BigInt(j.raised),
    forfeits: BigInt(j.forfeits),
    burned: BigInt(j.burned),
    sellerClaimed: j.sellerClaimed,
  };
}

function bidFromV2(j: any): Bid {
  return {
    bidder: j.bidder,
    commitment: j.commitment,
    deposit: BigInt(j.deposit),
    revealed: j.revealed,
    price: BigInt(j.price),
    amount: BigInt(j.amount),
    claimed: j.claimed,
    filled: BigInt(j.filled),
    cost: BigInt(j.cost),
    refund: BigInt(j.refund),
    forfeitShare: BigInt(j.forfeitShare),
    status: j.status,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const v2json = async (realm: RealmInfo, expr: string) => JSON.parse(parseString(await qeval(realm.path, expr)));

// ---------------------------------------------------------------------------
// v1: internals through qeval (formatInt adds commas, check returns ✓ or —)

const num = (s: string) => BigInt(s.replace(/,/g, ""));
const flag = (s: string) => s === "✓";
async function evalFields(realm: RealmInfo, exprs: string[]): Promise<string[]> {
  return parseString(await qeval(realm.path, exprs.join(' + "|" + '))).split("|");
}

async function getAuctionV1(realm: RealmInfo, id: number): Promise<Auction> {
  const a = `mustGetAuction(${id})`;
  const f = await evalFields(realm, [
    `${a}.Seller.String()`, `${a}.Token`, `tokenSymbol(${a}.Token)`, `formatInt(${a}.Supply)`,
    `formatInt(${a}.ReservePrice)`, `formatInt(${a}.CommitEnd)`, `formatInt(${a}.RevealEnd)`,
    `formatInt(${a}.CreatedAt)`, `formatInt(int64(${a}.bids.Size()))`, `formatInt(int64(${a}.numRevealed))`,
    `check(${a}.settled)`, `formatInt(${a}.clearingPrice)`, `formatInt(${a}.sold)`, `formatInt(${a}.raised)`,
    `formatInt(${a}.forfeits)`, `formatInt(${a}.burned)`, `check(${a}.sellerClaimed)`, `realmAddr.String()`,
  ]);
  return {
    realm, id, seller: f[0], token: f[1], symbol: f[2], decimals: 0, supply: num(f[3]),
    reservePrice: num(f[4]), commitEnd: Number(num(f[5])), revealEnd: Number(num(f[6])),
    createdAt: Number(num(f[7])), sealedBids: Number(num(f[8])), revealed: Number(num(f[9])),
    settled: flag(f[10]), clearingPrice: num(f[11]), sold: num(f[12]), raised: num(f[13]),
    forfeits: num(f[14]), burned: num(f[15]), sellerClaimed: flag(f[16]), address: f[17],
  };
}

async function getBidV1(realm: RealmInfo, id: number, bidder: string): Promise<Bid | null> {
  const b = `mustGetAuction(${id}).getBid("${bidder}")`;
  if (parseScalar(await qeval(realm.path, `${b} != nil`)) !== "true") return null;
  const o = `mustGetAuction(${id}).outcomeOf(${b})`;
  const f = await evalFields(realm, [
    `${b}.Commitment`, `formatInt(${b}.Deposit)`, `check(${b}.Revealed)`, `formatInt(${b}.Price)`,
    `formatInt(${b}.Amount)`, `check(${b}.Claimed)`, `formatInt(${o}.Filled)`, `formatInt(${o}.Cost)`,
    `formatInt(${o}.Refund)`, `formatInt(${o}.ForfeitShare)`, `${o}.Status`,
  ]);
  return {
    bidder, commitment: f[0], deposit: num(f[1]), revealed: flag(f[2]), price: num(f[3]), amount: num(f[4]),
    claimed: flag(f[5]), filled: num(f[6]), cost: num(f[7]), refund: num(f[8]), forfeitShare: num(f[9]), status: f[10],
  };
}

// ---------------------------------------------------------------------------
// Public API (both versions)

export async function getAuction(realm: RealmInfo, id: number): Promise<Auction> {
  assertId(id);
  return realm.version === "v2" ? fromV2(realm, await v2json(realm, `GetAuction(${id})`)) : getAuctionV1(realm, id);
}

export async function getBid(realm: RealmInfo, id: number, bidder: string): Promise<Bid | null> {
  assertId(id);
  assertAddr(bidder);
  if (realm.version === "v1") return getBidV1(realm, id, bidder);
  const j = await v2json(realm, `GetBid(${id}, "${bidder}")`);
  return j.exists ? bidFromV2(j) : null;
}

export async function listBids(realm: RealmInfo, id: number, count: number): Promise<Bid[]> {
  assertId(id);
  if (realm.version === "v2") {
    const out: Bid[] = [];
    for (let offset = 0; offset < count; offset += 50) {
      const page = await v2json(realm, `GetBids(${id}, ${offset}, 50)`);
      out.push(...page.bids.map(bidFromV2));
      if (page.bids.length === 0) break;
    }
    return out;
  }
  const keys = await Promise.all(
    Array.from({ length: count }, (_, i) =>
      // avl GetByIndex returns (key, value); the key is the bidder address.
      qeval(realm.path, `mustGetAuction(${id}).bids.GetByIndex(${i})`).then(parseFirstString),
    ),
  );
  const bids = await Promise.all(keys.map((k) => getBidV1(realm, id, k)));
  return bids.filter((b): b is Bid => b !== null);
}

async function listRealm(realm: RealmInfo): Promise<Auction[]> {
  if (realm.version === "v2") {
    const page = await v2json(realm, "GetAuctions(0, 50)");
    return page.auctions.map((j: unknown) => fromV2(realm, j));
  }
  const n = Number(parseScalar(await qeval(realm.path, "auctions.Size()")));
  return Promise.all(Array.from({ length: n }, (_, i) => getAuctionV1(realm, n - i)));
}

// Every auction from every realm, newest first. A realm that can't be read
// (for example a version not yet enabled on chain) is skipped, not fatal.
export async function listAuctions(): Promise<{ auctions: Auction[]; unavailable: RealmInfo[] }> {
  const results = await Promise.allSettled(REALMS.map(listRealm));
  const auctions: Auction[] = [];
  const unavailable: RealmInfo[] = [];
  results.forEach((r, i) => (r.status === "fulfilled" ? auctions.push(...r.value) : unavailable.push(REALMS[i])));
  auctions.sort((x, y) => y.createdAt - x.createdAt);
  return { auctions, unavailable };
}

// The realm's own address (sellers approve it before CreateAuction).
export async function realmAddress(realm: RealmInfo): Promise<string> {
  const lit = await qeval(realm.path, "Address()");
  const m = lit.match(/"(g1[0-9a-z]+)"/);
  if (!m) throw new Error("could not read the realm address");
  return m[1];
}

// The phase the realm will apply to a transaction landing at `now`.
export function phaseAt(a: Auction, now: number): Phase {
  if (a.settled) return "Settled";
  if (now < a.commitEnd) return "Commit";
  if (now < a.revealEnd) return "Reveal";
  return "Ready to settle";
}
