import {getSynthesisPlacement,reconciledPlacementRecord} from "./placementVerification";
import {reconciledEqualHouseCusps,reconciledPlanetHouse,EQUAL_HOUSE_TOLERANCE,type EqualHouseCusp} from "./equalHouseEvidence";

const SIGNS=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
type Chart=Record<string,any>;
function signConsistentLongitude(record:Chart):number|null{
 const value=record?.longitude??record?.internalCandidate?.longitude??record?.evidence?.longitude;
 if(typeof value!=="number"&&(typeof value!=="string"||!/^\s*[+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\s*$/.test(value)))return null;
 const n=Number(value);
 return Number.isFinite(n)&&n>=0&&n<360&&SIGNS[Math.floor(n/30)]===record.sign?n:null;
}
/** Reuse the existing verification boundary, never infer a longitude from a sign. */
export function admittedChartLongitude(chart:Chart,key:string):number|null{
 const record=reconciledPlacementRecord(chart,key) as Chart|null;
 const placement=getSynthesisPlacement(record);
 if(placement?.evidenceState!=="verified")return null;
 return record?signConsistentLongitude({...record,sign:placement.sign}):null;
}
export function personalChartCusps(chart:Chart):EqualHouseCusp[]{
 const rows=reconciledEqualHouseCusps(chart);
 const rising=admittedChartLongitude(chart,"rising");
 if(rows.length!==12||rising===null||SIGNS[Math.floor(rising/30)]!==rows[0].sign)return [];
 const difference=Math.abs(rising-rows[0].longitude);
 return Math.min(difference,360-difference)<=EQUAL_HOUSE_TOLERANCE?rows:[];
}
export function personalPlanetHouse(chart:Chart,key:string,cusps=personalChartCusps(chart)):number|null{
 return reconciledPlanetHouse(cusps,admittedChartLongitude(chart,key),chart?.planetaryHouses?.[key]);
}

export type GovernedSupportingKey="midheaven"|"northNode"|"southNode"|"chiron";
/** Reconcile the recorded policy and geometry without inventing precision.
 * A supported sign can survive a missing longitude/house in the private
 * technical report. Only geometrically corroborated assignments may be shown
 * as exact houses or used by strict atlas and comparison projections. */
export function governedSupportingPointGeometry(chart:Chart,key:GovernedSupportingKey,cusps=personalChartCusps(chart)):{sign:string;longitude:number|null;house:number|null}|null{
 const point=chart?.[key] as Chart|undefined;
 const policy=key==="midheaven"?"ASTRO-EQUAL-HOUSE-v1":key==="chiron"?"ASTRO-CHIRON-v1":"ASTRO-MEAN-NODE-v1";
 if(!point||point.verificationStatus!=="verified"||point.policyId!==policy||typeof point.evidenceArtifactId!=="string"||!point.evidenceArtifactId.trim()||!SIGNS.includes(point.sign))return null;
 if(key==="chiron"&&point.qualificationMethod!=="live-jpl-qualified-against-swiss")return null;
 if((key==="northNode"||key==="southNode")&&point.mode!=="mean")return null;
 let longitude=signConsistentLongitude(point);
 if(key==="midheaven"){
  // The Midheaven is a separate angle, not necessarily the tenth cusp.
  const sameGeometry=cusps.length===12&&chart.houses?.[0]?.evidenceArtifactId===point.evidenceArtifactId;
  return {sign:point.sign,longitude:sameGeometry?longitude:null,house:null};
 }
 if(key==="northNode"||key==="southNode"){
  // A mean-node pair must share its receipt and be opposite. A contradictory
  // pair can retain its sign labels in the technical report, not exact angles.
  const other=chart?.[key==="northNode"?"southNode":"northNode"] as Chart|undefined;
  const opposite=other&&other.verificationStatus==="verified"&&other.policyId===policy&&other.mode==="mean"&&other.evidenceArtifactId===point.evidenceArtifactId?signConsistentLongitude(other):null;
  if(longitude===null||opposite===null||Math.abs(Math.abs(longitude-opposite)-180)>EQUAL_HOUSE_TOLERANCE)longitude=null;
 }
 if(typeof point.house!=="number"||!Number.isInteger(point.house)||point.house<1||point.house>12)return null;
 return {sign:point.sign,longitude,house:reconciledPlanetHouse(cusps,longitude,point.house)};
}
