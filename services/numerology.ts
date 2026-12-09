// Legacy import path; arithmetic is owned by the canonical core adapter.
export {lifePath,birthDay,personalYear,hasNineHarmony,expressionNumber} from "../packages/astrology/numerology";
import {calculateNumerology as coreAdapter} from "../packages/astrology/numerology";
export const calculateNumerology=(name?:string,birthDate?:string)=>{
 const {lifePath,birthDay,expressionNumber,personalYear}=coreAdapter(name,birthDate);
 return {lifePath,birthDay,expressionNumber,personalYear};
};
