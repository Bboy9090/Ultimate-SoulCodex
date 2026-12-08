import {memo,useId} from "react";

export const MATERIALS={
 sun:{kind:"corona",light:"#fff2b3",mid:"#f7a52c",dark:"#99341e"},
 moon:{kind:"craters",light:"#f1f4ff",mid:"#9faec7",dark:"#303a56"},
 mercury:{kind:"craters",light:"#daccc0",mid:"#8f8179",dark:"#342d3c"},
 venus:{kind:"clouds",light:"#ffe7b4",mid:"#d79a65",dark:"#71454a"},
 mars:{kind:"terrain",light:"#ffc29a",mid:"#be5b42",dark:"#532a33"},
 jupiter:{kind:"bands",light:"#ffe1b1",mid:"#bd896d",dark:"#69424d"},
 saturn:{kind:"rings",light:"#fff0c3",mid:"#c1a474",dark:"#61536b"},
 uranus:{kind:"ice",light:"#c2fcf7",mid:"#60b6ca",dark:"#235369"},
 neptune:{kind:"storm",light:"#a4cfff",mid:"#4868d5",dark:"#242d78"},
 pluto:{kind:"terrain",light:"#e1cde0",mid:"#a18b9d",dark:"#4e3b57"},
} as const;
export type MaterialBody=keyof typeof MATERIALS;
const craters=[[-20,-12,10],[17,-22,6],[21,12,13],[-11,22,8],[-27,11,4],[3,-2,5]] as const;
const rays=Array.from({length:24},(_,i)=>{const a=i*Math.PI/12;return {x1:50+41*Math.cos(a),y1:50+41*Math.sin(a),x2:50+(i%3===0?49:45)*Math.cos(a),y2:50+(i%3===0?49:45)*Math.sin(a)};});
const bandPaths=Array.from({length:7},(_,i)=>{const y=23+i*9;return "M9 "+y+" Q31 "+(y+7)+" 50 "+y+" T91 "+y;});
/** Procedural decorative material only: no real textures, scale or surface map.
 * Nested SVG accepts either existing instrument coordinate system. No canvas,
 * timers, GPU allocation, remote images or animation loop. */
export const CelestialMaterial=memo(function CelestialMaterial({body,x,y,size}:{body:string;x:number;y:number;size:number}){
 const uid=useId().replace(/[^A-Za-z0-9_-]/g,"");
 if(!Object.hasOwn(MATERIALS,body))return null;
 const m=MATERIALS[body as MaterialBody];
 return <svg x={x-size/2} y={y-size/2} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false" className="sco-material" data-material={body} pointerEvents="none">
  <defs>
   <radialGradient id={uid+"surface"} cx="28%" cy="24%" r="82%"><stop stopColor={m.light}/><stop offset=".42" stopColor={m.mid}/><stop offset="1" stopColor={m.dark}/></radialGradient>
   <radialGradient id={uid+"shade"} cx="30%" cy="27%" r="76%"><stop offset=".38" stopColor="#050817" stopOpacity="0"/><stop offset="1" stopColor="#050817" stopOpacity=".7"/></radialGradient>
   <clipPath id={uid+"clip"}><circle cx="50" cy="50" r="34"/></clipPath>
  </defs>
  {m.kind==="corona"&&<g stroke={m.light} strokeWidth=".9" opacity=".75">{rays.map((ray,i)=><line key={i} {...ray}/>)}</g>}
  {m.kind==="rings"&&<g transform="rotate(-28 50 50)" fill="none" stroke={m.light}><ellipse cx="50" cy="50" rx="47" ry="15" strokeWidth="4" opacity=".5"/><ellipse cx="50" cy="50" rx="43" ry="12" strokeWidth="1.2" opacity=".9"/></g>}
  <circle cx="50" cy="50" r="34" fill={"url(#"+uid+"surface)"} stroke={m.light} strokeOpacity=".65" strokeWidth=".8"/>
  <g clipPath={"url(#"+uid+"clip)"} data-testid="celestial-material-pattern">
   {m.kind==="craters"&&craters.map(([dx,dy,r],i)=><g key={i}><circle cx={50+dx} cy={50+dy} r={r} fill={m.dark} opacity=".24"/><path d={"M"+(50+dx-r)+" "+(50+dy)+" a"+r+" "+r+" 0 0 1 "+(2*r)+" 0"} fill="none" stroke={m.light} strokeWidth="1" opacity=".45"/></g>)}
   {(m.kind==="bands"||m.kind==="clouds"||m.kind==="rings"||m.kind==="ice")&&bandPaths.map((d,i)=><path key={i} d={d} fill="none" stroke={i%2===0?m.light:m.dark} strokeWidth={m.kind==="ice"?2:m.kind==="clouds"?7:5} opacity={m.kind==="ice"?.16:.31}/>)}
   {m.kind==="bands"&&<ellipse cx="66" cy="65" rx="11" ry="5" fill="#a94e43" stroke={m.light} strokeOpacity=".35"/>}
   {m.kind==="terrain"&&<g fill={m.dark} opacity=".37"><path d="M16 36L34 21 49 35 42 50 25 55 12 47Z"/><path d="M60 47L79 35 92 52 72 76 52 69Z"/><path d="M27 69L45 60 50 82 29 89Z"/></g>}
   {body==="pluto"&&<path d="M50 72 Q20 48 34 38 Q44 30 50 43 Q65 28 74 42 Q80 55 50 72Z" fill={m.light} opacity=".42"/>}
   {m.kind==="storm"&&<g fill="none" stroke={m.light} strokeWidth="2.4" opacity=".35"><path d="M15 35 Q45 18 82 36 M13 57 Q43 40 86 55 M23 70 Q54 53 84 68"/><ellipse cx="62" cy="47" rx="12" ry="6" transform="rotate(-12 62 47)"/></g>}
   {m.kind==="corona"&&<g fill="none" stroke={m.light} strokeWidth="2" opacity=".45"><path d="M14 38 Q35 16 56 38 T88 40 M18 60 Q36 38 58 60 T85 60 M26 78 Q48 53 77 76"/></g>}
   <circle cx="50" cy="50" r="34" fill={"url(#"+uid+"shade)"}/>
  </g>
  {m.kind==="rings"&&<path d="M3 50 A47 15 0 0 0 97 50" transform="rotate(-28 50 50)" stroke={m.light} strokeWidth="3" fill="none" opacity=".8"/>}
 </svg>;
});
