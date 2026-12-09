/** Structural reconciliation of the already governed Equal House payload.
 * This is not independent astronomical verification. The existing policy's
 * 0.01 degree cusp tolerance is retained; no other house system is inferred. */
export const EQUAL_HOUSE_POLICY="ASTRO-EQUAL-HOUSE-v1";
export const EQUAL_HOUSE_TOLERANCE=.01;
const SIGNS=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
export type EqualHouseCusp={house:number;sign:string;degree:number;longitude:number};
const isAngle=(v:unknown,max:number):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<max;
const wrap=(v:number)=>((v%360)+360)%360;
const distance=(a:number,b:number)=>Math.min(wrap(a-b),wrap(b-a));
export function reconciledEqualHouseCusps(chart:unknown):EqualHouseCusp[]{
 if(!chart||typeof chart!=="object")return [];
 const c=chart as Record<string,any>;
 if(c.houseSystem!=="equal"||!Array.isArray(c.houses)||c.houses.length!==12)return [];
 const rows=Array.from(c.houses);
 const first=rows[0];
 if(!first||!isAngle(first.longitude,360))return [];
 if(!rows.every((row,i)=>row&&row.house===i+1&&row.verificationStatus==="verified"&&row.policyId===EQUAL_HOUSE_POLICY&&typeof row.evidenceArtifactId==="string"&&row.evidenceArtifactId.trim()&&row.evidenceArtifactId===first.evidenceArtifactId&&isAngle(row.longitude,360)&&isAngle(row.degree,30)&&row.sign===SIGNS[Math.floor(row.longitude/30)]&&Math.abs(row.degree-row.longitude%30)<=EQUAL_HOUSE_TOLERANCE&&distance(row.longitude,first.longitude+i*30)<=EQUAL_HOUSE_TOLERANCE))return [];
 return rows.map(row=>({house:row.house,sign:row.sign,degree:row.degree,longitude:row.longitude}));
}
/** A recorded house can be displayed as exact only if the complete chart
 * and the admitted longitude independently support the same sector.
 * Avoid classifying a placement within cusp tolerance of a boundary. */
export function reconciledPlanetHouse(cusps:readonly EqualHouseCusp[],longitude:unknown,recorded:unknown):number|null{
 if(cusps.length!==12||!isAngle(longitude,360)||typeof recorded!=="number"||!Number.isInteger(recorded)||recorded<1||recorded>12)return null;
 const offset=wrap(longitude-cusps[0].longitude);
 const remainder=offset%30;
 if(Math.min(remainder,30-remainder)<=EQUAL_HOUSE_TOLERANCE)return null;
 return Math.floor(offset/30)+1===recorded?recorded:null;
}
