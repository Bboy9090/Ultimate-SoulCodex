import {Link} from "wouter";
import {REALMS,realmDestinations} from "../lib/omniverseRealms";

function Portal({realm}:{realm:keyof typeof REALMS}){
 const p=REALMS[realm];
 return <svg viewBox="0 0 120 100" aria-hidden="true" focusable="false">
  <circle cx="60" cy="50" r="43" stroke={p.accent} strokeOpacity=".45" fill="none" strokeDasharray="1 4"/>
  <ellipse cx="60" cy="50" rx="48" ry="22" transform="rotate(-28 60 50)" fill="none" stroke={p.accent} strokeOpacity=".5"/>
  <circle cx="60" cy="50" r="32" fill="#162337" stroke={p.accent} strokeWidth="1.2"/>
  <path d="M60 15 L87 33 L87 67 L60 85 L33 67 L33 33Z M33 33L87 67 M87 33L33 67 M60 15V85" fill="none" stroke={p.accent} strokeOpacity=".35"/>
  <circle cx="60" cy="50" r="22" fill="#202d43" stroke={p.accent} strokeOpacity=".7"/>
  <text x="60" y="59" textAnchor="middle" fill={p.accent} fontSize="28">{p.glyph}</text>
 </svg>;
}
export default function RealmGateway({profileId}:{profileId?:string|null}){
 return <section className="sco-realm-gateway" aria-label="Omniverse destinations" data-testid="omniverse-gateway">
  <header><p className="sca-eyebrow">Omniverse navigation</p><h2>Choose your dimension</h2><p>Open a real Soul Codex section. These environments are navigation, not additional personality systems.</p></header>
  <nav className="sco-realm-grid" aria-label="Explore dimensions">
   {realmDestinations(profileId).map(d=><Link key={d.realm} href={d.href} className={"sco-realm-portal sco-realm-"+d.realm} data-testid={"realm-link-"+d.realm}>
    <Portal realm={d.realm}/><span className="sco-realm-title">{REALMS[d.realm].title}</span><strong>{d.label}</strong><small>{REALMS[d.realm].subtitle}</small>
   </Link>)}
  </nav>
 </section>;
}
