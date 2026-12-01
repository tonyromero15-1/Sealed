import type { Auction, Phase } from "../lib/sealed";

// How much of the current phase is left (1 = just started, 0 = over), for
// the countdown ring. undefined when no clock is running.
export function phaseFraction(a: Auction, phase: Phase, now: number): number | undefined {
  if (phase === "Commit") return (a.commitEnd - now) / Math.max(1, a.commitEnd - a.createdAt);
  if (phase === "Reveal") return (a.revealEnd - now) / Math.max(1, a.revealEnd - a.commitEnd);
  return undefined;
}

export function phaseEnd(a: Auction, phase: Phase): number {
  return phase === "Commit" ? a.commitEnd : phase === "Reveal" ? a.revealEnd : 0;
}
