/** Decorative orthographic crystal mesh. Only categorical, admitted values
 * may affect a cut. No name, date, identity hash, ranking or astronomical claim. */
export const CRYSTAL_VIEWS=["front","quarter","reverse"] as const;
export type CrystalView=typeof CRYSTAL_VIEWS[number];
export type CrystalCategory=number|null;
export type CrystalVertex=[number,number,number];
type Vec=CrystalVertex;
const RADIUS=83;
const RING:Vec[]=Array.from({length:8},(_,i)=>[RADIUS*Math.cos(i*Math.PI/4),0,RADIUS*Math.sin(i*Math.PI/4)]);
const TOP:Vec=[0,125,0],BOTTOM:Vec=[0,-119,0];
const yaw={front:Math.PI/8,quarter:Math.PI/2,reverse:Math.PI*9/8};
const pitch=.16;
const valid=(n:CrystalCategory)=>typeof n==="number"&&Number.isInteger(n)&&n>=0&&n<=11?n:null;
const lerp=(a:Vec,b:Vec,c:Vec,u:number,v:number):Vec=>a.map((x,i)=>x*(1-u-v)+b[i]*u+c[i]*v) as Vec;
function camera(p:Vec,view:CrystalView):Vec{
 const a=yaw[view],x=p[0]*Math.cos(a)-p[2]*Math.sin(a),z=p[0]*Math.sin(a)+p[2]*Math.cos(a);
 return [x,p[1]*Math.cos(pitch)-z*Math.sin(pitch),p[1]*Math.sin(pitch)+z*Math.cos(pitch)];
}
const area=(a:Vec,b:Vec,c:Vec)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const projected=(p:Vec)=>[180+p[0],180-p[1]].map(n=>Number(n.toFixed(3))).join(",");
export function buildSoulCrystalTriangles(categories:readonly CrystalCategory[],view:CrystalView){
 if(categories.length!==4||!CRYSTAL_VIEWS.includes(view))throw new RangeError("Four categorical slots and a supported view are required");
 const cuts=Array.from(categories,valid);
 const faces:{key:string;slot:number;shade:number;vertices:Vec[];depth:number}[]=[];
 for(let i=0;i<8;i++){
  const slot=Math.floor(i/2),category=cuts[slot];
  // Twelve distinct placements of an interior cut. Missing values use neutral geometry.
  const u=category===null?1/3:.16+(category%4)*.09;
  const v=category===null?1/3:.18+Math.floor(category/4)*.12;
  for(const upper of [true,false]){
   const a=upper?TOP:BOTTOM,b=RING[i],c=RING[(i+1)%8];
   const ordered:Vec[]=upper?[a,c,b]:[a,b,c];
   const [pa,pb,pc]=ordered.map(p=>camera(p,view));
   if(area(pa,pb,pc)<=0)continue;
   const cut=lerp(a,b,c,u,v);
   for(let f=0;f<3;f++){
    const triangle=[ordered[f],ordered[(f+1)%3],cut].map(p=>camera(p,view));
    faces.push({key:i+":"+(upper?"crown":"pavilion")+":"+f,slot,shade:(f+i+(upper?0:1))%3,vertices:triangle,depth:triangle.reduce((s,p)=>s+p[2],0)/3});
   }
  }
 }
 return faces.sort((a,b)=>a.depth-b.depth||a.key.localeCompare(b.key));
}

// Keep the existing SVG contract unchanged; both renderers use the same mesh.
export function buildSoulCrystal(categories:readonly CrystalCategory[],view:CrystalView){
 return buildSoulCrystalTriangles(categories,view).map(({vertices,...face})=>({key:face.key,slot:face.slot,shade:face.shade,points:vertices.map(projected).join(" "),depth:face.depth}));
}
