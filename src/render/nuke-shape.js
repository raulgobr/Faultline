import {heatGLSL} from './particles-heat.js'

// The body of the great cloud as a density in space: a ball of fire that rolls
// up into a ring, the stem that it draws after it, the wall of dust at its foot
// and the front of the shock wave with what it raises. All lengths come from
// src/game/effects-reactor-plan.js, all folds from the noise cube of the smoke.
export const SLOTS=11
// How far the folds turn with the ring, in radians, and how fast new ones come up
// from within, as a share of their size.
export const SPIN=1.9,BOIL=.22

// Order of the numbers, for nuke.js. One row is one vec4. `damp` says how much of
// the thin white veils the air of the day allows.
export function packCloud(data,c,more){
  const {site,drift,front,frontMass,lamp,light,spark,gain,flash,damp}=more
  data.set([site.x,site.y,site.z,c.age, c.high,c.ring,c.tube,c.kelvin, drift.x,drift.z,more.beat,c.scale,
    c.crust,c.torn,c.stem,c.stemTop, c.climb,c.base,c.baseHigh,c.dust, front,frontMass,c.dome*damp,c.boil,
    lamp.x,lamp.y,lamp.z,lamp.r, light[0],light[1],light[2],gain, spark.x,spark.y,spark.z,spark.power,
    c.embers,c.haze,flash,c.veil*damp, more.warm[0],more.warm[1],more.warm[2],c.left])
  return data
}
export const nukeGLSL=`
uniform vec4 nuke[${SLOTS}];
// The same numbers with names, see readNuke().
vec3 site,firePlace,fireLight,sparkPlace,warmth;
vec2 drift;
float age,coreY,ringR,tubeR,kelvin,beat,grain,crust,torn,stemMass,stemTop,climb,baseR,baseY,dustMass,frontR,frontMass,domeMass,boil,
  fireR,gain,sparkle,embers,smog,flash,veil,rest;
void readNuke(){
  site=nuke[0].xyz;age=nuke[0].w;
  coreY=nuke[1].x;ringR=nuke[1].y;tubeR=nuke[1].z;kelvin=nuke[1].w;
  drift=nuke[2].xy;beat=nuke[2].z;grain=nuke[2].w;
  crust=nuke[3].x;torn=nuke[3].y;stemMass=nuke[3].z;stemTop=nuke[3].w;
  climb=nuke[4].x;baseR=nuke[4].y;baseY=nuke[4].z;dustMass=nuke[4].w;
  frontR=nuke[5].x;frontMass=nuke[5].y;domeMass=nuke[5].z;boil=nuke[5].w;
  firePlace=nuke[6].xyz;fireR=nuke[6].w;
  fireLight=nuke[7].xyz;gain=nuke[7].w;
  sparkPlace=nuke[8].xyz;sparkle=nuke[8].w;
  embers=nuke[9].x;smog=nuke[9].y;flash=nuke[9].z;veil=nuke[9].w;
  warmth=nuke[10].xyz;rest=nuke[10].w;
}
// Ground of the whole world, ten metres to a point: hills, flat land at 0, and
// water below -2. See nuke-ground.js.
uniform sampler2D groundMap;
uniform vec4 groundSpan;   // corner of the map in x and z, 1 / size in metres
float groundAt(vec2 xz){return textureLod(groundMap,(xz-groundSpan.xy)*groundSpan.zw,0.).r;}
float wetAt(vec2 xz){return textureLod(groundMap,(xz-groundSpan.xy)*groundSpan.zw,2.6).g;}

// The wind carries the head further than the foot.
vec2 leanAt(float y){float k=clamp(y/600.,0.,1.35);return drift*k*k;}
// Shadow of the head on all that lies below it. The lump frays its edge.
float headShade(vec3 p,float lump){
  float R=ringR+tubeR,above=coreY-p.y;
  if(sun.y<.05||above<0.)return 0.;
  vec2 q=p.xz+sun.xz*above/max(sun.y,.12)-site.xz-leanAt(coreY);
  return smoothstep(R*1.14,R*.74,length(q)+lump*R*.7)*smoothstep(0.,tubeR,above)*smoothstep(2.,9.,age)*(1.-torn)*rest;
}
`
export const nukeBodyGLSL=heatGLSL+nukeGLSL+`
uniform sampler3D noise;
struct Air{float dense;float hot;float crease;float lee;vec3 tone;};

float crownAway(vec3 q,float r){
  float up=smoothstep(0.,60.,ringR);
  return (length(vec2(r/(ringR+tubeR*.56),(q.y-coreY-tubeR*.3*up)/(tubeR*.78)))-1.)*tubeR*.78;
}
// Metres to the hull of the head, below zero inside: a ring and a crown that
// closes it from above. Without a radius the ring is a ball.
float headAway(vec3 q,float r){
  float ring=length(vec2(r-ringR,(q.y-coreY)*1.06))-tubeR,crown=crownAway(q,r),k=.24*tubeR,h=clamp(.5+.5*(crown-ring)/k,0.,1.);
  return mix(crown,ring,h)-k*h*(1.-h);
}
float stemWide(float y){
  float u=clamp(y/max(coreY,60.),0.,1.);
  return (30.+.13*ringR)*(1.+1.15*exp(-y/30.)+.25*exp(-y/110.))+ringR*.5*smoothstep(.5,1.02,u);
}
// Noise on matter that turns with the ring: up inside, out over the crown, down
// outside. The turning would wind the noise up, so two layouts take turns, and
// each starts afresh while the other one is seen.
vec4 rolled(vec3 q,float r,float lod,float fine){
  vec2 u=vec2(r-ringR,q.y-coreY),way=q.xz/max(r,.01);
  float far2=dot(u,u)/(tubeR*tubeR),total=0.,keep=smoothstep(0.,.5*(ringR+tubeR),r);
  vec4 sum=vec4(0.);
  for(int k=0;k<2;k++){
    float clock=beat+.5*float(k),part=fract(clock),w=1.-abs(2.*part-1.);
    if(w<.02)continue;
    float a=${SPIN}*(part-.5)/(.8+.5*far2),c=cos(a),s=sin(a);
    vec2 v=mix(u,vec2(c*u.x-s*u.y,s*u.x+c*u.y),keep);
    vec3 at=vec3(way.x*(ringR+v.x),v.y-boil*grain*${BOIL},way.y*(ringR+v.x))/grain+vec3(.37,.11,.73)*(float(k)*1.7+floor(clock)*.618);
    vec4 n=textureLod(noise,at,lod);
    if(fine>0.){
      vec4 m=textureLod(noise,at*3.17+(n.a-.5)*.35,lod+1.2);
      n.g=m.r*.62+m.g*.38;
      n.b=lod<1.9?textureLod(noise,at*8.9+(m.a-.5)*.5,lod+2.3).r:m.b;
    }
    sum+=(n-.5)*w;total+=w*w;
  }
  return sum/sqrt(max(total,1e-4))+.5;
}
// Folds of matter that is not wound up: large, middle, and small ones close by.
float bulk;   // the large ones alone, from the last call
float folds(vec3 at,float lod){
  vec4 n=textureLod(noise,at,lod),m=textureLod(noise,at*3.2+(n.a-.5)*.3,lod+1.1);
  float small=lod<1.9?textureLod(noise,at*9.3+(m.a-.5)*.4,lod+2.3).r:m.b,near=smoothstep(1.3,0.,lod)*.09;
  bulk=n.r;
  return n.r*(.56-near)+m.r*.28+small*(.16+near);
}
// How much a fold lies in the shade of the next one on the side of the lamp.
float leeOf(vec3 at,float lump,float lod){
  vec4 n=textureLod(noise,at,lod);
  float m=textureLod(noise,at*3.2+(n.a-.5)*.3,lod+1.1).r;
  return clamp((n.r*.60+m*.40-lump)*3.3+.10,0.,1.);
}
// What the front raises. It is thickest right behind it and settles again. Over
// water it is white spray.
float frontDense(vec3 p,vec2 from,float r,float ground,float lod,out float white){
  float behind=frontR-r,up=p.y-max(ground,-3.6);
  white=0.;
  if(behind<-6.||behind>300.||up<-3.||up>60.)return 0.;
  white=wetAt(p.xz);
  float high=mix(17.,11.,white)*(.45+.9*frontMass)*smoothstep(-6.,34.,behind)*(1.+behind*.0042);
  if(up>high*1.9)return 0.;
  vec2 way=from/max(r,1.);
  // The dust starts where it lay and is dragged along behind the wave.
  float slip=behind*.24;
  vec3 s=vec3(p.x-way.x*slip,up*1.25+behind*.10,p.z-way.y*slip);
  float lump=folds(s*.0135,lod),body=1.-up/high;
  float d=clamp((body+(lump-.62)*1.75)*2.4,0.,1.);
  return d*frontMass*mix(.055,.034,white)*exp(-max(behind,0.)/mix(95.,60.,white));
}
`
