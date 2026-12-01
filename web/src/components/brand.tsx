import { motion, useReducedMotion } from "framer-motion";
import { useId } from "react";
import type { Phase } from "../lib/sealed";

// Wax seals and envelopes: the visual language of SEALED.

export function WaxSeal({ size = 40, letter = "S", className = "" }: { size?: number; letter?: string; className?: string }) {
  const id = useId().replace(/:/g, "");
  // A wobbly scalloped rim, like pressed wax.
  const pts = Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    const r = 46 + (i % 2 ? 3.5 : -1) + Math.sin(i * 1.7) * 1.2;
    return `${50 + r * Math.cos(a)},${50 + r * Math.sin(a)}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden>
      <defs>
        <radialGradient id={`w${id}`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#f5a524" />
          <stop offset=".45" stopColor="#e2532a" />
          <stop offset="1" stopColor="#8f1d14" />
        </radialGradient>
      </defs>
      <polygon points={pts} fill={`url(#w${id})`} />
      <circle cx="50" cy="50" r="31" fill="none" stroke="rgba(60,10,5,.45)" strokeWidth="3" />
      <circle cx="50" cy="50" r="31" fill="none" stroke="rgba(255,220,180,.25)" strokeWidth="1" transform="translate(-1 -1)" />
      <text x="50" y="51" textAnchor="middle" dominantBaseline="central" fontFamily="Instrument Serif, serif" fontSize="40" fill="rgba(70,12,6,.75)">
        {letter}
      </text>
    </svg>
  );
}

// Envelope; `open` lifts the flap.
export function Envelope({ width = 64, open = false, sealed = true, className = "" }: { width?: number; open?: boolean; sealed?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 64 44" width={width} height={(width * 44) / 64} className={className} aria-hidden>
      <rect x="1" y="1" width="62" height="42" rx="4" fill="#f3e6d6" stroke="#cbb69f" />
      <path d="M1 41 L26 22 M63 41 L38 22" stroke="#d9c5ae" strokeWidth="1.2" fill="none" />
      <path d={open ? "M1 5 L32 -18 L63 5" : "M1 3 L32 26 L63 3"} fill={open ? "#ead9c4" : "#e9d7c1"} stroke="#cbb69f" />
      {sealed && !open && (
        <g transform="translate(24 15)">
          <circle cx="8" cy="8" r="8" fill="#c2321f" />
          <circle cx="8" cy="8" r="5" fill="none" stroke="#8f1d14" strokeWidth="1.2" />
        </g>
      )}
    </svg>
  );
}

// Round wax-coloured avatar with the token's initial; the hue is derived from the symbol.
export function TokenAvatar({ symbol, size = 44 }: { symbol: string; size?: number }) {
  let h = 0;
  for (const ch of symbol) h = (h * 31 + ch.charCodeAt(0)) % 360;
  const hue = 4 + (h % 22); // stay in the wax red-orange range
  return (
    <div
      className="grid shrink-0 place-items-center rounded-full font-display text-ink-950 shadow-wax"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.5,
        background: `radial-gradient(circle at 35% 30%, hsl(${hue + 22} 95% 64%), hsl(${hue + 6} 78% 50%) 50%, hsl(${hue} 72% 30%))`,
      }}
      aria-hidden
    >
      {symbol.slice(0, 1).toUpperCase()}
    </div>
  );
}

export function PhaseIcon({ phase, size = 14 }: { phase: Phase; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (phase) {
    case "Commit": // sealed envelope
      return (
        <svg {...common}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /><circle cx="12" cy="13" r="2.2" fill="currentColor" /></svg>
      );
    case "Reveal": // open envelope
      return (
        <svg {...common}><path d="M3 10l9-6 9 6v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M3 10l9 6 9-6" /></svg>
      );
    case "Ready to settle": // hourglass
      return (
        <svg {...common}><path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9" /></svg>
      );
    case "Settled": // seal with check
      return (
        <svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M8.5 12.2l2.4 2.4 4.6-5" /></svg>
      );
  }
}

// Ring that empties as the current phase runs out.
export function CountdownRing({ fraction, size = 22, children }: { fraction: number; size?: number; children?: React.ReactNode }) {
  const r = 10;
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fraction));
  return (
    <span className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="12" cy="12" r={r} fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="2" />
        <circle cx="12" cy="12" r={r} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - f)} style={{ transition: "stroke-dashoffset 1s linear" }} />
      </svg>
      {children}
    </span>
  );
}

// The "SETTLED" rubber stamp, pressed in once when it appears.
export function Stamp({ text = "SETTLED", className = "" }: { text?: string; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={`pointer-events-none select-none rounded-lg border-[3px] border-seal/80 px-3 py-1 font-display text-2xl tracking-[0.2em] text-seal/90 sm:text-3xl ${className}`}
      style={{ rotate: -8, textShadow: "0 0 18px rgba(240,138,60,.35)", boxShadow: "inset 0 0 0 2px rgba(240,138,60,.15)" }}
      initial={reduce ? false : { scale: 2.4, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 520, damping: 20, delay: 0.25 }}
      aria-label={text}
    >
      {text}
    </motion.div>
  );
}
