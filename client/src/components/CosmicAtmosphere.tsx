import { useEffect, useRef } from "react";
import {useLocation} from "wouter";
import {realmForPath} from "../lib/omniverseRealms";
import { applyCosmicMotion, COSMIC_MOTION_EVENT, readCosmicMotion } from "@/lib/cosmicMotionPreference";

/**
 * Decorative, global deep-space atmosphere. No chart data, geolocation,
 * accelerometer, network requests, images or persistent tracking involved.
 * Movement runs only for fine-pointer users who have not requested less motion
 * or reduced data, and only while the document is visible.
 */
export default function CosmicAtmosphere() {
  const root = useRef<HTMLDivElement>(null);
  const [pathname]=useLocation();
  const realm=realmForPath(pathname);
  useEffect(() => {
    const node = root.current;
    if (!node || typeof window === "undefined") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    applyCosmicMotion(readCosmicMotion());

    let frame = 0;
    let targetX = 0, targetY = 0, actualX = 0, actualY = 0;
    let active = false;
    const animate = () => {
      frame = 0;
      if (document.hidden || !node.isConnected || reduce.matches || readCosmicMotion() !== "full") { active = false; return; }
      actualX += (targetX - actualX) * 0.075;
      actualY += (targetY - actualY) * 0.075;
      for (const [layer, factor] of [["far", -.24], ["near", -.62], ["stars", -.9], ["near-stars", -1.4]] as const) {
        node.style.setProperty(`--cosmic-${layer}-x`, (actualX * factor).toFixed(2) + "px");
        node.style.setProperty(`--cosmic-${layer}-y`, (actualY * factor).toFixed(2) + "px");
      }
      if (Math.abs(targetX - actualX) > 0.15 || Math.abs(targetY - actualY) > 0.15) {
        frame = window.requestAnimationFrame(animate);
      } else active = false;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType && event.pointerType !== "mouse") return;
      if (reduce.matches || !fine.matches || saveData || readCosmicMotion() !== "full") return;
      targetX = (event.clientX / Math.max(1, window.innerWidth) - 0.5) * 24;
      targetY = (event.clientY / Math.max(1, window.innerHeight) - 0.5) * 18;
      if (!active && !document.hidden) { active = true; frame = window.requestAnimationFrame(animate); }
    };
    const halt = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      active = false;
    };
    const changed = () => {
      if (reduce.matches || !fine.matches || document.hidden || readCosmicMotion() !== "full") halt();
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener(COSMIC_MOTION_EVENT, changed);
    document.addEventListener("visibilitychange", changed);
    reduce.addEventListener("change", changed);
    fine.addEventListener("change", changed);
    return () => {
      halt();
      window.removeEventListener("pointermove", move);
      window.removeEventListener(COSMIC_MOTION_EVENT, changed);
      document.removeEventListener("visibilitychange", changed);
      reduce.removeEventListener("change", changed);
      fine.removeEventListener("change", changed);
    };
  }, []);

  return (
    <div ref={root} className="sc-cosmic-atmosphere" aria-hidden="true" data-testid="cosmic-atmosphere" data-realm={realm}>
      <div className="sc-cosmic-nebula sc-cosmic-nebula--far" />
      <div className="sc-cosmic-nebula sc-cosmic-nebula--near" />
      <div className="sc-cosmic-stars sc-cosmic-stars--far" />
      <div className="sc-cosmic-stars sc-cosmic-stars--near" />
      <div className="sc-cosmic-horizon" key={realm} />
    </div>
  );
}
