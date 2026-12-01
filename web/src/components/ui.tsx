import { navigate } from "../hooks";
import type { ReactNode } from "react";
import type { Phase } from "../lib/sealed";
import { CountdownRing, PhaseIcon } from "./brand";

const PHASE_STYLE: Record<Phase, string> = {
  Commit: "border-seal/50 bg-seal-dim/80 text-seal",
  Reveal: "border-sky-300/40 bg-sky-400/10 text-sky-200",
  "Ready to settle": "border-ink-500 bg-ink-800 text-ink-100",
  Settled: "border-emerald-300/40 bg-emerald-400/10 text-emerald-200",
};

// Phase pill with an icon; while a phase is running, the icon sits in a ring
// that empties as the phase's time runs out.
export function PhaseBadge({ phase, fraction }: { phase: Phase; fraction?: number }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border py-1 pl-1.5 pr-3 text-xs font-semibold ${PHASE_STYLE[phase]}`}>
      {fraction !== undefined ? (
        <CountdownRing fraction={fraction} size={20}>
          <PhaseIcon phase={phase} size={11} />
        </CountdownRing>
      ) : (
        <span className="grid h-5 w-5 place-items-center"><PhaseIcon phase={phase} size={14} /></span>
      )}
      {phase}
    </span>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="num text-lg font-semibold text-ink-100">{value}</div>
      {hint && <div className="text-xs text-ink-500">{hint}</div>}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "error" | "ok"; children: ReactNode }) {
  const style = {
    info: "border-ink-700 bg-ink-850 text-ink-300",
    warn: "border-seal/50 bg-seal-dim text-seal-soft",
    error: "border-red-500/40 bg-red-500/10 text-red-300",
    ok: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  }[tone];
  return <div className={`rounded-2xl border px-4 py-3 text-sm leading-relaxed ${style}`}>{children}</div>;
}

export function Mono({ children }: { children: ReactNode }) {
  return <span className="break-all font-mono text-xs text-ink-300">{children}</span>;
}

// Internal link that uses the path router (no full reload).
export function Link({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}
