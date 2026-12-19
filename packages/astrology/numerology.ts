// Compatibility facade: the governed core owns arithmetic and normalization.
import {calcLifePath,calcBirthday,calcPersonalYear,calcAvailableNameNumerology} from "@soulcodex/core";

function available(input:string|undefined,calculate:(value:string)=>number):number|null {
  if(!input)return null;
  try { return calculate(input); } catch { return null; }
}
export const lifePath=(isoDOB?:string)=>available(isoDOB,calcLifePath);
export const birthDay=(isoDOB?:string)=>available(isoDOB,calcBirthday);
export const personalYear=(isoDOB?:string,today=new Date())=>available(isoDOB,value=>calcPersonalYear(value,today.getFullYear()));
/** Legacy arithmetic predicate, not a compatibility probability. */
export const hasNineHarmony=(lp1:number|null,bd2:number|null):boolean=>lp1!==null&&bd2!==null&&lp1+bd2===9;
export const expressionNumber=(fullName?:string)=>calcAvailableNameNumerology(fullName).expression;
export const soulUrge=(fullName?:string)=>calcAvailableNameNumerology(fullName).soulUrge;
export const personalityNumber=(fullName?:string)=>calcAvailableNameNumerology(fullName).personality;
export const calculateNumerology=(name?:string,birthDate?:string)=>({
  lifePath:lifePath(birthDate),birthDay:birthDay(birthDate),
  expressionNumber:expressionNumber(name),soulUrge:soulUrge(name),
  personalityNumber:personalityNumber(name),personalYear:personalYear(birthDate),
});
