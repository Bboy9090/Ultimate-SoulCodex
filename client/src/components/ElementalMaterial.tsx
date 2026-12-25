import {memo,useId} from "react";
const COLORS={
 Wood:["#c8f3b0","#4d986c","#163c37"],
 Fire:["#fff0a9","#e67a42","#6d2434"],
 Earth:["#f3daa1","#aa8157","#55433a"],
 Metal:["#f5f5ff","#a5b9cb","#47566d"],
 Water:["#bdedff","#438fbd","#163860"],
} as const;
export type PhaseElement=keyof typeof COLORS;
/** Original decorative five-phase materials. Not measured elemental strength. */
export const ElementalMaterial=memo(function ElementalMaterial({element,x,y,size}:{element:string;x:number;y:number;size:number}){
 const id=useId().replace(/[^A-Za-z0-9_-]/g,"");
 if(!Object.hasOwn(COLORS,element))return null;
 const [light,mid,dark]=COLORS[element as PhaseElement];
 return <svg x={x-size/2} y={y-size/2} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false" pointerEvents="none" data-element-material={element}>
  <defs><radialGradient id={id+"base"} cx="28%" cy="24%" r="80%"><stop stopColor={light}/><stop offset=".5" stopColor={mid}/><stop offset="1" stopColor={dark}/></radialGradient><clipPath id={id+"clip"}><circle cx="50" cy="50" r="39"/></clipPath></defs>
  <circle cx="50" cy="50" r="45" fill="none" stroke={light} strokeOpacity=".35" strokeDasharray="2 4"/>
  <circle cx="50" cy="50" r="39" fill={"url(#"+id+"base)"} stroke={light} strokeWidth="1"/>
  <g clipPath={"url(#"+id+"clip)"} fill="none">
   {element==="Wood"&&<g stroke={light} strokeLinecap="round"><path d="M47 91 Q55 60 45 12 M51 58 Q32 40 15 34 M50 45 Q67 25 83 21 M51 76 Q70 59 90 54 M47 32 Q34 20 28 9" strokeWidth="3"/>{[0,1,2,3].map(i=><ellipse key={i} cx={30+i*12} cy={36+(i%2)*18} rx="9" ry="4" transform={"rotate(-35 "+(30+i*12)+" "+(36+(i%2)*18)+")"} fill={light} opacity=".45"/>)}</g>}
   {element==="Fire"&&<g><path d="M24 87 Q10 51 42 31 Q49 22 47 8 Q75 29 62 52 Q80 43 86 25 Q103 66 72 90Z" fill={light} opacity=".64"/><path d="M42 89 Q27 68 51 48 Q50 65 65 61 Q81 83 61 93Z" fill="#fff4d5" opacity=".76"/></g>}
   {element==="Earth"&&<g stroke={light} strokeWidth=".8"><path d="M8 65 L34 27 58 66 78 40 96 75 V95 H8Z" fill={dark} opacity=".6"/><path d="M34 27 L47 65 24 50Z M78 40L85 73 66 60Z" fill={light} opacity=".55"/><path d="M5 80 Q28 69 52 80 T98 79 M6 89 Q27 81 49 91 T95 89" strokeWidth="2" opacity=".5"/></g>}
   {element==="Metal"&&<g stroke={light} strokeWidth=".8"><path d="M12 48 L38 17 70 19 91 53 67 89 31 82Z M38 17 L48 50 70 19 M12 48 L48 50 31 82 M91 53 L48 50 67 89 M48 50 L70 19" fill={dark} fillOpacity=".23"/><path d="M38 17 L48 50 12 48Z M48 50 L91 53 67 89Z" fill={light} opacity=".6"/></g>}
   {element==="Water"&&<g stroke={light} strokeLinecap="round">{Array.from({length:5},(_,i)=><path key={i} d={"M3 "+(30+i*12)+" Q25 "+(12+i*12)+" 50 "+(30+i*12)+" T97 "+(30+i*12)} strokeWidth={i===2?4:1.8} opacity={.36+i*.08}/>)}</g>}
  </g>
 </svg>;
});
