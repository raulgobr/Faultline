import {MAP,SURFACE} from './block-map.js'
import {GRID,LAYERS} from './city-light-schedule.js'

const f=n=>Number.isInteger(n)?n.toFixed(1):String(n)
const ATLAS={across:8,down:GRID.layers/8}
export const VOLUME_SIZE=[ATLAS.across*GRID.width,ATLAS.down*GRID.depth*3]

// Rays through the block map (block-map.js) and lookups in the light volume.
// Map space: metres from the north-west corner of the map, y is world height.
export const cityMapGLSL=`
uniform sampler2D cityVolume;   // one page per colour channel: mean radiance, mean radiance times direction
uniform sampler2D cityHeight;   // r = roof height, higher levels keep the maximum; g = top of the shade
uniform highp usampler2D cityFacade; // colour and kind, corner of the building
const vec2 CITY_ORIGIN=vec2(${f(MAP.left)},${f(MAP.top)}),CITY_SPAN_XZ=vec2(${f(MAP.width)},${f(MAP.depth)});
const int CITY_TOP_LEVEL=${MAP.levels-2};

struct CityRay{float t;int side;}; // side: 0 nothing, 1 wall across x, 2 wall across z, 3 roof or street
// Walks the maximum pyramid: large steps over open ground, single metres
// along the walls. With \`leave\` the ray first gets out of the wall that it
// starts on, because the map is a metre coarse.
CityRay cityTrace(vec3 o,vec3 d,float reach,int budget,bool leave){
  vec2 heading=vec2(d.x<0.?-1.:1.,d.z<0.?-1.:1.),ahead=step(0.,heading);
  vec2 run=heading*max(abs(d.xz),vec2(1e-5)),inv=1./run;
  float t=0.;
  int level=leave?0:2,side=3;
  for(int i=0;i<budget;i++){
    ivec2 c=ivec2(floor(o.xz+run*t+heading*.0015));
    if(any(lessThan(c,ivec2(0)))||any(greaterThanEqual(c,ivec2(CITY_SPAN_XZ))))return CityRay(t,0);
    c>>=level;
    float top=texelFetch(cityHeight,c,level).r;
    vec2 ends=((vec2(c)+ahead)*float(1<<level)-o.xz)*inv;
    float next=min(ends.x,ends.y),from=o.y+d.y*t;
    bool over=min(from,o.y+d.y*next)>top;
    if(over||leave&&t<5.){
      if(over)leave=false;
      t=next;
      side=ends.x<ends.y?1:2;
      if(t>reach)return CityRay(t,0);
      if(!leave&&level<CITY_TOP_LEVEL)level++;
    }else if(level==0||top<=0.){
      if(from>top){t=(top-o.y)/d.y;side=3;}
      return CityRay(t,side);
    }else level--;
  }
  return CityRay(t,0);
}

struct CitySpot{vec3 p,n,paint;int kind;uint corner;float sunlit;};
CitySpot citySpot(vec3 o,vec3 d,CityRay r){
  CitySpot s;
  s.p=o+d*r.t;
  s.n=r.side==1?vec3(d.x<0.?1.:-1.,0.,0.):r.side==2?vec3(0.,0.,d.z<0.?1.:-1.):vec3(0.,1.,0.);
  uvec2 word=texelFetch(cityFacade,clamp(ivec2(floor(s.p.xz-s.n.xz*.5)),ivec2(0),ivec2(CITY_SPAN_XZ)-1),0).rg;
  s.paint=vec3(uvec3(word.r,word.r>>8u,word.r>>16u)&255u)/255.;
  s.paint*=s.paint;
  s.kind=int(word.r>>24u);
  s.corner=word.g;
  float shade=textureLod(cityHeight,(s.p.xz+s.n.xz*.9)/CITY_SPAN_XZ,0.).g;
  s.sunlit=smoothstep(shade-1.2,shade+1.2,s.p.y+.2);
  return s;
}

float cityLayer(float y){return (sqrt(${f(LAYERS.a**2)}+${f(4*LAYERS.b)}*max(y,0.))-${f(LAYERS.a)})*${f(1/(2*LAYERS.b))}-.5;}
struct CitySH{vec4 r,g,b;};
vec2 cityPage(vec2 xz,float layer){
  return (vec2(mod(layer,${f(ATLAS.across)}),floor(layer/${f(ATLAS.across)}))*vec2(${f(GRID.width)},${f(GRID.depth)})+xz)/vec2(${VOLUME_SIZE.map(f).join()});
}
CitySH cityLight(vec3 m){
  vec2 xz=clamp(m.xz/${f(GRID.cell)},vec2(.5),vec2(${f(GRID.width-.5)},${f(GRID.depth-.5)}));
  float k=clamp(cityLayer(m.y),0.,${f(GRID.layers-1)}),k0=min(floor(k),${f(GRID.layers-2)});
  vec2 a=cityPage(xz,k0),b=cityPage(xz,k0+1.);
  const vec2 page=vec2(0.,1./3.);
  k-=k0;
  return CitySH(mix(textureLod(cityVolume,a,0.),textureLod(cityVolume,b,0.),k),
    mix(textureLod(cityVolume,a+page,0.),textureLod(cityVolume,b+page,0.),k),
    mix(textureLod(cityVolume,a+page*2.,0.),textureLod(cityVolume,b+page*2.,0.),k));
}
// Irradiance divided by pi from first-order harmonics. The curve narrows as
// the light becomes more directional and never turns negative (Hazel 2017).
float cityLobe(vec4 sh,vec3 n){
  float size=length(sh.yzw),strength=min(size/max(sh.x,1e-5),.96);
  float q=.5+.5*dot(sh.yzw,n)/max(size,1e-6),p=1.+2.*strength;
  float a=(1.-strength)/(1.+strength);
  return sh.x*(a+(1.-a)*(p+1.)*pow(max(q,0.),p));
}
vec3 cityDiffuse(vec3 m,vec3 n){
  CitySH s=cityLight(m);
  return vec3(cityLobe(s.r,n),cityLobe(s.g,n),cityLobe(s.b,n));
}
`

// Share of glass in a facade and what the rest of the wall is made of. The
// opening sizes follow the window layout of the facade material.
const facadeGLSL=`
struct CityWall{vec3 paint;vec2 bay,opening;}; // metres
CityWall cityWall(int kind,vec3 paint){
  int style=kind&7;
  bool brick=(kind&${SURFACE.BRICK})!=0;
  float count=brick?2.:style==0||style==3?3.:style==5?4.:2.;
  vec2 margin=brick?vec2(.56,.66):style==1?vec2(.034,.682):style==2?vec2(.33,.502):style==3?vec2(.101,.4):
    style==4?vec2(.205,.753):style==5?vec2(.034,.21):vec2(.034,.4);
  if(!brick)paint=style==1?vec3(.43,.39,.32):style==3?mix(paint,vec3(.36),.35):style==2||style==4?paint*.8:paint;
  vec2 bay=vec2(5.2/count,4.);
  return CityWall(paint,bay,bay-2.*margin);
}
`

export const cityLightGLSL=cityMapGLSL+facadeGLSL+`
// Without the volume: the height of the blocks around, and a wall close by.
vec3 cityOpenSky(vec3 m,vec3 n){
  vec2 at=m.xz+n.xz*9.;
  float high=textureLod(cityHeight,at/CITY_SPAN_XZ,5.).r,open=1./(1.+max(0.,high-m.y)*.034),wall=0.;
  for(int i=0;i<4;i++){
    vec2 o=i<2?vec2(i==0?3.5:-3.5,0.):vec2(0.,i==2?3.5:-3.5);
    wall+=clamp((textureLod(cityHeight,(m.xz+n.xz*2.+o)/CITY_SPAN_XZ,1.).r-m.y)*.25,0.,1.);
  }
  return skyIrradiance(n)*open*(1.-.13*wall)+sunColor*.05*(1.-open);
}
vec3 cityIrradiance(vec3 p,vec3 n){
  vec3 m=vec3(p.x-CITY_ORIGIN.x,p.y,p.z-CITY_ORIGIN.y);
  vec2 rim=min(m.xz,CITY_SPAN_XZ-m.xz);
  float inside=smoothstep(2.,26.,min(rim.x,rim.y))*(1.-smoothstep(148.,170.,p.y));
  if(inside<=0.)return skyIrradiance(n);
  vec3 c=quality<.5?cityOpenSky(m,n):cityDiffuse(m+n*vec3(1.7,1.1,1.7),n);
  // The harbour below a bridge deck.
  if(p.y<-1.&&texelFetch(cityHeight,ivec2(m.xz),0).r>-1.)c*=.42;
  return mix(skyIrradiance(n),c,inside);
}
// The building or street that a reflected ray meets, lit by sun and sky.
vec4 cityReflection(vec3 p,vec3 d,float rough){
  vec3 o=vec3(p.x-CITY_ORIGIN.x,p.y+.03,p.z-CITY_ORIGIN.y);
  CityRay r=cityTrace(o,d,460.,quality<.5?24:44,true);
  if(r.side==0)return vec4(0.);
  CitySpot s=citySpot(o,d,r);
  vec3 light=sunColor*max(dot(s.n,sun),0.)*s.sunlit;
  light+=quality<.5?cityOpenSky(s.p,s.n):cityDiffuse(s.p+s.n*vec3(1.7,1.1,1.7),s.n);
  if(s.kind<${SURFACE.TOWER}||r.side==3)return vec4((s.kind<${SURFACE.TOWER}?s.paint:vec3(.24))*light,1.);

  CityWall wall=cityWall(s.kind,s.paint);
  vec2 corner=vec2(float(s.corner&16383u)/32.,float(s.corner>>14u&16383u)/16.);
  vec2 at=vec2(r.side==1?s.p.z-corner.y:s.p.x-corner.x,s.p.y-.22),cell=at/wall.bay;
  // Openings filtered over the footprint of the ray.
  vec2 wide=max(vec2(r.t*(.0016+rough*rough*.8)+.03)/wall.bay,vec2(.01));
  vec2 gap=(.5-abs(fract(cell)-.5))-(wall.bay-wall.opening)*.5/wall.bay;
  vec2 cover=mix(clamp(gap/wide+.5,0.,1.),wall.opening/wall.bay,clamp(wide*1.6-.35,0.,1.));
  float glass=cover.x*cover.y;
  vec2 suite=floor(cell/vec2(2.,1.))+corner*.37;
  float detail=1.-clamp(wide.y*2.,0.,1.),pick=mix(.5,hash12(suite),detail);
  vec3 back=reflect(d,s.n);
  float bright=smoothstep(-.12,.3,back.y+(s.p.y-40.)*.004);
  vec3 pane=mix(light*.12,skyIrradiance(normalize(vec3(back.x,abs(back.y)+.35,back.z))),bright*(.14+.2*pick));
  float evening=.73*climate.x+.4*climate.y;
  pane+=vec3(1.,.66,.36)*smoothstep(.93-.45*evening,1.,pick)*(.12+.9*evening)*detail;
  if(at.y<4.)pane+=vec3(1.,.72,.42)*(.1+.35*evening);
  return vec4(mix(wall.paint*light,pane,glass),1.);
}
`
