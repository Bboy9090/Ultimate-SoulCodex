import portrait from "@/assets/aureon-celestial-elder.png";
import { motion, useReducedMotion } from "framer-motion";
import {useEffect,useState} from "react";
import {COSMIC_MOTION_EVENT,readCosmicMotion} from "../lib/cosmicMotionPreference";
import "./AureonAvatar.css";

export type AureonState = "observing" | "focusing" | "explaining" | "comparing" | "confirming" | "warning";

const STATE_LABEL: Record<AureonState, string> = {
  observing: "observing",
  focusing: "focusing",
  explaining: "explaining",
  comparing: "comparing",
  confirming: "confirmed",
  warning: "warning",
};

/** Approved Celestial Elder artwork. Presentation only; never a source of chart evidence. */
export default function AureonAvatar({
  state = "observing",
  compact = false,
}: {
  state?: AureonState;
  compact?: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const [preference,setPreference]=useState(readCosmicMotion);
  useEffect(()=>{const sync=()=>setPreference(readCosmicMotion());window.addEventListener(COSMIC_MOTION_EVENT,sync);window.addEventListener("storage",sync);sync();return()=>{window.removeEventListener(COSMIC_MOTION_EVENT,sync);window.removeEventListener("storage",sync);};},[]);
  const still=Boolean(reducedMotion)||preference==="still";

  return (
    <motion.figure
      className={`aureon-avatar aureon-avatar--${state} ${compact ? "aureon-avatar--compact" : ""}`}
      aria-label={`Aureon, your celestial guide, ${STATE_LABEL[state]}`}
      initial={still ? false : { opacity: 0, y: 6, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: still ? 0 : 0.34, ease: [0.22, 1, 0.36, 1] }}
    >
      <motion.div
        className="aureon-avatar-portrait"
        animate={still ? {x:0,y:0,rotate:0,scale:1} : state === "focusing"
          ? { scale: [1, 1.025, 1], y: [0, -2.5, 0] }
          : state === "explaining"
            ? { y: [0, -2, 0], scale: [1, 1.015, 1] }
            : state === "comparing"
              ? { rotate: [0, -1.5, 1.5, 0] }
              : state === "confirming"
                ? { scale: [1, 1.035, 1] }
                : state === "warning"
                  ? { x: [0, -1.5, 1.5, 0], scale: [1, 1.01, 1] }
                  : { y: [0, -1.5, 0] }}
        transition={still ? {duration:0} : {
          duration: state === "focusing" ? 2.4 : state === "warning" ? 2.8 : state === "comparing" ? 3.2 : 4.6,
          repeat: 0,
          ease: "easeInOut",
        }}
      >
        <img src={portrait} alt="Aureon, a silver-blue alien elder with amber eyes and a sweeping crest" width={80} height={80} decoding="async" />
        <span className="aureon-avatar-signal" aria-hidden="true" />
      </motion.div>
      <figcaption>
        <span>Aureon</span>
        <span className="aureon-avatar-state">{STATE_LABEL[state]}</span>
      </figcaption>
    </motion.figure>
  );
}
