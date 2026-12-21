import { useEffect, useRef } from "react";
import {useLocation} from "wouter";
import {realmForPath} from "../lib/omniverseRealms";
import { applyCosmicMotion, readCosmicMotion, subscribeCosmicMotion } from "@/lib/cosmicMotionPreference";

/**
 * Decorative, global deep-space atmosphere. No chart data, geolocation,
 * accelerometer, external network requests or persistent tracking involved.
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
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
    let mode = readCosmicMotion();
    applyCosmicMotion(mode);

    let frame = 0;
    let targetX = 0, targetY = 0, actualX = 0, actualY = 0;
    let active = false;
    const layers = [["vista", -.35], ["far", -.24], ["near", -.62], ["stars", -.9], ["near-stars", -1.4]] as const;
    const canMove = () => !(document.hidden || !node.isConnected || reduce.matches || !fine.matches || connection?.saveData || mode !== "full");
    const halt = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      active = false;
      targetX = targetY = actualX = actualY = 0;
      for (const [layer] of layers) {
        node.style.removeProperty(`--cosmic-${layer}-x`);
        node.style.removeProperty(`--cosmic-${layer}-y`);
      }
    };
    const animate = () => {
      frame = 0;
      if (!canMove()) { halt(); return; }
      actualX += (targetX - actualX) * 0.075;
      actualY += (targetY - actualY) * 0.075;
      for (const [layer, factor] of layers) {
        node.style.setProperty(`--cosmic-${layer}-x`, (actualX * factor).toFixed(2) + "px");
        node.style.setProperty(`--cosmic-${layer}-y`, (actualY * factor).toFixed(2) + "px");
      }
      if (Math.abs(targetX - actualX) > 0.15 || Math.abs(targetY - actualY) > 0.15) {
        frame = window.requestAnimationFrame(animate);
      } else active = false;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType && event.pointerType !== "mouse") return;
      if (!canMove()) { halt(); return; }
      targetX = (event.clientX / Math.max(1, window.innerWidth) - 0.5) * 43;
      targetY = (event.clientY / Math.max(1, window.innerHeight) - 0.5) * 30;
      if (!active) { active = true; frame = window.requestAnimationFrame(animate); }
    };
    const changed = () => { if (!canMove()) halt(); };
    window.addEventListener("pointermove", move, { passive: true });
    const unsubscribeMotion = subscribeCosmicMotion(value => {
      mode = value;
      applyCosmicMotion(value);
      changed();
    });
    document.addEventListener("visibilitychange", changed);
    reduce.addEventListener("change", changed);
    fine.addEventListener("change", changed);
    connection?.addEventListener?.("change", changed);
    return () => {
      halt();
      window.removeEventListener("pointermove", move);
      unsubscribeMotion();
      document.removeEventListener("visibilitychange", changed);
      reduce.removeEventListener("change", changed);
      fine.removeEventListener("change", changed);
      connection?.removeEventListener?.("change", changed);
    };
  }, []);

  return (
    <div ref={root} className="sc-cosmic-atmosphere" aria-hidden="true" data-testid="cosmic-atmosphere" data-realm={realm}>
      <div className="sc-cosmic-vista" key={realm} data-testid="cosmic-vista" />
      <div className="sc-cosmic-nebula sc-cosmic-nebula--far" />
      <div className="sc-cosmic-nebula sc-cosmic-nebula--near" />
      <div className="sc-cosmic-stars sc-cosmic-stars--far" />
      <div className="sc-cosmic-stars sc-cosmic-stars--near" />
      <div className="sc-cosmic-horizon" key={realm} />
    </div>
  );
}
