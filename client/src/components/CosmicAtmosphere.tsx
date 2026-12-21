import { useEffect, useRef, useState } from "react";
import {useLocation} from "wouter";
import {realmForPath} from "../lib/omniverseRealms";
import { applyCosmicMotion, readCosmicMotion, subscribeCosmicMotion } from "@/lib/cosmicMotionPreference";
import { permitsUltraVista } from "@/lib/cinematicVistaPolicy";
import cinematicVista from "@/assets/cosmic-vista.webp";
import ultraVista from "@/assets/cosmic-vista-8k.webp";
import "@/theme/cosmic-cinematic.css";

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
  const [allowUltra, setAllowUltra] = useState(false);
  const [cinematicReady, setCinematicReady] = useState(false);
  const [ultraReady, setUltraReady] = useState(false);
  // Ultra is a second layer, not a replacement URL: the precached cinematic
  // image and original art remain available during decode, failure and offline
  // restart. The wide-display check deliberately excludes high-DPR phones.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 3200px) and (min-height: 1600px)");
    const retinaWide = window.matchMedia("(min-width: 1600px) and (min-height: 900px) and (min-resolution: 2dppx)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduceData = window.matchMedia("(prefers-reduced-data: reduce)");
    const contrast = window.matchMedia("(prefers-contrast: more)");
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
    const updateEligibility = () => {
      const allowed = permitsUltraVista({
        wideDisplay: wide.matches || retinaWide.matches,
        finePointer: fine.matches,
        reducedData: reduceData.matches || connection?.saveData === true,
        highContrast: contrast.matches,
        visible: !document.hidden,
      });
      setAllowUltra(allowed);
      if (!allowed) setUltraReady(false);
    };
    const queries = [wide, retinaWide, fine, reduceData, contrast];
    updateEligibility();
    queries.forEach(query => query.addEventListener("change", updateEligibility));
    connection?.addEventListener?.("change", updateEligibility);
    document.addEventListener("visibilitychange", updateEligibility);
    return () => {
      queries.forEach(query => query.removeEventListener("change", updateEligibility));
      connection?.removeEventListener?.("change", updateEligibility);
      document.removeEventListener("visibilitychange", updateEligibility);
    };
  }, []);
  useEffect(() => {
    const node = root.current;
    if (!node || typeof window === "undefined") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduceData = window.matchMedia("(prefers-reduced-data: reduce)");
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
    let mode = readCosmicMotion();
    applyCosmicMotion(mode);

    let frame = 0;
    let targetX = 0, targetY = 0, actualX = 0, actualY = 0;
    let active = false;
    const layers = [["vista", -.35], ["far", -.24], ["near", -.62], ["stars", -.9], ["near-stars", -1.4]] as const;
    const canMove = () => !(document.hidden || !node.isConnected || reduce.matches || !fine.matches || reduceData.matches || connection?.saveData || mode !== "full");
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
    const leave = (event: PointerEvent) => { if (!event.relatedTarget) halt(); };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerout", leave, { passive: true });
    window.addEventListener("blur", halt);
    const unsubscribeMotion = subscribeCosmicMotion(value => {
      mode = value;
      applyCosmicMotion(value);
      changed();
    });
    document.addEventListener("visibilitychange", changed);
    reduce.addEventListener("change", changed);
    fine.addEventListener("change", changed);
    reduceData.addEventListener("change", changed);
    connection?.addEventListener?.("change", changed);
    return () => {
      halt();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerout", leave);
      window.removeEventListener("blur", halt);
      unsubscribeMotion();
      document.removeEventListener("visibilitychange", changed);
      reduce.removeEventListener("change", changed);
      fine.removeEventListener("change", changed);
      reduceData.removeEventListener("change", changed);
      connection?.removeEventListener?.("change", changed);
    };
  }, []);

  return (
    <div ref={root} className="sc-cosmic-atmosphere" aria-hidden="true" data-testid="cosmic-atmosphere" data-realm={realm}>
      <div className="sc-cosmic-vista" data-testid="cosmic-vista" data-quality={allowUltra && ultraReady ? "ultra" : cinematicReady ? "cinematic" : "original"}>
        <img className="sc-cinematic-image" data-ready={cinematicReady} data-testid="cinematic-vista-image" src={cinematicVista}
          alt="" decoding="async" draggable={false} onLoad={() => setCinematicReady(true)} onError={() => setCinematicReady(false)} />
        {allowUltra && <img className="sc-cinematic-image sc-cinematic-ultra" data-ready={ultraReady} data-testid="cinematic-ultra-image" src={ultraVista}
          alt="" decoding="async" draggable={false} loading="lazy" fetchPriority="low" onLoad={() => setUltraReady(true)} onError={() => setUltraReady(false)} />}
        <div className="sc-cinematic-vignette" />
      </div>
      <div className="sc-cosmic-nebula sc-cosmic-nebula--far" />
      <div className="sc-cosmic-nebula sc-cosmic-nebula--near" />
      <div className="sc-cosmic-stars sc-cosmic-stars--far" />
      <div className="sc-cosmic-stars sc-cosmic-stars--near" />
      <div className="sc-cosmic-horizon" key={realm} />
    </div>
  );
}
