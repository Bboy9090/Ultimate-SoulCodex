import React from "react";
import {Orbit, Sparkles, UsersRound, HeartHandshake, House, ChevronRight, ShieldCheck, Moon, Sun, Compass, MessageCircle, Heart, Flame, Hash} from "lucide-react";
const icons={sun:Sun,moon:Moon,rising:Compass,mercury:MessageCircle,venus:Heart,mars:Flame,lifePath:Hash} as const;
export function CircleGlyph({kind="friends"}:{kind?:"friends"|"partners"|"family"}){
 const Icon=kind==="family"?House:kind==="partners"?HeartHandshake:UsersRound;
 return <span className="scx-glyph" aria-hidden="true"><Icon size={22}/></span>;
}
export function CircleHero({eyebrow,title,description,kind="friends"}:{eyebrow:string;title:string;description:string;kind?:"friends"|"partners"|"family"}){
 return <header className="scx-hero">
   <svg className="scx-orbit" viewBox="0 0 240 240" aria-hidden="true" focusable="false">
    <circle cx="120" cy="120" r="102"/><circle cx="120" cy="120" r="78"/><circle cx="120" cy="120" r="51"/>
    <ellipse cx="120" cy="120" rx="111" ry="36" transform="rotate(-34 120 120)"/>
    <ellipse cx="120" cy="120" rx="111" ry="36" transform="rotate(34 120 120)"/>
    <g className="scx-orbit-stars"><circle cx="120" cy="18" r="4"/><circle cx="198" cy="120" r="3"/><circle cx="120" cy="171" r="3"/><circle cx="42" cy="120" r="4"/></g>
   </svg>
   <div className="scx-hero-copy"><CircleGlyph kind={kind}/><p className="scx-kicker">{eyebrow}</p><h2>{title}</h2><p>{description}</p></div>
 </header>;
}
export function CirclePrivateNote({children}:{children:React.ReactNode}){return <p className="scx-private"><ShieldCheck size={17} aria-hidden="true"/><span>{children}</span></p>;}
export function CircleThemeIcon({dimension}:{dimension:keyof typeof icons}){const Icon=icons[dimension];return <span className="scx-theme-icon" aria-hidden="true"><Icon size={19}/></span>;}
export function CircleArrow(){return <ChevronRight size={18} aria-hidden="true" className="scx-arrow"/>;}
export function CircleLoading({children}:{children:React.ReactNode}){return <div className="scx-loading" role="status"><Orbit className="scx-load-icon" size={26} aria-hidden="true"/><span>{children}</span></div>;}
export function CirclePractice({children}:{children:React.ReactNode}){return <div className="scx-practice"><Sparkles size={18} aria-hidden="true"/><div><strong>Try this</strong><p>{children}</p></div></div>;}
