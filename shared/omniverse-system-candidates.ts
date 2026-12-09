/** Candidate arithmetic only. Not a production evidence receipt or identity input.
 * Sidereal offsets must be independently supplied for the same epoch and coordinate convention.
 * Chinese calendar candidate: Intl/ICU calendar, entered civil date, no birth-time conversion.
 */
const mod=(x:number,n:number)=>{const value=x%n;return value<0?value+n:value;};
export const NAKSHATRA_NAMES=["Ashwini","Bharani","Krittika","Rohini","Mrigashira","Ardra","Punarvasu","Pushya","Ashlesha","Magha","Purva Phalguni","Uttara Phalguni","Hasta","Chitra","Swati","Vishakha","Anuradha","Jyeshtha","Mula","Purva Ashadha","Uttara Ashadha","Shravana","Dhanishta","Shatabhisha","Purva Bhadrapada","Uttara Bhadrapada","Revati"] as const;
const SIGNS=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"] as const;
export function siderealGeometryCandidate(tropical:number,offset:number){
 if(!Number.isFinite(tropical)||tropical<0||tropical>=360||!Number.isFinite(offset)||offset<0||offset>=360)return null;
 const longitude=mod(tropical-offset,360);
 const quarter=Math.min(107,Math.floor(longitude*108/360));
 return {status:"calculated_unverified" as const,longitude,sign:SIGNS[Math.floor(longitude/30)],degree:longitude%30,nakshatra:NAKSHATRA_NAMES[Math.floor(quarter/4)],pada:quarter%4+1};
}
const STEMS=["Jia","Yi","Bing","Ding","Wu","Ji","Geng","Xin","Ren","Gui"] as const;
const BRANCHES=["Zi","Chou","Yin","Mao","Chen","Si","Wu","Wei","Shen","You","Xu","Hai"] as const;
const ANIMALS=["Rat","Ox","Tiger","Rabbit","Dragon","Snake","Horse","Goat","Monkey","Rooster","Dog","Pig"] as const;
const ELEMENTS=["Wood","Fire","Earth","Metal","Water"] as const;
export function lunarYearCandidate(date:string){
 if(typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
 const year=Number(date.slice(0,4));
 if(year<1901||year>2100)return null;
 const day=new Date(date+"T12:00:00Z");
 if(!Number.isFinite(day.getTime())||day.toISOString().slice(0,10)!==date)return null;
 try{
  const format=new Intl.DateTimeFormat("en-u-ca-chinese-nu-latn",{timeZone:"UTC",year:"numeric",month:"numeric",day:"numeric"});
  if(format.resolvedOptions().calendar!=="chinese")return null;
  const part=format.formatToParts(day).find(p=>String(p.type)==="relatedYear")?.value;
  if(!part||!/^\d{4}$/.test(part))return null;
  const lunarYear=Number(part);
  if(lunarYear!==year&&lunarYear!==year-1)return null;
  const index=mod(lunarYear-1984,60),stem=index%10,branch=index%12;
  return {status:"calculated_unverified" as const,convention:"lunar-new-year civil-date (Intl Chinese calendar)" as const,lunarYear,stem:STEMS[stem],branch:BRANCHES[branch],animal:ANIMALS[branch],element:ELEMENTS[Math.floor(stem/2)],polarity:stem%2===0?"Yang":"Yin"};
 }catch{return null;}
}
/** Traditional eight trigrams, lines ordered bottom to top. No birth assignment. */
export const TRIGRAMS=[
 {id:"qian",name:"Qian",symbol:"Heaven",lines:[1,1,1]},
 {id:"kun",name:"Kun",symbol:"Earth",lines:[0,0,0]},
 {id:"zhen",name:"Zhen",symbol:"Thunder",lines:[1,0,0]},
 {id:"xun",name:"Xun",symbol:"Wind",lines:[0,1,1]},
 {id:"kan",name:"Kan",symbol:"Water",lines:[0,1,0]},
 {id:"li",name:"Li",symbol:"Fire",lines:[1,0,1]},
 {id:"gen",name:"Gen",symbol:"Mountain",lines:[0,0,1]},
 {id:"dui",name:"Dui",symbol:"Lake",lines:[1,1,0]},
] as const;

/** Gregorian civil-date sexagenary day, not a Four Pillars birth chart.
 * Anchor: 2019-01-27 (JDN 2458511) = Jia-Zi.
 * https://ytliu0.github.io/ChineseCalendar/sexagenary
 * UTC noon is a date-only arithmetic representation, not a birth instant.
 * No hour, solar terms or alternate 23:00 rollover inferred.
 */
export function sexagenaryCivilDay(date:string){
 if(typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
 const year=Number(date.slice(0,4));
 if(year<1901||year>2100)return null;
 const noon=new Date(date+"T12:00:00Z");
 if(!Number.isFinite(noon.getTime())||noon.toISOString().slice(0,10)!==date)return null;
 const jdn=noon.getTime()/86400000+2440587.5;
 const index=mod(jdn-2458511,60);
 const stem=index%10,branch=index%12;
 return {status:"calculated_unverified" as const,convention:"Gregorian civil day · midnight boundary" as const,jdn,cycleNumber:index+1,stem:STEMS[stem],branch:BRANCHES[branch],element:ELEMENTS[Math.floor(stem/2)],polarity:stem%2===0?"Yang":"Yin"};
}
