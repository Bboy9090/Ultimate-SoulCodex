/** Original Soul Codex consultation candidate. No birth-derived assignment. */
export const ICHING_POLICY = "ICHING-KING-WEN-CAST-CANDIDATE-v1";
const TRIGRAMS = [
  {name:"Heaven",mask:7},{name:"Lake",mask:3},{name:"Fire",mask:5},{name:"Thunder",mask:1},
  {name:"Wind",mask:6},{name:"Water",mask:2},{name:"Mountain",mask:4},{name:"Earth",mask:0},
] as const;
// Traditional King Wen index. Rows upper, columns lower. Bit 0 is bottom line.
const KING_WEN = [
  [1,10,13,25,44,6,33,12],
  [43,58,49,17,28,47,31,45],
  [14,38,30,21,50,64,56,35],
  [34,54,55,51,32,40,62,16],
  [9,61,37,42,57,59,53,20],
  [5,60,63,3,48,29,39,8],
  [26,41,22,27,18,4,52,23],
  [11,19,36,24,46,7,15,2],
] as const;
const NAMES=["乾","坤","屯","蒙","需","訟","師","比","小畜","履","泰","否","同人","大有","謙","豫","隨","蠱","臨","觀","噬嗑","賁","剝","復","無妄","大畜","頤","大過","坎","離","咸","恆","遯","大壯","晉","明夷","家人","睽","蹇","解","損","益","夬","姤","萃","升","困","井","革","鼎","震","艮","漸","歸妹","豐","旅","巽","兌","渙","節","中孚","小過","既濟","未濟"] as const;
// Original reflective prompts, not translations of judgments or line texts.
const PROMPTS=[
  "What can you initiate without needing every outcome to be certain?",
  "Where would receiving help serve you better than forcing a result?",
  "Which small beginning is possible even while the larger problem remains?",
  "What would you learn by asking a clearer question?",
  "What preparation is useful while the right conditions develop?",
  "Which disagreement needs clarification rather than another argument?",
  "How can you coordinate responsibilities without treating people as instruments?",
  "What makes a commitment mutual rather than merely convenient?",
  "Which modest improvement can build momentum without demanding a breakthrough?",
  "What would respectful caution look like in a situation with unequal power?",
  "Which exchange is working well enough to protect?",
  "What interaction has stopped being productive, and why?",
  "Where can people cooperate without pretending to agree on everything?",
  "How can you use available resources without making possession the goal?",
  "What could you accomplish without needing to be the center of attention?",
  "Which shared enthusiasm can become a concrete commitment?",
  "What guidance is worth following, and what should you independently check?",
  "Which inherited habit needs repair rather than preservation?",
  "How can you offer support without taking over?",
  "What becomes visible when you observe before reacting?",
  "What specific obstacle must be addressed openly before progress is possible?",
  "Where does presentation help the substance, and where does it hide it?",
  "What is no longer structurally sound enough to keep supporting?",
  "Which useful practice could you return to after a detour?",
  "What would change if you acted without trying to manipulate the outcome?",
  "What capacity should you build before taking on a larger challenge?",
  "Which daily inputs genuinely replenish you?",
  "What load exceeds the structure designed to carry it?",
  "What verified safeguard helps you move through repeated uncertainty?",
  "Which reliable source of clarity deserves your attention?",
  "What kind of influence invites a response instead of demanding it?",
  "Which commitment is still worth sustaining after the excitement fades?",
  "Where would stepping back preserve your ability to act later?",
  "How could you use strength without overwhelming someone else?",
  "What modest progress can you make visible and assess?",
  "What part of your work or identity needs protection in a difficult setting?",
  "Which household or team expectation needs a clearer agreement?",
  "What legitimate difference can coexist without becoming a conflict?",
  "What route would avoid an obstacle instead of repeating the same effort?",
  "Which unnecessary constraint can you release responsibly?",
  "What could you remove to make room for what matters?",
  "Where would additional effort create benefit beyond yourself?",
  "Which decision needs a clear statement and a responsible next step?",
  "What unexpected influence deserves a boundary before it earns trust?",
  "What shared purpose makes bringing people together worthwhile?",
  "Which incremental step makes your longer goal more reachable?",
  "Which limited resource should you conserve while looking for support?",
  "What enduring resource can be maintained for everyone who relies on it?",
  "What evidence shows that a fundamental change is necessary?",
  "How can you combine available ingredients into a useful new practice?",
  "What can you learn from a disruption after checking immediate safety?",
  "What decision becomes clearer when you stop adding activity?",
  "What sequence of small steps would respect the pace of development?",
  "What expectations need negotiation when roles or circumstances are unequal?",
  "What deserves attention while several demands compete for it?",
  "How can you stay adaptable without losing your essential boundaries?",
  "What steady, gentle action could work better than pressure?",
  "Which conversation leaves room for honest enjoyment?",
  "What tension might ease if rigid assumptions are questioned?",
  "What limit protects a commitment from becoming unsustainable?",
  "What would it mean to act consistently with your stated values?",
  "Which small detail matters more than a dramatic gesture right now?",
  "What needs maintenance now that a task appears complete?",
  "What remains unfinished, and what is the next verifiable step?",
] as const;
const byNumber=new Map<number,{number:number;chinese:string;symbol:string;mask:number;lower:string;upper:string;reflection:string}>();
const byMask=new Map<number,number>();
for(let u=0;u<8;u++)for(let l=0;l<8;l++){
  const number=KING_WEN[u][l],mask=TRIGRAMS[l].mask|(TRIGRAMS[u].mask<<3);
  byNumber.set(number,Object.freeze({number,chinese:NAMES[number-1],symbol:String.fromCodePoint(0x4dc0+number-1),mask,lower:TRIGRAMS[l].name,upper:TRIGRAMS[u].name,reflection:PROMPTS[number-1]}));
  byMask.set(mask,number);
}
function validMask(mask:number){
  if(!Number.isInteger(mask)||mask<0||mask>63)throw new RangeError("Expected six-bit mask");
  return mask;
}
export function hexagramByNumber(number:number){
  if(!Number.isInteger(number)||number<1||number>64)throw new RangeError("Expected King Wen number 1–64");
  return byNumber.get(number)!;
}
export function hexagramByMask(mask:number){
  return hexagramByNumber(byMask.get(validMask(mask))!);
}
export function flipHexagramLines(mask:number,changingMask:number){
  return hexagramByMask(validMask(mask)^validMask(changingMask));
}
export function interpretCastCandidate(values:readonly number[]){
  if(!Array.isArray(values)||values.length!==6||Array.from(values).some(x=>![6,7,8,9].includes(x)))throw new RangeError("Enter six line values 6–9, bottom first");
  let base=0,changing=0;
  const changingLines:number[]=[];
  values.forEach((x,i)=>{
    if(x===7||x===9)base|=1<<i;
    if(x===6||x===9){changing|=1<<i;changingLines.push(i+1);}
  });
  return {policyId:ICHING_POLICY,qualified:false as const,method:"explicit-six-line-consultation" as const,values:[...values],base:hexagramByMask(base),changingLines,changingMask:changing,relating:changing?flipHexagramLines(base,changing):null,
    limitations:["Original reflection, not a translation or prediction.","No birth identity or automatic daily hexagram is assigned."]};
}
