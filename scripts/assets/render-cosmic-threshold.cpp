// Original procedural backdrop, not a photograph or chart. The renderer
// evaluates the scene at native output pixels; it never enlarges source art.
// Build: c++ -std=c++20 -O3 -fopenmp scripts/assets/render-cosmic-threshold.cpp -o /tmp/cosmic-threshold
// Render: /tmp/cosmic-threshold 7680 4320 /tmp/cosmic-threshold-8k.ppm
// Encode: ffmpeg -i /tmp/cosmic-threshold-8k.ppm -c:v libwebp -quality 86 -compression_level 6 threshold.webp
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <vector>

namespace {
constexpr float PI=3.14159265358979323846f;
struct RGB { float r,g,b; };
RGB operator+(RGB a,RGB b) { return {a.r+b.r,a.g+b.g,a.b+b.b}; }
RGB operator*(RGB a,float b) { return {a.r*b,a.g*b,a.b*b}; }
RGB blend(RGB a,RGB b,float t) { return a*(1-t)+b*t; }
float clamp(float x,float a=0.f,float b=1.f) { return std::clamp(x,a,b); }
float smooth(float x) { x=clamp(x);return x*x*(3-2*x); }
float fade(float a,float b,float x) { return smooth((x-a)/(b-a)); }
uint32_t hash32(uint32_t n) { n^=n>>16;n*=0x7feb352du;n^=n>>15;n*=0x846ca68bu;n^=n>>16;return n; }
float rand01(uint32_t k) { return (hash32(k)>>8)*(1.f/16777216.f); }
float noisehash(int x,int y) { return rand01(uint32_t(x)*0x8da6b343u ^ uint32_t(y)*0xd8163841u ^ 0xcb1ab31fu); }
float noise(float x,float y) {
 int i=int(std::floor(x)),j=int(std::floor(y));
 float u=smooth(x-i),v=smooth(y-j);
 return std::lerp(std::lerp(noisehash(i,j),noisehash(i+1,j),u),std::lerp(noisehash(i,j+1),noisehash(i+1,j+1),u),v);
}
// Rotated octave sampling suppresses axis-aligned noise; detail remains
// present down to roughly one pixel on the 7680-pixel render.
float fbm(float x,float y,int octaves) {
 float a=.53f,s=0,norm=0;
 for(int i=0;i<octaves;++i) {
   s+=a*noise(x,y);norm+=a;a*=.49f;
   float nx=1.74f*x+1.03f*y+13.37f;
   y=-1.03f*x+1.74f*y+5.29f;x=nx;
 }
 return s/norm;
}
float gaussian(float x,float y,float sx,float sy) { return std::exp(-(x*x/(sx*sx)+y*y/(sy*sy))*0.5f); }
RGB scene(float x,float y) {
 // x and y are independent aspect-correct scene coordinates. The upper-left
 // and centre remain calm and dark so text and chart data dominate.
 RGB c={3.3f,6.1f,13.4f};
 const float cA=.900447f,sA=.434966f;
 const float dx=x-.83f,dy=y-.08f;
 const float X=(dx*cA+dy*sA),Y=(-dx*sA+dy*cA);
 const float cloud=fbm(x*3.7f+14.1f,y*3.7f-7.2f,4);
 const float w1=fbm(X*3.2f+22.4f,Y*3.2f+15.2f,3)-.5f;
 const float w2=fbm(X*3.2f-18.3f,Y*3.2f+8.8f,3)-.5f;
 const float gas=fbm(X*5.5f+w1*2.5f+6.f,Y*7.2f+w2*3.f,6);
 const float ridges=1.f-std::abs(2.f*gas-1.f);
 const float broad=gaussian(X,Y,1.05f,.32f)*(.45f+.8f*cloud);
 const float gasArc=gaussian(X-.08f,Y+.18f+.06f*std::sin(X*6.5f),1.3f,.25f);
 const float filaments=std::pow(clamp(ridges),5.7f)*fade(.25f,.64f,gas);
 const float dust=fade(.34f,.66f,fbm(X*13.2f+11.2f,Y*13.2f+18.4f,5));
 c=c+RGB{31.f,23.f,65.f}*(broad*(.3f+.9f*cloud))+RGB{54.f,35.f,90.f}*(gasArc*filaments*1.25f*(1.f-dust*.7f));
 // Curving teal veil and distant violet cloud banks.
 const float veil=gaussian(X+.74f,Y-.15f+.15f*std::sin((X+.3f)*4.25f),1.27f,.24f) * fade(.36f,.72f,gas);
 c=c+RGB{16.f,84.f,88.f}*(veil*(.4f+.95f*filaments));
 const float plume=gaussian(x+.83f,y+.52f,.96f,.38f)*fade(.3f,.7f,cloud);
 c=c+RGB{17.f,12.f,46.f}*plume;
 // Elliptical spiral galaxy with gold nucleus, individual mottled spiral arms
 // and obscuring dust. Decorative geometry only.
 const float gx=x-.98f,gy=y+.18f;
 const float rx=(gx*.883f+gy*.469f),ry=(-gx*.469f+gy*.883f)/.34f;
 const float r=std::sqrt(rx*rx+ry*ry);
 const float theta=std::atan2(ry,rx);
 const float base=std::exp(-r*2.45f);
 const float spiral=std::pow(.5f+.5f*std::cos(2.f*theta-4.5f*std::log(r+.09f)+gas*1.1f),4.f);
 const float disk=base*(.25f+.75f*spiral)*(.56f+.76f*gas)*fade(1.3f,.12f,r);
 const float nucleus=std::exp(-r*r*97.f);
 const float lanes=std::pow(clamp(1.f-std::abs(Y+.026f+noise(X*21.f,Y*21.f)*.09f)*10.f),2.2f)*base*.35f;
 c=c+RGB{162.f,116.f,89.f}*(disk*(1.f-lanes))+RGB{185.f,135.f,79.f}*(nucleus*.95f);
 c=c+RGB{21.f,19.f,36.f}*(disk*filaments*.82f);
 // A dark spherical foreground silhouette at the very right edge, with a
 // physically inspired falloff and a restrained copper atmospheric limb.
 const float px=x-1.65f,py=y-.54f,pr=.56f,pdist=std::sqrt(px*px+py*py);
 const float soft=.0025f;
 const float limb=std::exp(-std::pow((pdist-pr)/.023f,2.f));
 const float sunlight=fade(-.94f,-.22f,-(px*.82f+py*.57f)/pr);
 c=c+RGB{97.f,65.f,28.f}*(limb*sunlight);
 if(pdist<pr) {
   float nx=px/pr,ny=py/pr,nz=std::sqrt(std::max(0.f,1.f-nx*nx-ny*ny));
   float lit=std::max(0.f, -.66f*nx-.35f*ny+.3f*nz);
   float zones=fbm(nx*7.f,ny*10.f,5);
   RGB planet={2.8f+lit*(4.f+zones*8.f),5.f+lit*(5.f+zones*9.f),12.f+lit*(7.f+zones*12.f)};
   float rim=std::pow(1.f-nz,4.1f)*sunlight;
   c=blend(c,planet+RGB{114.f,65.f,30.f}*(rim*.93f),fade(pr,pr-soft,pdist));
 }
 // Dark optical vignette; no gamma manipulation hides foreground controls.
 const float vignette=1.f-.30f*fade(.7f,1.4f,std::sqrt(x*x*.28f+y*y));
 const float textSafe=.24f+.76f*fade(-.84f,.78f,x);
 return RGB{3.2f,5.1f,11.6f}+(c+RGB{-3.2f,-5.1f,-11.6f})*(vignette*textSafe);
}
struct Star {float x,y,sigma,lum;RGB tint;bool cross;};
void drawStar(std::vector<float>& output,int w,int h,const Star& s) {
 const float sx=s.x*w,sy=s.y*h,sigma=s.sigma*w/1920.f;
 const int r=std::max(1,int(std::ceil(sigma*(s.cross?11.f:4.6f))));
 for(int j=std::max(0,int(sy)-r);j<std::min(h,int(sy)+r+1);++j)
  for(int i=std::max(0,int(sx)-r);i<std::min(w,int(sx)+r+1);++i) {
    const float x=(i+.5f-sx)/sigma,y=(j+.5f-sy)/sigma;
    const float d2=x*x+y*y;
    float power=s.lum*(std::exp(-.5f*d2)+.12f*std::exp(-.08f*d2));
    if(s.cross) power+=s.lum*.34f*(std::exp(-std::abs(x)*.35f-y*y*2.2f)+std::exp(-std::abs(y)*.35f-x*x*2.2f));
    size_t k=(size_t(j)*w+i)*3;
    output[k]+=power*s.tint.r;output[k+1]+=power*s.tint.g;output[k+2]+=power*s.tint.b;
  }
}
}
int main(int argc,char**argv) {
 if(argc!=4) { std::cerr<<"usage: render-cosmic-threshold WIDTH HEIGHT OUTPUT.ppm\n";return 2; }
 int w=std::stoi(argv[1]),h=std::stoi(argv[2]);
 if(w<320||h<180||w>7680||h>4320) throw std::runtime_error("unsupported render extent");
 std::vector<float> output(size_t(w)*h*3);
 #pragma omp parallel for schedule(static)
 for(int j=0;j<h;j++)for(int i=0;i<w;i++) {
   float x=((i+.5f)/w*2.f-1.f)*w/h,y=(j+.5f)/h*2.f-1.f;
   RGB color=scene(x,y);
   size_t k=(size_t(j)*w+i)*3;
   output[k]=color.r;output[k+1]=color.g;output[k+2]=color.b;
 }
 // Deterministic stars; positions and luminosities are artwork, never personal
 // data. A fractional point-spread function keeps tiny stars on smaller hosts.
 for(uint32_t i=0;i<2900;i++) {
   float x=rand01(i*31u+3),y=rand01(i*31u+7),mag=rand01(i*31u+11),temp=rand01(i*31u+17);
   // Foreground sphere occludes distant stars, left-side field remains dim.
   float px=(x*2.f-1.f)*w/h-1.65f,py=y*2.f-1.f-.54f;
   if(px*px+py*py<.56f*.56f)continue;
   float lum=(20.f+std::pow(mag,6.f)*145.f)*(.49f+.51f*fade(.16f,.65f,x));
   float sigma=.25f+std::pow(mag,4.f)*.48f;
   drawStar(output,w,h,{x,y,sigma,lum,temp<.35f?RGB{.72f,.86f,1.f}:temp>.82f?RGB{1.f,.79f,.52f}:RGB{.94f,.96f,1.f},mag>.995f});
 }
 const Star bright[]={{.797f,.205f,.89f,162.f,{1.f,.86f,.64f},true},{.512f,.37f,.65f,95.f,{.75f,.9f,1.f},true},{.88f,.56f,.74f,110.f,{.84f,.93f,1.f},true},{.18f,.13f,.65f,75.f,{.9f,.84f,1.f},true}};
 for(auto s:bright)drawStar(output,w,h,s);
 std::ofstream file(argv[3],std::ios::binary);
 if(!file)throw std::runtime_error("cannot open render output");
 file<<"P6\n"<<w<<" "<<h<<"\n255\n";
 std::vector<unsigned char> row(size_t(w)*3);
 for(int j=0;j<h;j++) {
   for(int i=0;i<w*3;i++)row[i]=static_cast<unsigned char>(clamp(output[(size_t(j)*w*3)+i],0.f,255.f)+.5f);
   file.write(reinterpret_cast<const char*>(row.data()),row.size());
 }
 if(!file)throw std::runtime_error("render write failed");
 std::cout<<"Native procedural render: "<<w<<" x "<<h<<"\n";
}
