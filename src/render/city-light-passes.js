import {frameBlock,mathGLSL} from './glsl.js'
import {MAP,SURFACE} from './block-map.js'
import {GRID,LAYERS} from './city-light-schedule.js'
import {ridgeGLSL} from './ridge-shade.js'
import {cityLightGLSL,cityCellGLSL,cityPlaceGLSL,VOLUME_SIZE} from './city-light-glsl.js'

const f=n=>Number.isInteger(n)?n.toFixed(1):String(n)
// One job is a block of 16 x 16 columns and fills a row of the work target
// with four strips. A strip holds all 32 layers, eight across and four down,
// and a quarter of the rays: many short programs keep the graphics card
// busier than a few long ones. Their mean goes into the volume.
export const JOBS=16,WORK_SIZE=[512,1024]
const JOB=[128,64],STRIPS=4

// Height below which each column stands in the shade of the blocks towards
// the sun. One lookup then answers "does the sun reach this point?".
export const shadeFragment=frameBlock+`
uniform sampler2D cityHeight;
uniform highp usampler2D cityFacade;
uniform float cityCeiling;
out vec4 color;
${cityCellGLSL}
${cityPlaceGLSL}
${ridgeGLSL}
void main(){
  vec2 q=cityPlace(gl_FragCoord.xy),size=vec2(textureSize(cityHeight,0)),d=normalize(sun.xz+1e-5);
  ivec2 low=ivec2(cityWindow),high2=low+ivec2(size);
  float slope=sun.y/max(length(sun.xz),.02),best=-20.,s=0.;
  vec2 inv=1./(sign(d)*max(abs(d),vec2(1e-4))),ahead=step(0.,d);
  int level=0;
  for(int i=0;i<90;i++){
    ivec2 c=ivec2(floor(q+d*s+sign(d)*.0015));
    if(any(lessThan(c,low))||any(greaterThanEqual(c,high2))||s*slope+best>cityCeiling)break;
    ivec2 at=cityCell(c)>>level;
    c>>=level;
    vec2 ends=((vec2(c)+ahead)*float(1<<level)-q)*inv;
    float next=min(ends.x,ends.y),high=i==0?-20.:texelFetch(cityHeight,at,level).r-s*slope;
    if(high<=best){s=next;level=min(level+1,${MAP.levels-2});}
    else if(level==0){best=high;s=next;}
    else level--;
  }
  // Street trees shade the ground and the walls beside them.
  for(int i=0;i<20;i++){
    uvec2 w=texelFetch(cityFacade,cityCell(ivec2(floor(q+d*float(i)))),0).rg;
    if(int(w.r>>24u)==${SURFACE.TREE})best=max(best,float(w.g>>24u)*.125-float(i)*slope);
  }
  // Behind a mountain the whole village does.
  color=vec4(0.,max(best,ridgeRoof(q+vec2(${f(MAP.left)},${f(MAP.top)}))),0.,0.);
}
`
export const copyFragment=`
uniform sampler2D source;
out vec4 color;
void main(){color=texelFetch(source,ivec2(gl_FragCoord.xy),0);}
`

const jobVertex=`
uniform vec4 jobs[${JOBS}]; // block column and row, weight of the new light, sweep
flat out vec4 job;
vec2 corner(){return vec2(gl_VertexID&1,gl_VertexID>>1);}
`
export const traceVertex=jobVertex+`
void main(){
  job=jobs[gl_InstanceID];
  vec2 px=(vec2(0.,gl_InstanceID)+corner())*vec2(${f(JOB[0]*STRIPS)},${f(JOB[1])});
  gl_Position=vec4(px*2./vec2(${WORK_SIZE.map(f).join()})-1.,0.,1.);
}
`
// Every cell sends rays in all directions. Rays that leave between the roofs
// bring in the sky, the others the lit surface they meet, which includes the
// light found by earlier sweeps: that is how it bounces more than once.
export const traceFragment=(environmentGLSL,rays)=>frameBlock+mathGLSL+environmentGLSL+cityLightGLSL+cityPlaceGLSL+`
flat in vec4 job;
layout(location=0) out vec4 outR;
layout(location=1) out vec4 outG;
layout(location=2) out vec4 outB;
// All cells share the directions of one sweep, so neighbours stay smooth.
vec3 direction(int i){
  uvec2 u=uvec2(3242174889u,2447445414u)*uint(i+1);
  vec2 r=vec2(u)/4294967296.;
  float z=1.-2.*r.x,a=2.*PI*r.y;
  return vec3(sqrt(max(0.,1.-z*z))*vec2(cos(a),sin(a)),z).xzy;
}
// A cell inside a building takes the light in front of the nearest wall or
// above the roof. That keeps shade and sun from leaking through walls.
bool findAir(inout vec3 c,float gap){
  float top=texelFetch(cityHeight,cityCell(ivec2(floor(c.xz))),0).r;
  if(c.y>top+.2)return true;
  vec3 from=c;
  float best=99.;
  if(top+.7-c.y<gap){best=top+.7-c.y;c.y=top+.7;}
  for(int i=0;i<32;i++){
    float a=float(i&7)*PI*.25,s=float((i>>3)+1)*1.25;
    vec2 q=from.xz+vec2(cos(a),sin(a))*s;
    if(s<best&&texelFetch(cityHeight,cityCell(ivec2(floor(q))),0).r<from.y){best=s;c=vec3(q.x,from.y,q.y);}
  }
  return best<98.;
}
// A ray stands for a wide cone, so it reads a blurred sky. Sharp clouds and
// the bright haze around the sun would make the light flicker as it settles.
vec3 wideSky(vec3 d){return envSpecular(normalize(vec3(d.x,abs(d.y)+.04,d.z)),.5);}
vec3 waterGlow(vec3 d,vec3 light){
  float f=.02+.98*pow(1.-clamp(-d.y,0.,1.),5.);
  return vec3(.013,.028,.031)*light+wideSky(d)*f*.8;
}
vec3 arriving(vec3 o,vec3 d){
  CityRay r=cityTrace(o,d,700.,56,false);
  if(r.side==0)return d.y>0.?wideSky(d):waterGlow(d,skyIrradiance(vec3(0.,1.,0.)));
  CitySpot s=citySpot(o,d,r);
  // The first sweep has no bounced light yet. Start from a dim guess.
  vec3 around=cityDiffuse(s.p+s.n*vec3(1.7,1.1,1.7),s.n);
  if(job.w<.5)around=skyIrradiance(s.n)*.35;
  vec3 light=sunColor*max(dot(s.n,sun),0.)*s.sunlit+around;
  if(s.kind==${SURFACE.WATER})return waterGlow(d,light);
  float power=mains(s.p.xz+CITY_ORIGIN-s.n.xz*3.);
  // Street lamps light the pavement and the walls up to their own height.
  if(hour.x>0.)light+=vec3(.150,.104,.058)*(hour.x*power*exp(-max(0.,s.p.y-3.)*.2));
  if(s.kind<${SURFACE.TOWER})return s.paint*light;
  if(r.side==3)return .24*light;
  // Panes throw part of the sun and sky back into the street, blinds behind
  // them a little more.
  CityWall wall=cityWall(s.kind,s.paint);
  float open=1.-2.*wall.pier/wall.bay.x,glass=.25*(wall.head-wall.sill);
  return mix(wall.paint,mix(wall.panel,vec3(.08+1.05*wall.glass),glass),open)*light+(s.p.y<4.2?cityShops(power):mix(vec3(.004),vec3(.021,.0155,.0095)*power,hour.x));
}
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy);
  int strip=px.x/${JOB[0]};
  px&=ivec2(${JOB[0]-1},${JOB[1]-1});
  int layer=(px.y>>4)*8+(px.x>>4);
  ivec2 cell=ivec2(job.xy)*${GRID.block}+(px&15);
  float k=float(layer)+.5,gap=${f(LAYERS.a)}+${f(2*LAYERS.b)}*k;
  vec2 ground=cityPlace((vec2(cell)+.5)*${f(GRID.cell)});
  vec3 c=vec3(ground.x,${f(LAYERS.a)}*k+${f(LAYERS.b)}*k*k,ground.y);
  vec4 r=vec4(0.),g=vec4(0.),b=vec4(0.);
  if(findAir(c,gap)){
    int first=int(job.w)*${rays}+strip;
    for(int i=0;i<${rays};i+=${STRIPS}){
      vec3 d=direction(first+i),l=min(arriving(c,d),vec3(24.));
      vec4 basis=vec4(1.,d)*${f(STRIPS/rays)};
      r+=l.r*basis;g+=l.g*basis;b+=l.b*basis;
    }
  }else{
    // Deep inside a building: daylight from the windows and a few lamps.
    vec3 room=skyIrradiance(vec3(0.,1.,0.))*.05+vec3(.05,.041,.03);
    r.x=room.r;g.x=room.g;b.x=room.b;
  }
  ivec2 at=ivec2((layer&7)*${GRID.width},(layer>>3)*${GRID.depth})+cell;
  const ivec2 page=ivec2(0,${VOLUME_SIZE[1]/3});
  outR=mix(texelFetch(cityVolume,at,0),r,job.z);
  outG=mix(texelFetch(cityVolume,at+page,0),g,job.z);
  outB=mix(texelFetch(cityVolume,at+page*2,0),b,job.z);
}
`
// Moves finished blocks into the volume: one quad per layer and channel.
export const storeVertex=jobVertex+`
flat out int page;
flat out vec2 shift;
void main(){
  page=gl_InstanceID%3;
  int layer=gl_InstanceID/3%${GRID.layers},j=gl_InstanceID/${GRID.layers*3};
  vec2 tile=vec2(layer%8,layer/8),block=vec2(${f(GRID.block)});
  vec2 from=vec2(0.,j*${JOB[1]})+tile*block;
  vec2 to=tile*vec2(${f(GRID.width)},${f(GRID.depth)})+jobs[j].xy*block+vec2(0.,float(page)*${f(VOLUME_SIZE[1]/3)});
  shift=from-to;
  gl_Position=vec4((to+corner()*block)*2./vec2(${VOLUME_SIZE.map(f).join()})-1.,0.,1.);
  job=vec4(0.);
}
`
export const storeFragment=`
flat in int page;
flat in vec2 shift;
uniform sampler2D red,green,blue;
out vec4 color;
vec4 strip(ivec2 at){return page==0?texelFetch(red,at,0):page==1?texelFetch(green,at,0):texelFetch(blue,at,0);}
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy+shift);
  color=vec4(0.);
  for(int i=0;i<${STRIPS};i++)color+=strip(at+ivec2(i*${JOB[0]},0))*${f(1/STRIPS)};
}
`
