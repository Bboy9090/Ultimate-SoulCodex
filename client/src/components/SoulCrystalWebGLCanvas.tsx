import {useLayoutEffect,useRef} from "react";
import {crystalVertexData,drawCrystalFrame,type CrystalMaterial} from "../lib/soulCrystalWebGL";
import type {CrystalCategory,CrystalView} from "../lib/soulCrystalGeometry";

export type CrystalRenderStatus="idle"|"ready"|"unavailable"|"lost";
/** Opt-in static preview. SVG remains mounted and becomes visible on failure.
 * Context creation and drawing are local; no GPU identifiers or telemetry. */
export default function SoulCrystalWebGLCanvas({categories,materials,view,focus,visible,onStatus}:{
 categories:readonly CrystalCategory[];materials:readonly CrystalMaterial[];view:CrystalView;focus:number;visible:boolean;onStatus:(s:CrystalRenderStatus)=>void;
}){
 const canvasRef=useRef<HTMLCanvasElement>(null);
 useLayoutEffect(()=>{
  const canvas=canvasRef.current;
  if(!canvas)return;
  const lost=()=>onStatus("lost");
  canvas.addEventListener("webglcontextlost",lost);
  try{
   const gl=canvas.getContext("webgl",{alpha:true,depth:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:true,powerPreference:"low-power"});
   if(!gl){onStatus("unavailable");}
   else if(gl.isContextLost()){onStatus("lost");}
   else{
    const data=crystalVertexData(categories,view,materials,focus);
    onStatus(drawCrystalFrame(gl,data)?"ready":"unavailable");
   }
  }catch{onStatus("unavailable");}
  return ()=>canvas.removeEventListener("webglcontextlost",lost);
 },[categories,materials,view,focus,onStatus]);
 return <canvas ref={canvasRef} width={540} height={540} className="sco-crystal-webgl" style={{visibility:visible?"visible":"hidden"}} aria-hidden="true" data-testid="soul-crystal-webgl"/>;
}
