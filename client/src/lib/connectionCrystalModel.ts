import type {ChartPlacementMatch} from "./friendChartCompatibility";
import {buildSoulCrystal,type CrystalCategory} from "./soulCrystalGeometry";

export const CONNECTION_CRYSTAL_THEMES=["moon","mercury","venus","jupiter"] as const;
export const CRYSTAL_SIGNS=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"] as const;
export const CRYSTAL_COLORS=["#f3a78c","#a6d6ae","#e3d6a3","#91cde8","#f0c67a","#b7d8b4","#e6b6d3","#bb9be3","#e8ac8a","#bac9dd","#9ddce1","#b5b9f2"] as const;
const index=(value:unknown):CrystalCategory=>{
 const i=CRYSTAL_SIGNS.findIndex(s=>s===value);
 return i<0?null:i;
};
/** Only the already access/consent-admitted comparison rows. No full profile,
 * inferred signs, house overlays, numerical scoring or persistent identifier. */
export function connectionCrystalModel(matches:readonly ChartPlacementMatch[]){
 const slots=CONNECTION_CRYSTAL_THEMES.map(theme=>{
  const rows=matches.filter(m=>m.key===theme);
  const m=rows.length===1?rows[0]:null;
  const yours=m&&m.yours?.key===theme?index(m.yours.sign):null;
  const theirs=m&&m.theirs?.key===theme?index(m.theirs.sign):null;
  return {theme,yours:yours!==null&&theirs!==null?yours:null,theirs:yours!==null&&theirs!==null?theirs:null};
 });
 const sides=(["yours","theirs"] as const).map(side=>{
  const categories=slots.map(s=>s[side]);
  return {side,categories,faces:buildSoulCrystal(categories,side==="yours"?"front":"reverse")};
 });
 return {slots,sides,available:slots.filter(s=>s.yours!==null).length};
}
