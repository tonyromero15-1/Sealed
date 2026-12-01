import { motion } from "framer-motion";
import { WaxSeal } from "./brand";

// Plays once when a bid is sealed: the envelope flap folds shut (~280ms),
// then a wax seal stamps down on it (~320ms) with a small shock ring.
// Rendered only when motion is allowed; the caller skips it otherwise.
export function SealMoment() {
  const open = "M10 40 L80 -2 L150 40";
  const closed = "M10 40 L80 88 L150 40";
  return (
    <motion.div
      className="absolute inset-0 z-20 grid place-items-center rounded-3xl bg-ink-950/85 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      role="status"
      aria-label="Bid sealed"
    >
      <div className="relative">
        <svg viewBox="0 0 160 120" width="220" height="165" aria-hidden>
          <rect x="10" y="40" width="140" height="78" rx="6" fill="#f3e6d6" stroke="#cbb69f" strokeWidth="1.5" />
          <path d="M10 116 L68 72 M150 116 L92 72" stroke="#d9c5ae" strokeWidth="1.5" fill="none" />
          <motion.path
            fill="#e9d7c1"
            stroke="#cbb69f"
            strokeWidth="1.5"
            initial={{ d: open }}
            animate={{ d: closed }}
            transition={{ duration: 0.28, ease: [0.5, 0, 0.3, 1] }}
          />
        </svg>
        <motion.div
          className="absolute left-1/2 top-[62%] -translate-x-1/2 -translate-y-1/2"
          initial={{ scale: 2.6, opacity: 0, rotate: -18 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          transition={{ delay: 0.28, type: "spring", stiffness: 650, damping: 18 }}
        >
          <WaxSeal size={64} />
        </motion.div>
        <motion.div
          className="absolute left-1/2 top-[62%] h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-seal"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: [0.8, 2.2], opacity: [0, 0.8, 0] }}
          transition={{ delay: 0.36, duration: 0.45, ease: "easeOut" }}
        />
        <motion.div
          className="mt-3 text-center font-display text-3xl italic text-ink-100"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.25 }}
        >
          Sealed.
        </motion.div>
      </div>
    </motion.div>
  );
}
