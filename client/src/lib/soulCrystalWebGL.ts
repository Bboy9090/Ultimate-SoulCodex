import {buildSoulCrystalTriangles,type CrystalCategory,type CrystalView,type CrystalVertex} from "./soulCrystalGeometry";

export type CrystalMaterial={color:string;confidence:"verified"|"stable"|"deterministic"|"unavailable"};
const rgb=(color:string):[number,number,number]=>/^#[0-9a-f]{6}$/i.test(color)?[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255) as [number,number,number]:[.33,.38,.44];
const sub=(a:CrystalVertex,b:CrystalVertex):CrystalVertex=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
/** Interleaved camera-space vertex, normal, barycentric coordinate, color, opacity, cut shading, focus. */
export const CRYSTAL_VERTEX_STRIDE=15;
export function crystalVertexData(categories:readonly CrystalCategory[],view:CrystalView,materials:readonly CrystalMaterial[],focus:number){
 if(materials.length!==4||categories.length!==4)throw new RangeError("Four material and category slots required");
 const admittedCategories=Array.from(categories,(cat,i)=>typeof cat==="number"&&Number.isInteger(cat)&&cat>=0&&cat<=11&&["verified","stable","deterministic"].includes(materials[i]?.confidence)?cat:null);
 const values:number[]=[];
 for(const face of buildSoulCrystalTriangles(admittedCategories,view)){
  const [a,b,c]=face.vertices,u=sub(b,a),v=sub(c,a);
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  const len=Math.hypot(...n);
  if(!Number.isFinite(len)||len<=0)throw new RangeError("Degenerate crystal face");
  const mat=materials[face.slot];
  const admitted=admittedCategories[face.slot]!==null;
  const color=rgb(admitted?mat.color:"#556071");
  const opacity=admitted?(mat.confidence==="stable"?.55:.94):.18;
  for(let i=0;i<3;i++){
   const p=face.vertices[i];
   values.push(p[0]/180,p[1]/180,-p[2]/180,...n.map(x=>x/len),i===0?1:0,i===1?1:0,i===2?1:0,...color,opacity,[.62,.82,1][face.shade],admitted&&face.slot===focus?1:0);
  }
 }
 return new Float32Array(values);
}
const VERTEX=`
precision mediump float;
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec3 aBary;
attribute vec4 aMaterial;
attribute vec2 aStyle;
varying vec3 vNormal;
varying vec3 vBary;
varying vec4 vMaterial;
varying vec2 vStyle;
void main(){gl_Position=vec4(aPosition,1.0);vNormal=aNormal;vBary=aBary;vMaterial=aMaterial;vStyle=aStyle;}
`;
const FRAGMENT=`
precision mediump float;
varying vec3 vNormal;
varying vec3 vBary;
varying vec4 vMaterial;
varying vec2 vStyle;
void main(){
 vec3 n=normalize(vNormal);
 vec3 light=normalize(vec3(-0.45,0.65,0.75));
 float diffuse=max(dot(n,light),0.0);
 float spec=pow(max(dot(reflect(-light,n),vec3(0.0,0.0,1.0)),0.0),24.0);
 float rim=pow(1.0-max(n.z,0.0),2.0);
 float edge=1.0-smoothstep(0.005,0.025,min(vBary.x,min(vBary.y,vBary.z)));
 vec3 lit=vMaterial.rgb*(0.38+0.62*diffuse)*vStyle.x+vec3(1.0,0.92,0.78)*spec*0.55+vMaterial.rgb*rim*0.22;
 lit=mix(lit,mix(vMaterial.rgb,vec3(1.0,0.87,0.64),vStyle.y*0.8),edge*0.72);
 gl_FragColor=vec4(clamp(lit,0.0,1.0),vMaterial.a);
}
`;
/** Own one linked program and vertex buffer for an explicitly mounted preview.
 * Reuse across event-driven draws; dispose on unmount or context failure. */
export function createCrystalRenderer(gl:WebGLRenderingContext){
 let vs:WebGLShader|null=null,fs:WebGLShader|null=null,program:WebGLProgram|null=null,buffer:WebGLBuffer|null=null;
 let disposed=false;
 const enabled:number[]=[];
 const dispose=()=>{
  if(disposed)return;
  disposed=true;
  for(const loc of enabled)gl.disableVertexAttribArray(loc);
  gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.useProgram(null);
  if(buffer)gl.deleteBuffer(buffer);if(program)gl.deleteProgram(program);
  if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);
 };
 try{
  if(gl.isContextLost())return null;
  vs=gl.createShader(gl.VERTEX_SHADER);fs=gl.createShader(gl.FRAGMENT_SHADER);
  if(!vs||!fs){dispose();return null;}
  gl.shaderSource(vs,VERTEX);gl.compileShader(vs);
  gl.shaderSource(fs,FRAGMENT);gl.compileShader(fs);
  if(!gl.getShaderParameter(vs,gl.COMPILE_STATUS)||!gl.getShaderParameter(fs,gl.COMPILE_STATUS)){dispose();return null;}
  program=gl.createProgram();buffer=gl.createBuffer();
  if(!program||!buffer){dispose();return null;}
  gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){dispose();return null;}
  gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [name,size,offset] of [["aPosition",3,0],["aNormal",3,3],["aBary",3,6],["aMaterial",4,9],["aStyle",2,13]] as const){
   const loc=gl.getAttribLocation(program,name);
   if(loc<0){dispose();return null;}
   gl.enableVertexAttribArray(loc);enabled.push(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,CRYSTAL_VERTEX_STRIDE*4,offset*4);
  }
  if(gl.getError()!==gl.NO_ERROR){dispose();return null;}
  // Linked program retains shader code; shader handles need not survive draws.
  gl.deleteShader(vs);gl.deleteShader(fs);vs=null;fs=null;
  let allocated=0;
  return {
   draw(data:Float32Array):boolean{
    if(disposed||gl.isContextLost()||!data.length||data.length%(CRYSTAL_VERTEX_STRIDE*3)!==0||!data.every(Number.isFinite))return false;
    try{
     gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
     if(allocated!==data.byteLength){gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);allocated=data.byteLength;}
     else gl.bufferSubData(gl.ARRAY_BUFFER,0,data);
     gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
     gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
     gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
     gl.drawArrays(gl.TRIANGLES,0,data.length/CRYSTAL_VERTEX_STRIDE);gl.flush();
     return !gl.isContextLost()&&gl.getError()===gl.NO_ERROR;
    }catch{return false;}
   },dispose
  };
 }catch{dispose();return null;}
}
/** One-shot compatibility entry for isolated callers. */
export function drawCrystalFrame(gl:WebGLRenderingContext,data:Float32Array):boolean{
 const renderer=createCrystalRenderer(gl);
 if(!renderer)return false;
 try{return renderer.draw(data);}finally{renderer.dispose();}
}
