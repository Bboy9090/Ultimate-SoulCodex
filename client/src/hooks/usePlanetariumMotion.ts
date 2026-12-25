import { useEffect, useRef, useState } from "react";
import { readCosmicMotion, subscribeCosmicMotion, type CosmicMotion } from "@/lib/cosmicMotionPreference";

type MotionInputs = {
  mode: CosmicMotion;
  reduced: boolean;
  dataSaver: boolean;
  visible: boolean;
  inView: boolean;
  paused: boolean;
};

/** The policy is independent of rendering, and affects decoration only. */
export function planetariumMotionState({ mode, reduced, dataSaver, visible, inView, paused }: MotionInputs) {
  if (mode === "still" || reduced || dataSaver) return "suppressed";
  if (paused) return "paused";
  if (!visible || !inView) return "offscreen";
  return mode;
}

/** Never run the ornamental animation when hidden, outside the visible
 * viewport, or contrary to the device's visual/data preferences. */
export function usePlanetariumMotion(reduced: boolean, paused: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState(readCosmicMotion);
  const [visible, setVisible] = useState(() => typeof document !== "undefined" && !document.hidden);
  const [inView, setInView] = useState(false);
  const [dataSaver, setDataSaver] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeCosmicMotion(setMode);
    const updateVisibility = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", updateVisibility);
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
    const dataPreference = window.matchMedia("(prefers-reduced-data: reduce)");
    const updateData = () => setDataSaver(Boolean(connection?.saveData || dataPreference.matches));
    updateData();
    connection?.addEventListener?.("change", updateData);
    dataPreference.addEventListener("change", updateData);
    const node = ref.current;
    const observer = typeof IntersectionObserver !== "undefined" && node
      ? new IntersectionObserver(([entry]) => setInView(Boolean(entry?.isIntersecting)), { threshold: 0 })
      : null;
    if (observer && node) observer.observe(node);
    // No observer means no indefinite animation, not assumed visibility.
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", updateVisibility);
      connection?.removeEventListener?.("change", updateData);
      dataPreference.removeEventListener("change", updateData);
      observer?.disconnect();
    };
  }, []);

  const state = planetariumMotionState({ mode, reduced, dataSaver, visible, inView, paused });
  return { ref, state, suppressed: mode === "still" || reduced || dataSaver };
}
