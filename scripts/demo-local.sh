#!/usr/bin/env bash
# Full SEALED lifecycle on a throwaway local chain (gnodev):
#   seller gets TAVERN from the faucet and approves SEALED,
#   creates an auction (100 TAVERN, reserve 0.05 GNOT),
#   5 bidders commit sealed bids, 4 reveal (1 no-show),
#   a passer-by settles, everyone claims.
# The Render page is captured after each phase into $OUT/*.md.
#
# Numbers are sized for the Onyx faucet (100-300 GNOT per request): all five
# deposits together are about 48 GNOT.
#
# Usage: scripts/demo-local.sh            (needs gno, gnokey, gnodev on PATH)
# Env:   COMMIT_SECS / REVEAL_SECS        phase lengths (default 70 / 65; v2 needs >= 60)
#        OUT                              output dir (default ./demo-out)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${OUT:-$ROOT/demo-out}"
KEYS="$OUT/keys"            # throwaway local keys, gitignored
COMMIT_SECS="${COMMIT_SECS:-70}"
REVEAL_SECS="${REVEAL_SECS:-65}"
RPC="127.0.0.1:26657"
CHAIN="dev"
# Package paths come from gnomod.toml, so the demo follows set-namespace.sh.
modpath() { sed -n 's|^module = "\(.*\)"|\1|p' "$ROOT/realms/$1/gnomod.toml"; }
SEALED="$(modpath "${SEALED_DIR:-sealed/v2}")"
TAVERN="$(modpath tavern)"
TOKEN_KEY="$TAVERN.TAVERN"
GNOT=1000000

rm -rf "$OUT" && mkdir -p "$KEYS"
log() { printf '\n\033[1m== %s\033[0m\n' "$*"; }

# --- keys ---------------------------------------------------------------
NAMES=(seller alice bob carol dave erin)
declare -A ADDR
for n in "${NAMES[@]}"; do
  mnemonic=$(gnokey generate 2>/dev/null | tail -n1)
  printf '%s\n\n\n' "$mnemonic" | gnokey add --recover "$n" --home "$KEYS" -insecure-password-stdin -quiet >/dev/null
  ADDR[$n]=$(gnokey list --home "$KEYS" | grep -E "\. $n \(" | sed -E 's/.*addr: (g1[0-9a-z]+).*/\1/')
done

# --- chain --------------------------------------------------------------
log "starting gnodev"
gnodev local -home "$KEYS" -no-watch -empty-blocks -empty-blocks-interval 1 \
  -node-rpc-listener "$RPC" -web-listener 127.0.0.1:8888 \
  "$ROOT/realms/tavern" "$ROOT/realms/${SEALED_DIR:-sealed/v2}" >"$OUT/gnodev.log" 2>&1 &
GNODEV_PID=$!
trap 'kill $GNODEV_PID 2>/dev/null || true' EXIT
for _ in $(seq 1 120); do
  gnokey query vm/qrender --data "$SEALED:" -remote "$RPC" >/dev/null 2>&1 && break
  sleep 1
done

call() { # call <key> <func> [send] -- args...
  local key="$1" fn="$2" send="$3"; shift 4
  local pkg="$SEALED"
  case "$fn" in tavern.*) pkg="$TAVERN"; fn="${fn#tavern.}";; esac
  local args=()
  for a in "$@"; do args+=(-args "$a"); done
  local sendflag=()
  [ -n "$send" ] && sendflag=(-send "$send")
  echo "" | gnokey maketx call -pkgpath "$pkg" -func "$fn" "${args[@]}" "${sendflag[@]}" \
    -gas-fee 1000000ugnot -gas-wanted 50000000 -broadcast -chainid "$CHAIN" -remote "$RPC" \
    -insecure-password-stdin -home "$KEYS" "$key" 2>&1 | tee "$OUT/last-tx.txt" | grep -E "^\(|OK!|GAS USED|Error|error|panic" || true
}
render() { # render <path> <outfile>
  gnokey query vm/qrender --data "$SEALED:$1" -remote "$RPC" | sed '1{/^height:/d}' | sed '1s/^data: //' >"$OUT/$2"
  echo "---- Render($1) -> $OUT/$2"; cat "$OUT/$2"
}
qeval() { gnokey query vm/qeval --data "$1" -remote "$RPC" | sed -n 's/^data: //p'; }
commitment() { printf '%s' "$1|$2|$3|$4" | sha256sum | cut -d' ' -f1; }
wait_until() { local t=$1; while [ "$(date +%s)" -lt "$t" ]; do sleep 1; done; sleep 3; }

SEALED_ADDR=$(qeval "$SEALED.Address()" | sed -E 's/.*"(g1[0-9a-z]+)".*/\1/')
{
  echo "sealed realm: $SEALED ($SEALED_ADDR)"
  for n in "${NAMES[@]}"; do echo "$n: ${ADDR[$n]}"; done
} | tee "$OUT/accounts.txt"

# --- 0. seller prepares the sale tokens ---------------------------------
log "seller: faucet + approve SEALED for 100 TAVERN"
call seller tavern.Faucet "" --
call seller tavern.Approve "" -- "$SEALED_ADDR" 100

# --- 1. create ------------------------------------------------------------
NOW=$(date +%s)
COMMIT_END=$((NOW + COMMIT_SECS))
REVEAL_END=$((COMMIT_END + REVEAL_SECS))
log "seller: CreateAuction(100 TAVERN, reserve 0.05 GNOT)"
call seller CreateAuction "" -- "$TOKEN_KEY" 100 50000 "$COMMIT_END" "$REVEAL_END"
ID=1
render "" 01-home-created.md
render "auction/$ID" 02-auction-created.md

# --- 2. commit ------------------------------------------------------------
# name price(ugnot) amount deposit(ugnot)
BIDS=(
  "alice 300000 30 10000000"   # 0.3 GNOT x 30 = 9 GNOT; over-deposits 10 GNOT to hide her size
  "bob   250000 25 6250000"    # 0.25 GNOT x 25
  "carol 200000 40 8000000"    # 0.2 GNOT x 40
  "dave  200000 20 4000000"    # 0.2 GNOT x 20 (ties with carol)
  "erin  400000 50 20000000"   # 0.4 GNOT x 50, a sniper who never reveals
)
declare -A SALT
for b in "${BIDS[@]}"; do
  read -r n price amount deposit <<<"$b"
  SALT[$n]=$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')
  h=$(commitment "${ADDR[$n]}" "$price" "$amount" "${SALT[$n]}")
  log "$n: Commit(sealed hash $h, deposit ${deposit}ugnot)"
  call "$n" Commit "${deposit}ugnot" -- "$ID" "$h"
done
render "" 03-home-commit.md
render "auction/$ID" 04-auction-commit.md

# --- 3. reveal ------------------------------------------------------------
log "waiting for the commit phase to end"
wait_until "$COMMIT_END"
for b in "${BIDS[@]}"; do
  read -r n price amount deposit <<<"$b"
  [ "$n" = erin ] && continue # the no-show
  log "$n: Reveal($price, $amount, salt)"
  call "$n" Reveal "" -- "$ID" "$price" "$amount" "${SALT[$n]}"
done
render "auction/$ID" 05-auction-reveal.md

# --- 4. settle ------------------------------------------------------------
log "waiting for the reveal window to close"
wait_until "$REVEAL_END"
render "auction/$ID" 06-auction-closed.md
log "bob (anyone): Settle"
call bob Settle "" -- "$ID"
render "auction/$ID" 07-auction-settled.md

# --- 5. claim -------------------------------------------------------------
for n in alice bob carol dave erin seller; do
  log "$n: Claim"
  call "$n" Claim "" -- "$ID"
done
render "auction/$ID" 08-auction-claimed.md
render "" 09-home-final.md

log "TAVERN balances after claims"
for n in seller alice bob carol dave erin; do
  echo "$n: $(qeval "$TAVERN.BalanceOf(\"${ADDR[$n]}\")")"
done | tee "$OUT/balances.txt"
echo "sealed escrow: $(qeval "$TAVERN.BalanceOf(\"$SEALED_ADDR\")")" | tee -a "$OUT/balances.txt"
log "independent check (scripts/verify.py)"
python3 -I "$ROOT/scripts/verify.py" --rpc "http://$RPC" --realm "$SEALED" --id "$ID" | tee "$OUT/verify.txt"
log "done: outputs in $OUT"
