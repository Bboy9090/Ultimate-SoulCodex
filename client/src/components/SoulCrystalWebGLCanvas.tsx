import {useLayoutEffect,useRef} from "react";
import {crystalVertexData,createCrystalRenderer,type CrystalMaterial} from "../lib/soulCrystalWebGL";
import type {CrystalCategory,CrystalView} from "../lib/soulCrystalGeometry";

export type CrystalRenderStatus="idle"|"ready"|"unavailable"|"lost";
/** Opt-in event-driven preview. Context and linked program live only while mounted.
 * SVG stays mounted and becomes visible on failure. No GPU identity collection. */
export default function SoulCrystalWebGLCanvas({categories,materials,view,focus,visible,onStatus}:{
 categories:readonly CrystalCategory[];materials:readonly CrystalMaterial[];view:CrystalView;focus:number;visible:boolean;onStatus:(s:CrystalRenderStatus)=>void;
}){
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const rendererRef=useRef<ReturnType<typeof createCrystalRenderer>>(null);
 useLayoutEffect(()=>{
  const canvas=canvasRef.current;
  if(!canvas)return;
  const release=()=>{rendererRef.current?.dispose();rendererRef.current=null;};
  const lost=()=>{release();onStatus("lost");};
  canvas.addEventListener("webglcontextlost",lost);
  try{
   const gl=canvas.getContext("webgl",{alpha:true,depth:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:true,powerPreference:"low-power"});
   if(!gl)onStatus("unavailable");
   else if(gl.isContextLost())onStatus("lost");
   else{
    rendererRef.current=createCrystalRenderer(gl);
    if(!rendererRef.current)onStatus("unavailable");
   }
  }catch{release();onStatus("unavailable");}
  return ()=>{canvas.removeEventListener("webglcontextlost",lost);release();};
 },[onStatus]);
 useLayoutEffect(()=>{
  const renderer=rendererRef.current;
  if(!renderer)return;
  try{
   const data=crystalVertexData(categories,view,materials,focus);
   if(renderer.draw(data)){onStatus("ready");return;}
  }catch{/* Explicit fallback below; no silent success. */}
  renderer.dispose();rendererRef.current=null;onStatus("unavailable");
 },[categories,materials,view,focus,onStatus]);
 return <canvas ref={canvasRef} width={540} height={540} className="sco-crystal-webgl" style={{visibility:visible?"visible":"hidden"}} aria-hidden="true" data-testid="soul-crystal-webgl"/>;
}
