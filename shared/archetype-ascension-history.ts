import { VERSION, WINDOW_DAYS, contexts, stages, signs, type Result, type Stage, type Sign } from "./archetype-ascension.ts";

export const HISTORY_FORMAT = "SOUL-ASCENSION-HISTORY-v1";
export const MAX_HISTORY = 120;
export const MAX_HISTORY_BYTES = 96_000;
type ContextRecord = { label: string; stage: Stage | null };
export type CheckIn = {
  assessedAt: string;
  version: typeof VERSION;
  sign: Sign | null;
  status: "stage" | "mixed" | "insufficient";
  stage: Stage | null;
  contexts: ContextRecord[];
};
const isStage = (value: unknown): value is Stage => stages.some(s=>s===value);
const isSign = (value: unknown): value is Sign => signs.some(s=>s===value);
function exactKeys(value: unknown, keys: string[]): value is Record<string,unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length===keys.length && keys.every(k=>Object.hasOwn(value,k));
}
export function snapshot(result: Result, sign: unknown, now: Date): CheckIn {
  if (result.status === "incomplete") throw Error("Complete or skip every item before saving.");
  const entry = {assessedAt:now.toISOString(),version:VERSION,sign:isSign(sign)?sign:null,status:result.status,stage:result.stage,contexts:result.contexts.map(c=>({label:c.label,stage:c.stage}))};
  return parseEntry(entry,now);
}
function parseEntry(value: unknown, now: Date): CheckIn {
  if(!exactKeys(value,["assessedAt","version","sign","status","stage","contexts"])) throw Error("Invalid check-in fields.");
  const {assessedAt,version,sign,status,stage,contexts:rows}=value;
  if(typeof assessedAt!=="string" || !Number.isFinite(Date.parse(assessedAt)) || new Date(assessedAt).toISOString()!==assessedAt || Date.parse(assessedAt)>now.getTime()) throw Error("Invalid check-in timestamp.");
  if(version!==VERSION || (sign!==null&&!isSign(sign)) || (status!=="stage"&&status!=="mixed"&&status!=="insufficient") || (status==="stage"?!isStage(stage):stage!==null)) throw Error("Unsupported or inconsistent assessment result.");
  if(!Array.isArray(rows)||rows.length!==contexts.length) throw Error("Invalid context coverage.");
  const parsed=rows.map((row,index)=>{
    if(!exactKeys(row,["label","stage"]) || row.label!==contexts[index] || (row.stage!==null&&!isStage(row.stage))) throw Error("Invalid context.");
    return {label:contexts[index],stage:row.stage as Stage|null};
  });
  if(status==="stage"&&parsed.some(r=>r.stage===null)) throw Error("Incomplete context evidence for a global stage.");
  return {assessedAt,version:VERSION,sign:sign as Sign|null,status,stage:stage as Stage|null,contexts:parsed};
}
export function parseHistory(text: string, now: Date): CheckIn[] {
  if(new TextEncoder().encode(text).length>MAX_HISTORY_BYTES) throw Error("History file too large.");
  const value:unknown=JSON.parse(text);
  if(!exactKeys(value,["format","entries"])||value.format!==HISTORY_FORMAT||!Array.isArray(value.entries)||value.entries.length>MAX_HISTORY) throw Error("Unsupported history file.");
  const rows=value.entries.map(entry=>parseEntry(entry,now)).sort((a,b)=>a.assessedAt.localeCompare(b.assessedAt));
  if(new Set(rows.map(r=>r.assessedAt)).size!==rows.length) throw Error("Duplicate check-in timestamps.");
  return rows;
}
export function serializeHistory(entries: CheckIn[],now:Date): string {
  const encoded=JSON.stringify({format:HISTORY_FORMAT,entries},null,2);
  parseHistory(encoded,now);
  return encoded;
}
export function nextCheckIn(entry: CheckIn): string {
  return new Date(Date.parse(entry.assessedAt)+WINDOW_DAYS*86400000).toISOString();
}
