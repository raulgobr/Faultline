import {powerGLSL} from './power-bits.js'
import {HOME,MAP,SURFACE} from './block-map.js'
import {wallGLSL} from './block-walls.js'
import {GRID,LAYERS} from './city-light-schedule.js'

const f=n=>Number.isInteger(n)?n.toFixed(1):String(n)
const ATLAS={across:8,down:GRID.layers/8}
export const VOLUME_SIZE=[ATLAS.across*GRID.width,ATLAS.down*GRID.depth*3]

// Where a texel of the land lies in the store, whose sides are joined.
export const cityCellGLSL=`ivec2 cityCell(ivec2 c){return (c+ivec2(${MAP.width*8},${MAP.depth*8}))%ivec2(${MAP.width},${MAP.depth});}`
// And the other way round, for a place in the store: the one inside the window.
export const cityPlaceGLSL=`
uniform vec2 cityWindow; // north-west corner of the window in map space
vec2 cityPlace(vec2 at){return cityWindow+mod(at-cityWindow,vec2(${f(MAP.width)},${f(MAP.depth)}));}
`

// Rays through the block map (block-map.js) and lookups in the light volume.
// Map space: metres from the north-west corner of the map, y is world height.
export const cityMapGLSL=`
uniform sampler2D cityVolume;   // one page per colour channel: mean radiance, mean radiance times direction
uniform sampler2D cityHeight;   // r = roof height, higher levels keep the maximum; g = top of the shade
uniform highp usampler2D cityFacade; // colour and kind, then the building's corner or the tree above
uniform float cityCeiling;      // height of the tallest crown
uniform vec4 cityFrame;         // from and to in map space: what the map holds now, see block-frame.js
const vec2 CITY_ORIGIN=vec2(${f(MAP.left)},${f(MAP.top)}),CITY_SPAN_XZ=vec2(${f(MAP.width)},${f(MAP.depth)});
const int CITY_TOP_LEVEL=${MAP.levels-2};
${cityCellGLSL}
// Average glow of a shop front, measured from the facade material.
const vec3 CITY_SHOPS=vec3(.072,.036,.019);

// side: 0 nothing, 1 wall across x, 2 wall across z, 3 roof or street.
// below: metres between the top of a wall and the point that was struck.
// spent: share of the step budget that was used.
struct CityRay{float t;int side;float below,spent;};
// Walks the maximum pyramid: large steps over open ground, single metres
// along the walls. With \`leave\` the ray first gets out of the wall that it
// starts on, because the map is a metre coarse.
CityRay cityTrace(vec3 o,vec3 d,float reach,int budget,bool leave){
  ivec2 way=ivec2(d.x<0.?-1:1,d.z<0.?-1:1);
  vec2 heading=vec2(way),ahead=step(0.,heading);
  vec2 run=heading*max(abs(d.xz),vec2(1e-5)),inv=1./run;
  float t=0.;
  int level=leave?0:4,side=3;
  ivec4 edge=ivec4(cityFrame);
  for(int i=0;i<budget;i++){
    float from=o.y+d.y*t;
    ivec2 c=ivec2(floor(o.xz+run*t+heading*.0015));
    if(any(lessThan(c,edge.xy))||any(greaterThanEqual(c,edge.zw))||d.y>0.&&from>cityCeiling)break;
    float top=texelFetch(cityHeight,cityCell(c)>>level,level).r;
    c>>=level;
    vec2 ends=((vec2(c)+ahead)*float(1<<level)-o.xz)*inv;
    bool acrossX=ends.x<ends.y;
    float next=acrossX?ends.x:ends.y;
    bool over=min(from,o.y+d.y*next)>top;
    if(over||leave&&t<5.){
      if(over)leave=false;
      t=next;
      side=acrossX?1:2;
      if(t>reach)break;
      // Climb only on leaving the parent cell. Trying after every step
      // would mostly come straight back down.
      int at=acrossX?c.x:c.y,to=at+(acrossX?way.x:way.y);
      if(!leave&&level<CITY_TOP_LEVEL&&(to>>1)!=(at>>1))level++;
    }else if(level==0||top<=0.){
      if(from>top){t=(top-o.y)/d.y;side=3;}
      return CityRay(t,side,top-from,float(i)/float(budget));
    }else level--;
  }
  return CityRay(t,0,0.,1.);
}

// The roof over a place in the world, or no obstacle where the map does not reach.
float cityRoof(vec2 xz,float none){
  vec2 m=xz-CITY_ORIGIN;
  if(any(lessThan(m,cityFrame.xy))||any(greaterThanEqual(m,cityFrame.zw)))return none;
  return texelFetch(cityHeight,cityCell(ivec2(floor(m))),0).r;
}
struct CitySpot{vec3 p,n,paint;int kind;uint corner;float sunlit;};
vec3 cityPaint(uint word){
  vec3 c=vec3(uvec3(word,word>>8u,word>>16u)&255u)/255.;
  return c*c;
}
CitySpot citySpot(vec3 o,vec3 d,CityRay r){
  CitySpot s;
  s.p=o+d*r.t;
  s.n=r.side==1?vec3(d.x<0.?1.:-1.,0.,0.):r.side==2?vec3(0.,0.,d.z<0.?1.:-1.):vec3(0.,1.,0.);
  uvec2 word=texelFetch(cityFacade,cityCell(ivec2(floor(s.p.xz-s.n.xz*.5))),0).rg;
  s.paint=cityPaint(word.r);
  s.kind=int(word.r>>24u);
  s.corner=word.g;
  float y=s.p.y+.2;
  if(s.kind==${SURFACE.TREE}){
    // From above a street tree is its crown, from the pavement the shade below.
    float above=smoothstep(.12,.45,-d.y);
    s.paint=mix(s.paint,cityPaint(word.g),above);
    y+=above*float(word.g>>24u)*.125;
  }
  float shade=textureLod(cityHeight,(s.p.xz+s.n.xz*.9)/CITY_SPAN_XZ,0.).g;
  s.sunlit=smoothstep(shade-1.2,shade+1.2,y);
  return s;
}

float cityLayer(float y){return (sqrt(${f(LAYERS.a**2)}+${f(4*LAYERS.b)}*max(y,0.))-${f(LAYERS.a)})*${f(1/(2*LAYERS.b))}-.5;}
struct CitySH{vec4 r,g,b;};
vec2 cityPage(vec2 xz,float layer){
  return (vec2(mod(layer,${f(ATLAS.across)}),floor(layer/${f(ATLAS.across)}))*vec2(${f(GRID.width)},${f(GRID.depth)})+xz)/vec2(${VOLUME_SIZE.map(f).join()});
}
CitySH cityLight(vec3 m){
  vec2 xz=clamp(mod(m.xz,CITY_SPAN_XZ)/${f(GRID.cell)},vec2(.5),vec2(${f(GRID.width-.5)},${f(GRID.depth-.5)}));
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

// Needs frameBlock, mathGLSL and environmentGLSL.
export const cityLightGLSL=powerGLSL+cityMapGLSL+wallGLSL+`
// What windows and shop fronts send into the street. After dark a quarter of
// the rooms is lit, and nothing where the mains have failed.
vec3 cityWindows(float day,float lit,float power){
  return mix(vec3(.012,.011,.01)*day,vec3(.170,.125,.075)*lit*power,hour.x);
}
vec3 cityShops(float power){return CITY_SHOPS*mix(.1,1.,power)*mix(1.,.6,nightTime());}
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
  vec2 rim=min(m.xz-cityFrame.xy,cityFrame.zw-m.xz);
  float inside=smoothstep(2.,64.,min(rim.x,rim.y))*(1.-smoothstep(148.,170.,p.y));
  if(inside<=0.)return skyIrradiance(n);
  vec3 c=quality<.5?cityOpenSky(m,n):cityDiffuse(m+n*vec3(1.7,1.1,1.7),n);
  // The harbour below a bridge deck.
  if(p.y<-1.&&cityRoof(p.xz,-9.)>-1.)c*=.42;
  return mix(skyIrradiance(n),c,inside);
}
// Share of a ray's footprint inside an opening that repeats once per unit.
// p is measured from the middle of an opening, h is half the footprint.
float cityShare(float p,float width,float h){
  float hi=p+.5*width+h,lo=hi-2.*h;
  return clamp(((floor(hi)-floor(lo))*width+min(fract(hi),width)-min(fract(lo),width))/(2.*h),0.,1.);
}
// The building or street that a reflected ray meets, lit by sun and sky.
// Stone and brick are too rough to show it, and haze hides what is far away.
vec4 cityReflection(vec3 p,vec3 d,float rough){
  float keen=1.-smoothstep(.4,.56,rough);
  if(keen<=0.)return vec4(0.);
  vec3 o=vec3(p.x-CITY_ORIGIN.x,p.y+.03,p.z-CITY_ORIGIN.y);
  float reach=quality<.5?180.:340.;
  CityRay r=cityTrace(o,d,reach,quality<.5?30:44,true);
  if(r.side==0)return vec4(0.);
  CitySpot s=citySpot(o,d,r);
  vec3 around=quality<.5?cityOpenSky(s.p,s.n):cityDiffuse(s.p+s.n*vec3(1.7,1.1,1.7),s.n);
  vec3 light=sunColor*max(dot(s.n,sun),0.)*s.sunlit+around;
  float wide=r.t*(.0012+rough*rough*.8)+.02;
  // Roof lines soften with distance and roughness, as the rays spread.
  float solid=r.side==3?1.:smoothstep(0.,1.,r.below/(2.*wide+.1));
  // Nothing ends abruptly: not with distance, nor where the steps run out.
  solid*=keen*(1.-smoothstep(.6*reach,reach,r.t))*(1.-smoothstep(.75,1.,r.spent));
  if(s.kind<${SURFACE.TOWER}||r.side==3)return vec4((s.kind<${SURFACE.TOWER}?s.paint:vec3(.24))*light,solid);

  CityWall wall=cityWall(s.kind,s.paint);
  vec2 corner=vec2(float(s.corner&65535u)/32.,float(s.corner>>16u)/16.);
  // The numbers of the corner begin again after 2 km, and after 4 km along z.
  vec2 gone=mod(s.p.xz-corner+512.,vec2(2048.,4096.))-512.;
  vec2 at=vec2(r.side==1?gone.y:gone.x,s.p.y-.22)/wall.bay,h=wide/wall.bay;
  float open=cityShare(at.x-.5,1.-2.*wall.pier/wall.bay.x,h.x);
  float window=cityShare(at.y-.125*(wall.sill+wall.head),.25*(wall.head-wall.sill),h.y);
  // Panes mirror the sky or the other side of the street. Rooms have their
  // lamps on, shops are brighter.
  vec3 back=reflect(d,s.n);
  float mirror=wall.glass+(1.-wall.glass)*pow(1.-abs(dot(d,s.n)),5.);
  vec3 sky=envSpecular(normalize(vec3(back.x,abs(back.y)+.06,back.z)),.1);
  vec3 pane=mix(around,sky,smoothstep(-.12,.3,back.y+(s.p.y-40.)*.004))*mirror+light*.03;
  // Which rooms are lit is drawn from the corner of the island.
  vec2 own=corner-vec2(${f(HOME.x0)},${f(HOME.z0)});
  float lamp=step(hash12(floor(at/vec2(2.,1.))+own*.37),.75);
  float power=mains(s.p.xz+CITY_ORIGIN-s.n.xz*3.),lit=step(hash12(floor(at/vec2(2.,1.))+own*.53+6.1),.24);
  pane+=at.y<1.?cityShops(power)*1.7:cityWindows(mix(lamp,.75,clamp(h.y*2.,0.,1.)),mix(lit,.24,clamp(h.y*2.,0.,1.)),power);
  vec3 front=mix(wall.paint,mix(wall.panel,pane/max(light,vec3(1e-3)),window),open)*light;
  return vec4(front,solid);
}
`
