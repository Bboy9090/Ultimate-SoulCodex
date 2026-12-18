import { SunPosition, Body, HourAngle, Observer } from "astronomy-engine";

/**
 * BAZI-CIVIL-JIE-CANDIDATE-v1. No production caller or registry promotion.
 * Solar year starts at Li Chun (315°); months start at the twelve jie.
 * Civil day/hour are derived from an explicit UTC instant and IANA zone.
 * Zi-hour vs midnight rollover is an explicit caller choice.
 * This is not a Chinese lunisolar date converter or true-solar-time engine.
 */
export const BAZI_CANDIDATE_POLICY = "BAZI-CIVIL-JIE-CANDIDATE-v1";
const STEMS = ["Jia","Yi","Bing","Ding","Wu","Ji","Geng","Xin","Ren","Gui"] as const;
const BRANCHES = ["Zi","Chou","Yin","Mao","Chen","Si","Wu","Wei","Shen","You","Xu","Hai"] as const;
const STEM_CHARS = ["甲","乙","丙","丁","戊","己","庚","辛","壬","癸"];
const BRANCH_CHARS = ["子","丑","寅","卯","辰","巳","午","未","申","酉","戌","亥"];
const ANIMALS = ["Rat","Ox","Tiger","Rabbit","Dragon","Snake","Horse","Goat","Monkey","Rooster","Dog","Pig"];
const ELEMENTS = ["Wood","Fire","Earth","Metal","Water"] as const;
type Element = typeof ELEMENTS[number];
const BRANCH_ELEMENTS: readonly Element[] = ["Water","Earth","Wood","Wood","Earth","Fire","Fire","Earth","Metal","Metal","Earth","Water"];
const DAY_MS = 86400000;
const ANCHOR_DAY = Date.UTC(2000,0,7); // Jia-Zi reference civil day
const mod = (n:number,m:number) => ((n % m) + m) % m;
export const SOLAR_TERM_GUARD_DEGREES = 0.05;

function pillar(stemIndex:number,branchIndex:number) {
  if (stemIndex % 2 !== branchIndex % 2) throw new Error("Invalid stem/branch parity");
  const polarity = stemIndex % 2 === 0 ? "Yang" : "Yin";
  return { stemIndex, branchIndex, stem: STEMS[stemIndex], branch: BRANCHES[branchIndex],
    characters: STEM_CHARS[stemIndex] + BRANCH_CHARS[branchIndex],
    stemElement: ELEMENTS[Math.floor(stemIndex/2)], branchElement: BRANCH_ELEMENTS[branchIndex],
    polarity, animal: ANIMALS[branchIndex] };
}
export function sexagenaryPillar(index:number) {
  if (!Number.isSafeInteger(index)) throw new RangeError("Sexagenary index must be an integer");
  const n = mod(index,60);
  return pillar(n%10,n%12);
}
function civilDateMs(civilDate:string):number {
  if (typeof civilDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(civilDate)) throw new RangeError("Expected YYYY-MM-DD");
  const ms=Date.parse(civilDate+"T00:00:00Z");
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10)!==civilDate) throw new RangeError("Invalid civil date");
  const year=new Date(ms).getUTCFullYear();
  if(year<1901||year>2099) throw new RangeError("Candidate supports Gregorian years 1901–2099");
  return ms;
}
export function sexagenaryCivilDay(civilDate:string) {
  return sexagenaryPillar((civilDateMs(civilDate)-ANCHOR_DAY)/DAY_MS);
}
export type BaziCandidateInput = {
  birthInstantUtc:string;
  timezone:string;
  dayBoundary:"midnight"|"zi-hour";
};
export function calculateBaziCandidate(input:BaziCandidateInput) {
  if (typeof input.birthInstantUtc!=="string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(input.birthInstantUtc))
    throw new RangeError("Explicit UTC birth instant required");
  const instant=new Date(input.birthInstantUtc);
  if(!Number.isFinite(instant.getTime()) || instant.toISOString()!==(input.birthInstantUtc.includes(".") ? input.birthInstantUtc : input.birthInstantUtc.replace(/Z$/,".000Z")))
    throw new RangeError("Invalid UTC birth instant");
  if(instant.getUTCFullYear()<1901||instant.getUTCFullYear()>2099)throw new RangeError("Candidate supports UTC Gregorian years 1901–2099");
  if(input.dayBoundary!=="midnight" && input.dayBoundary!=="zi-hour") throw new RangeError("Select an explicit day boundary");
  if(typeof input.timezone!=="string"||!input.timezone.trim()||/^[+-]/.test(input.timezone)) throw new RangeError("Explicit IANA timezone required");
  const formatter=new Intl.DateTimeFormat("en-GB",{timeZone:input.timezone,calendar:"gregory",numberingSystem:"latn",hourCycle:"h23",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"});
  const parts=Object.fromEntries(formatter.formatToParts(instant).map(p=>[p.type,p.value]));
  const civilDate=parts.year+"-"+parts.month+"-"+parts.day;
  const civilMs=civilDateMs(civilDate);
  const hour=Number(parts.hour);
  if(!Number.isInteger(hour)||hour<0||hour>23) throw new RangeError("Unresolved civil hour");
  const dayDate=input.dayBoundary==="zi-hour"&&hour===23?new Date(civilMs+DAY_MS).toISOString().slice(0,10):civilDate;
  const day=sexagenaryCivilDay(dayDate);
  const hourBranch=Math.floor((hour+1)/2)%12;
  const hourPillar=pillar((day.stemIndex%5*2+hourBranch)%10,hourBranch);
  const longitude=SunPosition(instant).elon;
  if(!Number.isFinite(longitude)||longitude<0||longitude>=360) throw new RangeError("Solar longitude unavailable");
  const solarOffset=mod(longitude-315,360);
  const withinMonth=solarOffset%30;
  // Until separately qualified against precise reference term instants, refuse
  // potentially ambiguous solar year/month assignments near any jie.
  const nearTerm=Math.min(withinMonth,30-withinMonth)<=SOLAR_TERM_GUARD_DEGREES;
  const solarMonth=Math.floor(solarOffset/30);
  const civilYear=Number(parts.year);
  const beforeLiChun=Number(parts.month)<=2&&longitude<315&&longitude>=270;
  const year=nearTerm?null:sexagenaryPillar(civilYear-(beforeLiChun?1:0)-1984);
  const month=year?pillar((year.stemIndex%5*2+2+solarMonth)%10,(2+solarMonth)%12):null;
  const visibleElementCounts=year&&month?Object.fromEntries(ELEMENTS.map(e=>[e,[year,month,day,hourPillar].reduce((sum,p)=>sum+Number(p.stemElement===e)+Number(p.branchElement===e),0)])):null;
  return {policyId:BAZI_CANDIDATE_POLICY,qualified:false as const,status:nearTerm?"solar-boundary-unresolved" as const:"calculated-candidate" as const,
    input:{birthInstantUtc:instant.toISOString(),timezone:formatter.resolvedOptions().timeZone,dayBoundary:input.dayBoundary,clock:"civil" as const},
    civilDate,dayDate,solarLongitude:longitude,year,month,day,hour:hourPillar,
    dayMaster:{stem:day.stem,element:day.stemElement,polarity:day.polarity},visibleElementCounts,
    limitations:["Candidate only; not admitted to authoritative synthesis.","Visible stem/branch element counts are not an elemental strength assessment.","True solar time and lunisolar conversion are not implemented."]};
}

/**
 * Explicit, separate apparent-solar-clock candidate. Longitude is east-positive.
 * The civil instant and IANA zone still resolve the original birth event.
 * We use the observer's apparent solar hour angle; the local mean date selects
 * the nearest apparent date. This is NOT a conversion of lunar calendar dates.
 */
export const BAZI_SOLAR_CLOCK_POLICY = "BAZI-APPARENT-SOLAR-JIE-CANDIDATE-v1";
export const SOLAR_CLOCK_GUARD_SECONDS = 120;
export function calculateBaziSolarClockCandidate(input:BaziCandidateInput & { latitude:number; longitude:number }) {
  if(!Number.isFinite(input.latitude)||Math.abs(input.latitude)>60||!Number.isFinite(input.longitude)||input.longitude< -180||input.longitude>=180)throw new RangeError("Solar clock requires explicit latitude within ±60° and longitude in [-180,180)");
  const base=calculateBaziCandidate(input);
  const instant=new Date(base.input.birthInstantUtc);
  const meanMs=instant.getTime()+input.longitude*240000;
  const meanHours=mod(meanMs,DAY_MS)/3600000;
  const apparentHours=mod(12+HourAngle(Body.Sun,instant,new Observer(input.latitude,input.longitude,0)),24);
  const equationOfTimeSeconds=(mod(apparentHours-meanHours+12,24)-12)*3600;
  if(!Number.isFinite(equationOfTimeSeconds)||Math.abs(equationOfTimeSeconds)>1800)throw new RangeError("Apparent solar clock unresolved");
  const apparentMs=Math.round(meanMs+equationOfTimeSeconds*1000);
  const apparent=new Date(apparentMs);
  const clockDate=apparent.toISOString().slice(0,10);
  const clockDateMs=civilDateMs(clockDate);
  const hours=mod(apparentMs,DAY_MS)/3600000;
  const guard=SOLAR_CLOCK_GUARD_SECONDS/3600;
  const dayPhase=mod(hours-(input.dayBoundary==="zi-hour"?23:0),24);
  const hourPhase=mod(hours+1,2);
  const dayUnresolved=Math.min(dayPhase,24-dayPhase)<=guard;
  const hourUnresolved=Math.min(hourPhase,2-hourPhase)<=guard;
  const dayDate=input.dayBoundary==="zi-hour"&&hours>=23?new Date(clockDateMs+DAY_MS).toISOString().slice(0,10):clockDate;
  const day=dayUnresolved?null:sexagenaryCivilDay(dayDate);
  const hourBranch=Math.floor((hours+1)/2)%12;
  const hour=day&&!hourUnresolved?pillar((day.stemIndex%5*2+hourBranch)%10,hourBranch):null;
  const year=base.year,month=base.month;
  const visibleElementCounts=year&&month&&day&&hour?Object.fromEntries(ELEMENTS.map(e=>[e,[year,month,day,hour].reduce((sum,p)=>sum+Number(p.stemElement===e)+Number(p.branchElement===e),0)])):null;
  return {policyId:BAZI_SOLAR_CLOCK_POLICY,qualified:false as const,
    status:base.status==="solar-boundary-unresolved"||dayUnresolved||hourUnresolved?"boundary-unresolved" as const:"calculated-candidate" as const,
    input:{...base.input,clock:"apparent-solar" as const,latitude:input.latitude,longitude:input.longitude},
    civilDate:base.civilDate,clockDate,dayDate:day?dayDate:null,
    localMeanDateTime:new Date(meanMs).toISOString().slice(0,-1),
    apparentLocalDateTime:apparent.toISOString().slice(0,-1),
    equationOfTimeSeconds,solarLongitude:base.solarLongitude,year,month,day,hour,
    dayMaster:day?{stem:day.stem,element:day.stemElement,polarity:day.polarity}:null,visibleElementCounts,
    limitations:["Candidate only; not admitted to authoritative synthesis.","Apparent clock uses an explicit longitude and sea-level observer; no timezone or longitude guessing.","Within two minutes of an apparent day or hour boundary the corresponding output is withheld; guard not comprehensively qualified.","Lunisolar date conversion is not implemented."]};
}
