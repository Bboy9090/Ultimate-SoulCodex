import React,{useEffect,useId,useRef,useState,type ReactNode} from "react";
import {ArrowLeft,ArrowRight,BookOpen,Compass,Eye,ShieldCheck,Gift,Target,HeartHandshake} from "lucide-react";

type Chapter={id:string;title:string;eyebrow:string};
const icons={ "visible-pattern":Eye,"protective-function":ShieldCheck,gift:Gift,cost:Target,relationships:HeartHandshake } as const;
const roman=["I","II","III","IV","V","VI","VII","VIII","IX","X"];
/** Navigation over real admitted chapters; no inference, scoring or access mutation. */
export function SoulJourneyNavigator({chapters,renderChapter,initiallyGuided=false}:{chapters:readonly Chapter[];renderChapter:(id:string)=>ReactNode;initiallyGuided?:boolean}){
 const [guided,setGuided]=useState(initiallyGuided),[chosen,setChosen]=useState<string|null>(null);
 const uid=useId();
 const sceneRef=useRef<HTMLDivElement>(null),shouldFocus=useRef(false);
 const index=Math.max(0,chapters.findIndex(c=>c.id===chosen)),active=chapters[index];
 useEffect(()=>{
   if(!shouldFocus.current||!guided)return;
   shouldFocus.current=false;
   sceneRef.current?.focus({preventScroll:true});
   sceneRef.current?.scrollIntoView({block:"start",behavior:"instant"});
 },[chosen,guided]);
 if(!active)return null;
 const choose=(i:number)=>{if(i>=0&&i<chapters.length&&chapters[i].id!==active.id){shouldFocus.current=true;setChosen(chapters[i].id);}};
 return <section className="scj-journey" aria-label="Diamond Way chapter navigation">
   <header className="scj-header scd-editorial-heading" data-testid="diamond-editorial-heading"><div><p className="sca-eyebrow"><Compass size={16} aria-hidden="true"/> The inner mirror</p><h2>Explore your story</h2><p>Move through the available chapters at your own pace, or read them together.</p></div><div className="scj-mode" role="group" aria-label="Reading presentation"><button type="button" aria-pressed={!guided} onClick={()=>setGuided(false)}><BookOpen size={16} aria-hidden="true"/> Full reading</button><button type="button" aria-pressed={guided} onClick={()=>setGuided(true)}><Compass size={16} aria-hidden="true"/> Guided journey</button></div></header>
   {guided&&<><nav className="scj-rail" aria-label="Choose reading chapter">{chapters.map((c,i)=>{const Icon=icons[c.id as keyof typeof icons]??BookOpen;return <button type="button" key={c.id} aria-current={active.id===c.id?"step":undefined} onClick={()=>choose(i)} aria-controls={uid}><span className="scj-rail-icon"><Icon size={19} aria-hidden="true"/></span><span><small>Chapter {roman[i]??i+1}</small>{c.title}</span></button>})}</nav>
   <div className="scj-position-panel">
    <div className="scj-journey-position" role="status">Chapter {index+1} of {chapters.length} · {active.title}</div>
    <div className="scj-position-track" role="progressbar" aria-label="Chapter position" aria-valuemin={1} aria-valuemax={chapters.length} aria-valuenow={index+1}>
      <span style={{width: ((index+1)/chapters.length*100)+"%"}}/>
    </div>
   </div>
   <div ref={sceneRef} id={uid} className="scj-scene" key={active.id} tabIndex={-1} role="region" aria-label={active.title}>{renderChapter(active.id)}</div>
   <div className="scj-step-controls"><button type="button" disabled={index===0} onClick={()=>choose(index-1)}><ArrowLeft size={18} aria-hidden="true"/> Previous chapter</button><button type="button" disabled={index===chapters.length-1} onClick={()=>choose(index+1)}>Next chapter <ArrowRight size={18} aria-hidden="true"/></button></div></>}
   {!guided&&<div className="scj-full">{chapters.map(c=><React.Fragment key={c.id}>{renderChapter(c.id)}</React.Fragment>)}</div>}
 </section>;
}
/** Equal-length spokes encode membership only, never relationship strength. */
export function CircleConstellationMap({members,selected,onSelect}:{members:readonly {memberRef:string;label:string}[];selected:string|null;onSelect:(memberRef:string|null)=>void}){
 const positions=members.map((_,i)=>{const angle=(i/Math.max(members.length,1))*Math.PI*2-Math.PI/2;return {x:50+38*Math.cos(angle),y:50+38*Math.sin(angle)};});
 return <section className="scj-map-panel" aria-label="Circle constellation map">
   <p className="sca-eyebrow">Private constellation</p><div className="scj-map">
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle cx="50" cy="50" r="42" fill="none" stroke="#d9b66f" strokeWidth=".2"/><circle cx="50" cy="50" r="30" fill="none" stroke="#a18ac8" strokeWidth=".2" strokeDasharray="1 2"/>{positions.map((p,i)=><line key={i} x1="50" y1="50" x2={p.x} y2={p.y} stroke={selected===members[i].memberRef?"#efd08d":"#8168a3"} strokeWidth={selected===members[i].memberRef?".7":".3"}/>)}</svg>
    <button type="button" className="scj-node scj-center" aria-label="Select circle overview on map" aria-pressed={selected===null} onClick={()=>onSelect(null)}><Compass size={23} aria-hidden="true"/></button>
    {members.map((m,i)=><button type="button" key={m.memberRef} style={{left:positions[i].x+"%",top:positions[i].y+"%"}} className="scj-node" aria-label={"Select connection "+(i+1)+" on map"} aria-pressed={selected===m.memberRef} onClick={()=>onSelect(m.memberRef)}>{String(i+1).padStart(2,"0")}</button>)}
   </div>
   <p className="sca-footnote">Numbered nodes match the member list. Positions are navigation only, not compatibility or astronomical measurements.</p>
 </section>;
}
