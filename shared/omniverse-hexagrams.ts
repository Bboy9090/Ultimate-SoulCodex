import { TRIGRAMS } from "./omniverse-system-candidates";

export type YinYang = 0 | 1;
export type TrigramId = typeof TRIGRAMS[number]["id"];
// Received King Wen composition: lower trigram first, upper second.
// Cross-check: https://iching.sourceforge.net/Documentation/design/design-one/index.html
// and https://yiatlas.com/en/hexagrams (structural facts only, no translations).
const order = ["qian","kun","zhen","xun","li","kan","dui","gen"] as const;
const pairs = [
 [1,1],[2,2],[3,6],[6,8],[1,6],[6,1],[6,2],[2,6],
 [1,4],[7,1],[1,2],[2,1],[5,1],[1,5],[8,2],[2,3],
 [3,7],[4,8],[7,2],[2,4],[3,5],[5,8],[2,8],[3,2],
 [3,1],[1,8],[3,8],[4,7],[6,6],[5,5],[8,7],[4,3],
 [8,1],[1,3],[2,5],[5,2],[5,4],[7,5],[8,6],[6,3],
 [7,8],[3,4],[1,7],[4,1],[2,7],[4,2],[6,7],[4,6],
 [5,7],[4,5],[3,3],[8,8],[8,4],[7,3],[5,3],[8,5],
 [4,4],[7,7],[6,4],[7,6],[7,4],[8,3],[5,6],[6,5],
] as const;
const titles = "乾 坤 屯 蒙 需 訟 師 比 小畜 履 泰 否 同人 大有 謙 豫 隨 蠱 臨 觀 噬嗑 賁 剝 復 無妄 大畜 頤 大過 坎 離 咸 恆 遯 大壯 晉 明夷 家人 睽 蹇 解 損 益 夬 姤 萃 升 困 井 革 鼎 震 艮 漸 歸妹 豐 旅 巽 兌 渙 節 中孚 小過 既濟 未濟".split(" ");
export interface HexagramReference {
 number:number;
 title:string;
 glyph:string;
 lower:TrigramId;
 upper:TrigramId;
 lines:readonly YinYang[];
}
export const KING_WEN:readonly HexagramReference[]=Object.freeze(pairs.map(([lo,up],i)=>{
 const lower=TRIGRAMS.find(t=>t.id===order[lo-1])!;
 const upper=TRIGRAMS.find(t=>t.id===order[up-1])!;
 return Object.freeze({number:i+1,title:titles[i],glyph:String.fromCodePoint(0x4dc0+i),lower:lower.id,upper:upper.id,lines:Object.freeze([...lower.lines,...upper.lines])});
}));
export function lookupHexagram(lines:unknown):HexagramReference|null{
 if(!Array.isArray(lines)||lines.length!==6||Array.from(lines).some(v=>v!==0&&v!==1))return null;
 return KING_WEN.find(h=>h.lines.every((v,i)=>v===lines[i]))??null;
}
export function hexagramFromTrigrams(lower:TrigramId,upper:TrigramId):HexagramReference|null{
 return KING_WEN.find(h=>h.lower===lower&&h.upper===upper)??null;
}
/** Explicitly selected lines only; transformation is geometry, not a forecast. */
export function transformHexagram(number:number,changingLines:readonly number[]):HexagramReference|null{
 const base=KING_WEN.find(h=>h.number===number);
 if(!base||!Array.isArray(changingLines)||Array.from(changingLines).some(n=>!Number.isInteger(n)||n<1||n>6)||new Set(changingLines).size!==changingLines.length)return null;
 return lookupHexagram(base.lines.map((line,i)=>changingLines.includes(i+1)?1-line:line));
}
