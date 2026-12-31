import {frameBlock,lightBlock,mathGLSL} from './glsl.js'
import {beamAirGLSL} from './light-beams.js'
import {shadowGLSL} from './shadows.js'
import {environmentGLSL,cityLightGLSL} from './modules.js'
import {hazeGLSL} from './volume-haze.js'
import {dustGLSL} from './dust.js'
import {DENSITY_RANGE} from './dust-shaders.js'
import {visorGLSL} from './visor.js'

// Built on first use, because modules.js may still be loading when this file
// is read: it exports this module as well.
const distanceGLSL=`
// Metres along the view axis for a depth buffer value. The sky is far away.
float linearDepth(float d){return d>=1.?9e4:proj[3][2]/(proj[2][2]+d*2.-1.);}
vec3 viewRay(vec2 st){vec2 p=st*2.-1.;return cross(upDir,rightDir)+rightDir*(p.x*tanX)+upDir*(p.y*tanY);}
`
// Half-size depth that alternates between the nearest and the farthest of
// four pixels, so both sides of every edge survive for the upsampling.
export const reduceShader=()=>frameBlock+distanceGLSL+`
uniform sampler2D depthMap;
out float color;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy),q=p*2,last=ivec2(screen.xy)-1;
  vec4 d=vec4(texelFetch(depthMap,min(q,last),0).r,texelFetch(depthMap,min(q+ivec2(1,0),last),0).r,
    texelFetch(depthMap,min(q+ivec2(0,1),last),0).r,texelFetch(depthMap,min(q+1,last),0).r);
  bool nearest=((p.x+p.y)&1)==0;
  float z=nearest?min(min(d.x,d.y),min(d.z,d.w)):max(max(d.x,d.y),max(d.z,d.w));
  color=linearDepth(z);
}
`
export const LAMPS=4
export const marchShader=({steps,shafts,relief})=>frameBlock+lightBlock+mathGLSL+beamAirGLSL+shadowGLSL+environmentGLSL+cityLightGLSL+hazeGLSL+dustGLSL+distanceGLSL+`
in vec2 uv;
layout(location=0) out vec4 scatter;  // light added by the air, share of the scene that shows through
layout(location=1) out float front;   // distance that represents this pixel when the camera moves
uniform sampler2D halfDepth;
uniform vec4 lampPlace[${LAMPS}],lampPower[${LAMPS}];
uniform int lamps;
const float RANGE=${DENSITY_RANGE.toFixed(1)};
const vec3 POWDER=vec3(.84,.775,.685),SOOT=vec3(.2,.185,.175);

// Entry and exit of the dust grid along the ray.
vec2 crossing(vec3 dir,float limit){
  vec3 inv=1./(dir+vec3(equal(dir,vec3(0.)))*1e-6);
  vec3 a=(dustCorner.xyz-eye)*inv,b=(dustCorner.xyz+dustSpan-eye)*inv,low=min(a,b),high=max(a,b);
  return vec2(max(max(low.x,low.y),max(low.z,0.)),min(min(high.x,high.y),min(high.z,limit)));
}
// However thick the cloud, whatever is within about 13 metres of the eye stays
// readable: more than half of its light gets through.
float roomToSee(float raw,float t){
  return min(raw,mix(.05,RANGE,smoothstep(12.,52.,t)))*smoothstep(.4,5.5,t);
}
float thickness(vec3 p,float near,float blur){
  vec3 place=dustPlace(p),bend;
  float lumps=dustLumps(p,place,blur,0.,bend);
  return dustCarve(textureLod(dustVolume,place+bend,0.).r,near,lumps);
}
// Weak on purpose: a beacon tints the dust around it and no more, while a
// blast, a hundred times stronger, still lights up the cloud from within.
vec3 lampLight(vec3 p,float density){
  vec3 sum=vec3(0.);
  for(int i=0;i<lamps;i++){
    vec3 d=lampPlace[i].xyz-p;
    float r2=dot(d,d),reach=lampPlace[i].w;
    if(r2>reach*reach)continue;
    sum+=lampPower[i].rgb*sq(1.-sq(r2/(reach*reach)))*exp(-min(density,.5)*.3*sqrt(r2))/(r2+3.);
  }
  return sum*.075;
}
// Marches the dust. Returns light and transmittance, and the mean distance.
vec4 marchDust(vec3 dir,float limit,float noise,out float mean){
  vec3 light=vec3(0.);
  float clear=1.,weight=0.;
  mean=limit;
  if(dustCorner.w<.5)return vec4(light,clear);
  vec2 span=crossing(dir,limit);
  if(span.x>=span.y)return vec4(light,clear);
  float c=dot(dir,sun),t=span.x+noise*(.9+.01*span.x),sum=0.;
  // The peak towards the sun, and two wider lobes for light that has bounced.
  vec3 lobes=vec3(forwardPeak(c,.62),forwardPeak(c,.28),.25);
  vec3 ambient=vec3(0.),cellSize=1./vec3(textureSize(dustVolume,0));
  int lit=0;
  for(int i=0;i<${steps};i++){
    if(t>=span.y||clear<.012)break;
    vec3 p=eye+dir*t,place=dustPlace(p),bend;
    float near=textureLod(dustNear,place,0.).r;
    if(near<.001){t+=6.5;continue;}
    if(textureLod(dustVolume,place,0.).r<.004){t+=1.6+.007*t;continue;}
    float ds=min(.75+.0085*t,span.y-t+.05),blur=clamp(log2(t*.0085),0.,3.);
    // Around the eye the lumps are thin enough to see through. There they
    // show as wisps, so the fog is never an even grey.
    float close=1.-smoothstep(9.,45.,t),lumps=dustLumps(p,place,blur,close,bend);
    // Half a cell of random offset, averaged over time, rounds off what is
    // left of the grid in old dust. Fresh clouds keep their firm edge.
    vec3 shake=(fract(noise+vec3(0.,.33,.67)+float(i)*vec3(.618,.755,.57))-.5)*cellSize;
    vec4 cell=textureLod(dustVolume,place+mix(bend+shake,bend*.3,smoothstep(.2,.45,near)),0.);
    float density=roomToSee(dustCarve(cell.r,near,lumps),t)*mix(1.,.45+1.1*lumps,close);
    if(density>.0008){
      if((lit&3)==0)ambient=cityIrradiance(p,vec3(0.,1.,0.))*.58+cityIrradiance(p,-dir)*.24;
      lit++;
      // Skylight loses its blue after many bounces between grains.
      float grey=dot(ambient,vec3(.3,.5,.2));
      vec3 around=mix(ambient,grey*vec3(1.1,1.,.86),.4+.5*(1.-cell.a));
      // Detail towards the sun gives every lump a bright and a dark side.
      float block=0.;
      ${relief>0?'block+=thickness(p+sun*.6,near,blur)*1.1;':''}
      ${relief>1?'block+=thickness(p+sun*2.2,near,blur)*2.4;':''}
      float deep=cell.b,shade=sunlightFast(p);
      float cave=mix(.34,1.,lumps);
      float direct=deep*deep*deep*deep*exp(-block)*cave,twice=deep*deep*exp(-block*.36)*cave,many=deep*exp(-block*.12);
      vec3 sunny=sunColor*shade*(direct*lobes.x*1.15+twice*lobes.y*1.35+many*lobes.z*.85);
      float open=mix(.32,1.,cell.a)*mix(.4,1.,lumps);
      vec3 powder=mix(POWDER,SOOT,cell.g),s=(sunny+around*open+lampLight(p,density))*powder;
      float pass=exp(-density*ds),part=clear*(1.-pass);
      light+=s*part;
      weight+=part;sum+=part*t;
      clear*=pass;
    }
    t+=ds;
  }
  if(clear<.012)clear=0.;
  if(weight>.0)mean=mix(limit,sum/weight,smoothstep(0.,.25,weight));
  return vec4(light,clear);
}
void main(){
  vec3 ray=viewRay(uv);
  float stretch=length(ray),limit=texelFetch(halfDepth,ivec2(gl_FragCoord.xy),0).r*stretch;
  vec3 dir=ray/stretch;
  float noise=ign(gl_FragCoord.xy,frameIndex),mean;
  vec4 dust=marchDust(dir,limit,noise,mean);

  // Haze in front of the scene, with the shadows of buildings and of the cloud.
  float reach=min(limit,HAZE_REACH),depth=hazeDepth(eye,eye+dir*reach),lit=0.,total=0.,behind=0.;
  for(int i=0;i<${shafts};i++){
    float a=float(i)/${shafts}.,b=float(i+1)/${shafts}.,t=reach*pow(mix(a,b,noise),1.55);
    vec3 p=eye+dir*t;
    float w=hazeAt(p.y)*(pow(b,1.55)-pow(a,1.55));
    float seen=t>mean?dust.a:1.;
    total+=w;behind+=w*seen;
    lit+=w*seen*sunlightFast(p)*dustShade(p).x;
  }
  float clear=exp(-depth),share=(1.-clear)/max(total,1e-9);
  vec3 air=hazeSky(dir)*share*behind+hazeSun(dir)*share*lit;
  if(lightCount.w>0)air+=beamAir(eye,dir,min(limit,mix(900.,mean,1.-dust.a)),noise);
  scatter=vec4(dust.rgb*mix(1.,clear,clamp(mean/reach,0.,1.))+air,dust.a*clear);
  front=min(mix(limit,mean,1.-dust.a),4e4);
}
`
// Blends with earlier frames. The march jitters every ray in a pattern that
// evens out over 3 x 3 pixels, so neighbours at the same depth are averaged
// first and what is left of the grain fades over time. Opaque clouds have
// little grain and keep their detail instead.
export const resolveShader=()=>frameBlock+distanceGLSL+`
in vec2 uv;
uniform sampler2D current,currentFront,history,halfDepth;
uniform float fresh;
out vec4 color;
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy),last=textureSize(current,0)-1;
  vec4 mean=vec4(0.),square=vec4(0.);
  float z=texelFetch(halfDepth,px,0).r,total=0.;
  for(int i=0;i<9;i++){
    ivec2 q=clamp(px+ivec2(i%3-1,i/3-1),ivec2(0),last);
    vec4 c=texelFetch(current,q,0);
    float w=1./(1.+60.*abs(texelFetch(halfDepth,q,0).r-z)/z);
    mean+=c*w;square+=c*c*w;total+=w;
  }
  mean/=total;
  vec4 spread=sqrt(max(square/total-mean*mean,0.)),now=mix(texelFetch(current,px,0),mean,smoothstep(0.,.35,mean.a));
  vec3 p=eye+normalize(viewRay(uv))*texelFetch(currentFront,px,0).r;
  vec4 q=prevViewProj*vec4(p,1.);
  vec2 st=q.xy/q.w*.5+.5;
  bool lost=fresh>.5||q.w<=0.||any(lessThan(st,vec2(0.)))||any(greaterThan(st,vec2(1.)));
  if(lost){color=mix(now,mean,.6);return;}
  vec4 old=textureLod(history,st,0.);
  old=clamp(old,mean-spread*1.6-.004,mean+spread*1.6+.004);
  color=mix(old,now,.09);
}
`
// Back to full size: the four nearest samples, weighted by how well their
// depth agrees with this pixel. Blended as light + scene * transmittance. The
// history before it never knows of the mask, so nothing trails when it comes on.
export const compositeShader=()=>frameBlock+distanceGLSL+visorGLSL+`
in vec2 uv;
uniform sampler2D depthMap,halfDepth,air;
out vec4 color;
void main(){
  float z=linearDepth(texelFetch(depthMap,ivec2(gl_FragCoord.xy),0).r);
  ivec2 last=textureSize(air,0)-1;
  vec2 q=gl_FragCoord.xy*.5-.5,f=fract(q);
  ivec2 b=ivec2(floor(q));
  vec4 sum=vec4(0.);
  float total=0.;
  for(int i=0;i<4;i++){
    ivec2 o=ivec2(i&1,i>>1),p=clamp(b+o,ivec2(0),last);
    float gap=abs(texelFetch(halfDepth,p,0).r-z)/z;
    vec2 side=mix(1.-f,f,vec2(o));
    float w=(side.x*side.y+.002)/(.015+gap);
    sum+=texelFetch(air,p,0)*w;total+=w;
  }
  color=mix(vec4(0.,0.,0.,1.),sum/total,airLeft(uv));
}
`
