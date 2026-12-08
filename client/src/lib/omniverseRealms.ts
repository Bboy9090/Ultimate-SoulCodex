/** Route-only art direction. Never carries birth inputs, profile identifiers,
 * entitlement, relationship scores or token values into decorative state. */
export const REALMS={
 home:{title:"Omniverse",subtitle:"Your starting point",glyph:"✧",accent:"#e5c88f"},
 identity:{title:"Soul Genesis",subtitle:"Personal identity",glyph:"◇",accent:"#edce9b"},
 reading:{title:"Inner Cosmos",subtitle:"Personal reading",glyph:"✦",accent:"#c9a8ec"},
 timeline:{title:"Chronosphere",subtitle:"Symbolic cycles",glyph:"◷",accent:"#83c6ea"},
 connection:{title:"Soul Nexus",subtitle:"People and comparisons",glyph:"∞",accent:"#e3a8cb"},
 systems:{title:"Astral Nexus",subtitle:"Systems and evidence",glyph:"☉",accent:"#91d5ce"},
 tools:{title:"Clarity Forge",subtitle:"Reflection tools",glyph:"✳",accent:"#a8c1e9"},
 neutral:{title:"Soul Codex",subtitle:"Account and support",glyph:"◇",accent:"#c4c5d1"},
} as const;
export type Realm=keyof typeof REALMS;
export function realmForPath(path:string):Realm{
 const segments=path.split(/[?#]/,1)[0].split("/").filter(Boolean);
 if(!segments.length)return "home";
 const [section]=segments;
 switch(section){
 case "create":case "start":case "profile":return "identity";
 case "reading":return "reading";
 case "timeline":return "timeline";
 case "compatibility":case "connections":case "people":case "circle":return "connection";
 case "systems":return "systems";
 case "tools":return "tools";
 default:return "neutral";
 }
}
export function realmDestinations(profileId:string|null|undefined){
 const id=typeof profileId==="string"&&profileId.trim()?encodeURIComponent(profileId):null;
 return [
 {realm:"identity" as const,label:"Identity",href:id?"/profile/"+id:"/create"},
 ...(id?[{realm:"reading" as const,label:"Reading",href:"/reading/"+id}]:[]),
 {realm:"timeline" as const,label:"Timeline",href:"/timeline"},
 {realm:"connection" as const,label:"People",href:"/connections"},
 {realm:"systems" as const,label:"Systems",href:"/systems"},
 {realm:"tools" as const,label:"Tools",href:"/tools"},
 ];
}
