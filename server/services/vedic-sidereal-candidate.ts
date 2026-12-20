import { Body, Ecliptic, GeoVector } from "./astronomy-engine-compat";
import { calculateAscendantCandidate } from "./ascendant-verification";

/** Isolated candidate: no production route, no authority to promote evidence. */
export const VEDIC_CANDIDATE_POLICY = "VEDIC-LAHIRI-CANDIDATE-v1";
const DAY_MS=86400000;
const normalize=(n:number)=>((n%360)+360)%360;
const radians=(n:number)=>n*Math.PI/180;
const SIGNS=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"] as const;
const NAKSHATRAS=["Ashwini","Bharani","Krittika","Rohini","Mrigashira","Ardra","Punarvasu","Pushya","Ashlesha","Magha","Purva Phalguni","Uttara Phalguni","Hasta","Chitra","Swati","Vishakha","Anuradha","Jyeshtha","Mula","Purva Ashadha","Uttara Ashadha","Shravana","Dhanishta","Shatabhisha","Purva Bhadrapada","Uttara Bhadrapada","Revati"] as const;
const LORDS=["Ketu","Venus","Sun","Moon","Mars","Rahu","Jupiter","Saturn","Mercury"] as const;
const LORD_YEARS=[7,20,6,10,7,18,16,19,17] as const;
const NAK_WIDTH=360/27;
const PADA_WIDTH=360/108;
export const SIDEREAL_BOUNDARY_GUARD=0.05;
// Independently fitted to numerical mean-Lahiri samples; not Swiss source code.
// See docs/ VEDIC_SIDEREAL_CANDIDATE_QUALIFICATION.md for training and held-out corpus.
const MEAN_LAHIRI_COEFFICIENTS=[23.8570923518279,1.3968879573545194,0.0003070900375633612,3.1489419419277933e-9,1.1776835815638276e-9] as const;

function parseUtc(value:string):Date{
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value))throw new RangeError("Explicit UTC instant required");
  const date=new Date(value);
  if(!Number.isFinite(date.getTime())||date.toISOString()!==(value.includes(".")?value:value.replace(/Z$/,".000Z")))throw new RangeError("Invalid UTC instant");
  if(date.getUTCFullYear()<1901||date.getUTCFullYear()>2099)throw new RangeError("Candidate range 1901–2099");
  return date;
}
function centuries(date:Date){return (date.getTime()/DAY_MS+2440587.5-2451545)/36525;}
export function meanLahiriCandidate(utc:string){
  const t=centuries(parseUtc(utc));
  return MEAN_LAHIRI_COEFFICIENTS.reduce((sum,c,i)=>sum+c*t**i,0);
}
function nutationLongitudeCandidate(date:Date){
  const t=centuries(date);
  const omega=radians(normalize(125.04452-1934.136261*t+0.0020708*t*t+t**3/450000));
  const sun=radians(normalize(280.4665+36000.7698*t));
  const moon=radians(normalize(218.3165+481267.8813*t));
  return (-17.2*Math.sin(omega)-1.32*Math.sin(2*sun)-0.23*Math.sin(2*moon)+0.21*Math.sin(2*omega))/3600;
}
function nearBoundary(value:number,width:number){
  const position=value%width;
  return Math.min(position,width-position)<=SIDEREAL_BOUNDARY_GUARD;
}
export function classifySiderealCandidate(longitude:number){
  if(!Number.isFinite(longitude)||longitude<0||longitude>=360)throw new RangeError("Expected normalized sidereal longitude");
  const nakIndex=Math.floor(longitude/NAK_WIDTH);
  const signIndex=Math.floor(longitude/30);
  const nakStable=!nearBoundary(longitude,NAK_WIDTH);
  return {longitude,sign:nearBoundary(longitude,30)?null:SIGNS[signIndex],
    nakshatra:nakStable?NAKSHATRAS[nakIndex]:null,
    nakshatraIndex:nakStable?nakIndex:null,
    pada:nakStable&&!nearBoundary(longitude,PADA_WIDTH)?Math.floor((longitude-nakIndex*NAK_WIDTH)/PADA_WIDTH)+1:null};
}
export function vimshottariCandidate(utc:string,moonLongitude:number,yearDays:360|365.25){
  const birth=parseUtc(utc);
  if(yearDays!==360&&yearDays!==365.25)throw new RangeError("Explicit dasha-year convention required");
  const moon=classifySiderealCandidate(moonLongitude);
  if(moon.nakshatraIndex===null)return null;
  const first=moon.nakshatraIndex%9;
  const elapsedFraction=(moonLongitude-moon.nakshatraIndex*NAK_WIDTH)/NAK_WIDTH;
  let age=-elapsedFraction*LORD_YEARS[first];
  return {yearDays,periods:Array.from({length:9},(_,i)=>{
    const index=(first+i)%9;
    const start=age;age+=LORD_YEARS[index];
    return {lord:LORDS[index],nominalYears:LORD_YEARS[index],startAgeYears:start,endAgeYears:age,
      startsAtUtc:new Date(birth.getTime()+start*yearDays*DAY_MS).toISOString(),
      endsAtUtc:new Date(birth.getTime()+age*yearDays*DAY_MS).toISOString()};
  })};
}
export function calculateVedicCandidate(input:{birthInstantUtc:string;latitude:number;longitude:number;dashaYearDays:360|365.25}){
  const instant=parseUtc(input.birthInstantUtc);
  if(input.dashaYearDays!==360&&input.dashaYearDays!==365.25)throw new RangeError("Explicit dasha-year convention required");
  if(!Number.isFinite(input.latitude)||Math.abs(input.latitude)>60||!Number.isFinite(input.longitude)||Math.abs(input.longitude)>180)throw new RangeError("Candidate coordinates require latitude within ±60° and valid longitude");
  const meanAyanamsa=meanLahiriCandidate(input.birthInstantUtc);
  const apparentAyanamsa=meanAyanamsa+nutationLongitudeCandidate(instant);
  const convert=(tropical:number)=>{
    if(!Number.isFinite(tropical))throw new RangeError("Missing tropical longitude");
    return classifySiderealCandidate(normalize(tropical-apparentAyanamsa));
  };
  const planets=Object.fromEntries(Object.entries({sun:Body.Sun,moon:Body.Moon,mercury:Body.Mercury,venus:Body.Venus,mars:Body.Mars,jupiter:Body.Jupiter,saturn:Body.Saturn}).map(([name,body])=>[name,convert(Ecliptic(GeoVector(body,instant,true)).elon)]));
  const ascendant=convert(calculateAscendantCandidate({inputTimestamp:instant.toISOString(),latitude:input.latitude,longitude:input.longitude}).longitudeDegrees);
  return {policyId:VEDIC_CANDIDATE_POLICY,qualified:false as const,input:{birthInstantUtc:instant.toISOString(),latitude:input.latitude,longitude:input.longitude,dashaYearDays:input.dashaYearDays},meanAyanamsa,apparentAyanamsa,planets,ascendant,
    dashas:vimshottariCandidate(input.birthInstantUtc,planets.moon.longitude,input.dashaYearDays),
    limitations:["Unqualified candidate; no authoritative synthesis.","Approximate nutation and calibrated mean Lahiri offset; boundary classifications withheld.","Nodes, divisional charts, high latitudes and unknown birth times are not qualified. Dasha dates use the selected nominal year convention, not predictions."]};
}
