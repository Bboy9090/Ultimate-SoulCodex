import {getSynthesisPlacement,reconciledPlacementRecord} from "./placementVerification";
import {reconciledEqualHouseCusps,reconciledPlanetHouse,EQUAL_HOUSE_TOLERANCE,type EqualHouseCusp} from "./equalHouseEvidence";

const SIGNS=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
type Chart=Record<string,any>;
/** Reuse the existing verification boundary, never infer a longitude from a sign. */
export function admittedChartLongitude(chart:Chart,key:string):number|null{
 const record=reconciledPlacementRecord(chart,key) as Chart|null;
 const placement=getSynthesisPlacement(record);
 if(placement?.evidenceState!=="verified")return null;
 const value=record?.longitude??record?.internalCandidate?.longitude??record?.evidence?.longitude;
 if(typeof value!=="number"&&(typeof value!=="string"||!/^\s*[+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\s*$/.test(value)))return null;
 const n=Number(value);
 return Number.isFinite(n)&&n>=0&&n<360&&SIGNS[Math.floor(n/30)]===placement.sign?n:null;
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
