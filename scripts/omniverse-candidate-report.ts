// Developer-only numerical report. No HTTP route, storage or telemetry.
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {calculateVedicCandidate} from "../server/services/vedic-sidereal-candidate";
import {calculateBaziCandidate,calculateBaziSolarClockCandidate} from "../packages/astrology/bazi-calendar-candidate";

type Input={birthInstantUtc:string;timezone:string;latitude:number;longitude:number;dashaYearDays:360|365.25;dayBoundary:"midnight"|"zi-hour";clock:"civil"|"apparent-solar"};
const KEYS=["birthInstantUtc","timezone","latitude","longitude","dashaYearDays","dayBoundary","clock"] as const;
export function parseCandidateReportInput(raw:unknown):Input{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw new RangeError("Expected explicit report input object");
 const o=raw as Record<string,unknown>;
 if(Object.keys(o).some(k=>!KEYS.includes(k as typeof KEYS[number]))||KEYS.some(k=>!Object.hasOwn(o,k)))throw new RangeError("Required exact seven input fields; no names or unrelated personal data");
 if(typeof o.birthInstantUtc!=="string"||typeof o.timezone!=="string"||!o.timezone.trim())throw new RangeError("Explicit UTC instant and IANA timezone required");
 if(typeof o.latitude!=="number"||!Number.isFinite(o.latitude)||Math.abs(o.latitude)>60||typeof o.longitude!=="number"||!Number.isFinite(o.longitude)||o.longitude< -180||o.longitude>=180)throw new RangeError("Explicit valid coordinates required");
 if(o.dashaYearDays!==360&&o.dashaYearDays!==365.25)throw new RangeError("Select a Dasha year convention");
 if(o.dayBoundary!=="midnight"&&o.dayBoundary!=="zi-hour")throw new RangeError("Select a day rollover convention");
 if(o.clock!=="civil"&&o.clock!=="apparent-solar")throw new RangeError("Select a clock convention");
 // Validate the timezone even when the Vedic engine does not consume it.
 new Intl.DateTimeFormat("en",{timeZone:o.timezone});
 return {birthInstantUtc:o.birthInstantUtc,timezone:o.timezone,latitude:o.latitude,longitude:o.longitude,dashaYearDays:o.dashaYearDays,dayBoundary:o.dayBoundary,clock:o.clock};
}
export function runCandidateReport(raw:unknown){
 const input=parseCandidateReportInput(raw);
 const vedic=calculateVedicCandidate({birthInstantUtc:input.birthInstantUtc,latitude:input.latitude,longitude:input.longitude,dashaYearDays:input.dashaYearDays});
 const base={birthInstantUtc:input.birthInstantUtc,timezone:input.timezone,dayBoundary:input.dayBoundary};
 const bazi=input.clock==="civil"?calculateBaziCandidate(base):calculateBaziSolarClockCandidate({...base,latitude:input.latitude,longitude:input.longitude});
 return {reportPolicy:"OMNIVERSE-DEVELOPER-CANDIDATE-v1",qualified:false as const,productionAdmission:false as const,
  disclaimer:"Unqualified numerical candidates only. Not an authoritative reading or forecast.",vedic,bazi};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const raw=JSON.parse(readFileSync(0,"utf8"));
  process.stdout.write(JSON.stringify(runCandidateReport(raw),null,2)+"\n");
 }catch(error){
  // Do not echo raw inputs or stack traces.
  process.stderr.write("Candidate report rejected: "+(error instanceof RangeError?error.message:"invalid input or calculation failure")+"\n");
  process.exitCode=1;
 }
}
