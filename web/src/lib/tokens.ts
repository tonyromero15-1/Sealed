import { GRC20REG } from "../config";
import { parseScalar, parseString, qeval, QueryError } from "./rpc";

// GRC20 tokens are found through the registry (r/nt/grc20reg) by their key,
// "<token realm path>.<SYMBOL>". SEALED pulls the sale supply with the
// registry's TransferFrom, so any registered token works as long as the
// seller can approve the SEALED realm first. The page approves by calling
// the token realm's own Approve(spender, amount), the convention every
// grc20 realm on Onyx follows (tavern, wugnot, ...).

export interface TokenInfo {
  key: string;
  realm: string; // where Approve lives
  symbol: string;
  decimals: number;
}

const KEY_RE = /^gno\.land\/r\/[a-z0-9_/.-]+\.[A-Za-z0-9_-]{1,11}$/;

export function tokenRealmOf(key: string): string {
  return key.slice(0, key.lastIndexOf("."));
}

function q(expr: string) {
  return qeval(GRC20REG, expr);
}

export async function tokenInfo(key: string): Promise<TokenInfo> {
  if (!KEY_RE.test(key)) throw new QueryError("not a token key: use <realm path>.<SYMBOL>");
  const exists = parseScalar(await q(`Get("${key}") != nil`));
  if (exists !== "true") throw new QueryError("this token is not in the GRC20 registry");
  const [symbol, decimals] = await Promise.all([
    q(`Get("${key}").GetSymbol()`).then(parseString),
    q(`Get("${key}").GetDecimals()`).then(parseScalar),
  ]);
  return { key, realm: tokenRealmOf(key), symbol, decimals: Number(decimals) };
}

export async function tokenBalance(key: string, owner: string): Promise<bigint> {
  return BigInt(parseScalar(await q(`Get("${key}").BalanceOf("${owner}")`)));
}

export async function tokenAllowance(key: string, owner: string, spender: string): Promise<bigint> {
  return BigInt(parseScalar(await q(`Get("${key}").Allowance("${owner}", "${spender}")`)));
}
