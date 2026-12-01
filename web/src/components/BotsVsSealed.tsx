import { motion, useReducedMotion } from "framer-motion";

// A 6-second loop that tells the whole idea without words:
//   top    - normal launch: a bot buys at 0.01s, the price spikes, humans buy the top.
//   bottom - SEALED: sealed envelopes drop in, open at the same moment, and every
//            bid slides onto one clearing-price line.
// With prefers-reduced-motion it renders the final frame, still.

const D = 6; // seconds per loop
const loop = (times: number[]) => ({ duration: D, times, repeat: Infinity, ease: "easeInOut" as const });
const INSTANT = { duration: 0 };

const ENV_X = [70, 140, 210, 280, 350];
const BID_Y = [232, 246, 238, 252, 243]; // each sealed bid's own price (higher = smaller y)
const CLEAR_Y = 262; // the clearing price everyone pays
const ENV_TOP = 292;

export function BotsVsSealed() {
  const still = useReducedMotion();
  return (
    <figure className="card relative overflow-hidden p-3 sm:p-4" aria-label="A bot buys first on a normal launch; on SEALED every bid pays one price">
      <svg viewBox="0 0 420 366" className="block h-auto w-full" role="img">
        <defs>
          <filter id="glow" x="-20%" y="-200%" width="140%" height="500%">
            <feGaussianBlur stdDeviation="3.5" />
          </filter>
          {/* userSpaceOnUse: a bounding-box gradient can't paint a perfectly flat line */}
          <linearGradient id="waxline" gradientUnits="userSpaceOnUse" x1="36" y1="0" x2="396" y2="0">
            <stop offset="0" stopColor="#e2532a" />
            <stop offset="1" stopColor="#f5a524" />
          </linearGradient>
        </defs>

        {/* ---------------- Normal launch ---------------- */}
        <rect x="4" y="4" width="412" height="168" rx="16" fill="#1a1210" stroke="#4a2a22" />
        <text x="22" y="30" className="fill-ink-300" fontSize="11" letterSpacing="2.2" fontWeight="600">NORMAL LAUNCH</text>
        <text x="22" y="47" fill="#e0715a" fontSize="12.5" fontFamily="Instrument Serif, serif" fontStyle="italic">fastest wins</text>
        <line x1="22" y1="152" x2="400" y2="152" stroke="#3a2c27" />
        <motion.path
          d="M24 146 L112 144 L138 66 L200 54 L250 60 L300 50 L398 48"
          fill="none" stroke="#e0715a" strokeWidth="2.5" strokeLinejoin="round" strokeDasharray="440"
          animate={still ? { strokeDashoffset: 0, opacity: 1 } : { strokeDashoffset: [440, 440, 0, 0, 440], opacity: [0, 1, 1, 1, 0] }}
          transition={still ? INSTANT : loop([0, 0.07, 0.42, 0.95, 1])}
        />
        {/* the bot, first in line */}
        <motion.g
          animate={still ? { opacity: 1 } : { opacity: [0, 0, 1, 1, 0], scale: [0.6, 0.6, 1, 1, 1] }}
          transition={still ? INSTANT : loop([0, 0.04, 0.09, 0.95, 1])}
          style={{ transformOrigin: "112px 144px" }}
        >
          <circle cx="112" cy="144" r="5" fill="#7ee0a8" />
          <rect x="74" y="98" width="86" height="26" rx="13" fill="#123a28" stroke="#2f7d58" />
          <text x="117" y="115" textAnchor="middle" fontSize="12" fill="#9af0c0" fontFamily="JetBrains Mono, monospace">🤖 0.01s</text>
        </motion.g>
        <motion.text
          x="152" y="96" fontSize="12" fill="#e0715a" fontFamily="JetBrains Mono, monospace"
          animate={still ? { opacity: 1 } : { opacity: [0, 0, 1, 1, 0] }}
          transition={still ? INSTANT : loop([0, 0.3, 0.36, 0.95, 1])}
        >
          price ×4
        </motion.text>
        {/* humans buy at the top */}
        {[218, 262, 306].map((x, i) => (
          <motion.g
            key={x}
            animate={still ? { opacity: 1 } : { opacity: [0, 0, 1, 1, 0], y: [-8, -8, 0, 0, 0] }}
            transition={still ? INSTANT : loop([0, 0.46 + i * 0.05, 0.5 + i * 0.05, 0.95, 1])}
          >
            <circle cx={x} cy={i === 1 ? 57 : i === 2 ? 52 : 57} r="5" fill="#f5ede5" />
            <text x={x} y={i === 1 ? 82 : i === 2 ? 77 : 82} textAnchor="middle" fontSize="13">🧑</text>
          </motion.g>
        ))}
        <motion.text
          x="398" y="140" textAnchor="end" fontSize="14" fill="#f5ede5" fontFamily="Instrument Serif, serif" fontStyle="italic"
          animate={still ? { opacity: 1 } : { opacity: [0, 0, 1, 1, 0] }}
          transition={still ? INSTANT : loop([0, 0.6, 0.66, 0.95, 1])}
        >
          humans buy the top
        </motion.text>

        {/* ---------------- SEALED ---------------- */}
        <rect x="4" y="190" width="412" height="172" rx="16" fill="#1f1511" stroke="#6b3a22" />
        <text x="22" y="216" fontSize="11" letterSpacing="2.2" fontWeight="600" fill="#f08a3c">SEALED</text>
        <text x="22" y="233" fill="#fcd9a8" fontSize="12.5" fontFamily="Instrument Serif, serif" fontStyle="italic">best bids win, one price</text>

        {/* clearing line with glow */}
        <motion.g
          animate={still ? { opacity: 1 } : { opacity: [0, 0, 1, 1, 0] }}
          transition={still ? INSTANT : loop([0, 0.74, 0.8, 0.95, 1])}
        >
          <rect x="36" y={CLEAR_Y - 4} width="360" height="8" rx="4" fill="#f5a524" opacity=".6" filter="url(#glow)" />
          <motion.line
            x1="36" y1={CLEAR_Y} x2="396" y2={CLEAR_Y} stroke="url(#waxline)" strokeWidth="2.5" strokeDasharray="360"
            animate={still ? { strokeDashoffset: 0 } : { strokeDashoffset: [360, 360, 0, 0, 0] }}
            transition={still ? INSTANT : loop([0, 0.74, 0.82, 0.95, 1])}
          />
        </motion.g>
        <motion.text
          x="396" y={CLEAR_Y - 9} textAnchor="end" fontSize="14" fill="#fcd9a8" fontFamily="Instrument Serif, serif" fontStyle="italic"
          animate={still ? { opacity: 1 } : { opacity: [0, 0, 1, 1, 0] }}
          transition={still ? INSTANT : loop([0, 0.84, 0.88, 0.95, 1])}
        >
          everyone pays this
        </motion.text>

        {ENV_X.map((cx, i) => {
          const x0 = cx - 23;
          const x1 = cx + 23;
          const drop = 0.04 + i * 0.045;
          const closed = `M${x0} ${ENV_TOP} L${cx} ${ENV_TOP + 17} L${x1} ${ENV_TOP}`;
          const open = `M${x0} ${ENV_TOP} L${cx} ${ENV_TOP - 15} L${x1} ${ENV_TOP}`;
          return (
            <g key={cx}>
              {/* the bid inside, rising to its price, then onto the clearing line */}
              <motion.circle
                cx={cx} r="5.5" fill="#f5a524" stroke="#fff3e0" strokeWidth="1.2"
                animate={
                  still
                    ? { cy: CLEAR_Y, opacity: 1 }
                    : { cy: [ENV_TOP + 6, ENV_TOP + 6, BID_Y[i], BID_Y[i], CLEAR_Y, CLEAR_Y, ENV_TOP + 6], opacity: [0, 0, 1, 1, 1, 1, 0] }
                }
                transition={still ? INSTANT : loop([0, 0.56, 0.66, 0.74, 0.84, 0.95, 1])}
              />
              <motion.g
                animate={still ? { opacity: 1, y: 0 } : { opacity: [0, 0, 1, 1, 0], y: [-70, -70, 0, 0, 0] }}
                transition={still ? INSTANT : loop([0, drop, drop + 0.12, 0.95, 1])}
              >
                <rect x={x0} y={ENV_TOP} width="46" height="32" rx="3" fill="#f3e6d6" stroke="#cbb69f" />
                <path d={`M${x0} ${ENV_TOP + 32} L${cx - 6} ${ENV_TOP + 15} M${x1} ${ENV_TOP + 32} L${cx + 6} ${ENV_TOP + 15}`} stroke="#d9c5ae" />
                <motion.path
                  fill="#e9d7c1" stroke="#cbb69f"
                  animate={still ? { d: open } : { d: [closed, closed, open, open, closed] }}
                  transition={still ? INSTANT : loop([0, 0.52, 0.56, 0.97, 1])}
                />
                <motion.circle
                  cx={cx} cy={ENV_TOP + 15} r="6" fill="#c2321f" stroke="#8f1d14"
                  animate={still ? { opacity: 0 } : { opacity: [1, 1, 0, 0, 1], scale: [1, 1, 1.6, 1, 1] }}
                  transition={still ? INSTANT : loop([0, 0.52, 0.56, 0.97, 1])}
                  style={{ transformOrigin: `${cx}px ${ENV_TOP + 15}px` }}
                />
              </motion.g>
            </g>
          );
        })}
      </svg>
      <figcaption className="sr-only">
        On a normal launch a bot buys at 0.01 seconds and humans buy at the top. On SEALED, bids are sealed, opened together, and every winner pays one clearing price.
      </figcaption>
    </figure>
  );
}
