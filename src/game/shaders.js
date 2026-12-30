import {facades} from './facades.js'
import {streets, markings} from './streets.js'
import {water} from './water.js'
import {skyline} from './skyline.js'
import {planting, turf} from './planting.js'
import {vehicleFinish} from './vehicle-finish.js'
import {atmosphere} from './atmosphere.js'
import {harborReflection} from './harbor.js'
import {offscreenReflection} from './reflected-city.js'

const header = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
`

const sceneUniforms = `
uniform mat4 vp, shadowVP, invVP;
uniform vec3 eye, sun, rightDir, upDir;
uniform vec4 flash[4], beacons[3], scars[8], climate;
uniform vec2 size;
uniform float time, slow, shadowTexel, device,quality;
uniform sampler2D sky, asphalt, glassMap, leaves, smoke, labels, interiors, stores, brick, concrete;
uniform sampler2DShadow shadow;
`
const varying = `
vec3 w;
T vec3 n;
T vec3 local;
T vec3 face;
T vec2 uv;
flat T vec4 tint;
flat T float id;
flat T float seed;
flat T vec3 paneAxis;
`

export const vertex = header+sceneUniforms+'out '+varying.replaceAll('T ','out ')+`
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 st;
layout(location=3) in vec4 center;
layout(location=4) in vec4 dimensions;
layout(location=5) in vec4 rotation;
layout(location=6) in vec4 pigment;
vec3 transform(vec3 p){
  return p+2.*cross(rotation.xyz,cross(rotation.xyz,p)+rotation.w*p);
}
void main() {
  id=dimensions.w;
  seed=center.w;
  tint=pigment;
  local=position*dimensions.xyz;
  if(pigment.a< -30000.){
    float stop=pigment.a< -30001.5?111.+quality*40.:64.+quality*28.;
    float fade=smoothstep(stop*.708,stop,length(center.xyz-eye));
    // Fade thin dimensions first, keeping a rail attached at both ends.
    float longest=max(max(dimensions.x,dimensions.y),dimensions.z);
    vec3 axis=dimensions.x==longest?vec3(1.,0.,0.):dimensions.y==longest?vec3(0.,1.,0.):vec3(0.,0.,1.);
    local*=mix(vec3(1.),axis,fade);
    tint.a=1.;
  }
  w=center.xyz+transform(local);
  n=transform(normal);
  if(id==20.&&seed>0.){
    // Two signed six-bit corner offsets per end, in units of 1/32 m.
    // Smoothly return to the undeformed centreline and door sills.
    uint pair=uint(seed);
    if(position.z>0.)pair>>=12u;
    float left=(float(pair&63u)-32.)/32.;
    float right=(float((pair>>6u)&63u)-32.)/32.;
    float x=clamp(position.x*2.35,-1.,1.);
    float u=clamp((abs(position.z)-.145)/.355,0.,1.);
    float weight=u*u*(3.-2.*u);
    float curve=.5*(left+right),tilt=.5*(right-left);
    float shift=x*(tilt+x*curve);
    local.z+=weight*shift;
    w=center.xyz+transform(local);
    // Transform the normals by the same bend so reflections crease
    // across a buckled fender instead of sliding across a flat plane.
    float slope=weight*(tilt+2.*x*curve)*2.35/dimensions.x;
    float stretch=max(.27,1.+shift*sign(position.z)*6.*u*(1.-u)/(.355*dimensions.z));
    n=transform(vec3(normal.x*stretch-normal.z*slope,normal.y*stretch,normal.z));
  }
  face=normal;
  uv=st;
  paneAxis=vec3(0.);
  if(id==39.){
    local=dimensions.xyz*position.x+rotation.xyz*position.z;
    w=center.xyz+local;
    n=normalize(cross(dimensions.xyz,rotation.xyz));
    face=n;
    float pair=position.x>.5?pigment.g:position.z>.5?pigment.b:pigment.r;
    vec2 slope=(vec2(floor(pair/256.),mod(pair,256.))-128.)/32.;
    n=mix(n,normalize(vec3(slope.x,1.,slope.y)),.83);
    tint.rgb=vec3(.515,.418,.32);
    uv.x=dot(vec3(1.-position.x-position.z,position.x,position.z),vec3(center.w,rotation.w,pigment.a));
  }
  if(id>=10. && id<=15.){
    uv*=max(vec2(1.),floor(dimensions.xy/vec2(5.2,4.)+.5));
    paneAxis=transform(vec3(1.,0.,0.));
  }
  if(id==9.){
    // Depth is relative to cluster width. Keep the same silhouette for
    // the software renderer, which reads the first cluster as a sprite.
    local.z*=dimensions.x;
    float phase=time*1.58+center.x*.37+center.z*.27;
    float sway=sin(phase)+.27*sin(2.07*phase+seed+w.y);
    float ruffle=sin(seed*6.37+dot(st,vec2(8.15,10.43)));
    local+=normal*(.025*dimensions.x*ruffle);
    w=center.xyz+transform(local);
    w.xz+=vec2(.073,.035)*sway*(.24+.76*st.y*st.y);
    if(seed>2.)uv.x=1.-uv.x;
  }
  if (id>=40.) {
    n=rotation.xyz;
    float a=seed;
    vec2 d=mat2(cos(a),sin(a),-sin(a),cos(a))*local.xy;
    w=center.xyz+rightDir*d.x+upDir*d.y;
  }
  gl_Position=vp*vec4(w,1.);
  if(device>.5)gl_Position.z=mix(-gl_Position.w,gl_Position.z,.032);
}
`
const inputs='in '+varying.replaceAll('T ','in ')
// Fixed in screen space so every overlapping layer of an expiring
// pedestrian leaves the same holes without a separate transparency pass.
const coverageTest=`
  if(tint.a>0. && tint.a<1. && (id==37. || id==0. || id==6. || id==8.) &&
     fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>tint.a)discard;
`
export const depth = header+sceneUniforms+inputs+`
void main(){
  ${coverageTest}
  if(id==9. && texture(leaves,uv).a<.45)discard;
  if(id==4. || id==5. || id==18. || id==7.)discard;
}
`
export const quad = header+`
out vec2 uv;
void main(){
  uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
  gl_Position=vec4(uv*2.-1.,1.,1.);
}
`

export const horizon=header+sceneUniforms+atmosphere+`
in vec2 uv;
layout(location=0) out vec4 outColor;
layout(location=1) out vec4 normalData;
void main(){
  vec4 wp=invVP*vec4(uv*2.-1.,1.,1.);
  vec3 d=normalize(wp.xyz/wp.w-eye);
  vec3 col=skyColor(d);
  outColor=vec4(filmLight(col),1.);
  normalData=vec4(0.);
}
`

// RGB555 leaves 17 bits for a unique room number and its distance fade.
// The nearest actor is depth tested before the facade pass. The glass,
// frames and blinds then occlude it without a sorted transparency pass.
export const rooms=header+sceneUniforms+inputs+`
out vec4 color;
void main(){
  vec3 N=normalize(n),V=normalize(eye-w);
  vec3 lamp=normalize(vec3(.32,.85,.37));
  float l=.56+.47*max(dot(N,lamp),0.);
  float rim=pow(1.-abs(dot(N,V)),3.);
  vec3 c=tint.rgb*(l*vec3(1.,.945,.902))+.106*rim*vec3(1.,.823,.653);
  c*=.81+.19*smoothstep(0.,.52,mod(w.y-.219,4.));
  uint room=uint(tint.a+.5);
  uvec3 low=uvec3((room>>8u)&7u,(room>>11u)&7u,uint(seed*7.+.5));
  uvec3 rgb=uvec3(clamp(c,0.,1.)*31.+.5)*8u+low;
  color=vec4(vec3(rgb),float(room&255u))/255.;
}
`

const cutSurface=`
uniform highp sampler2D excavationMap;
uniform float excavation;
float brokenEdge(vec2 p){
  return .005+.24*textureLod(asphalt,p*.49,1.).r;
}
bool dugOut(){
  if(excavation<.5||w.y>1.34||abs(w.x)>=256.||w.z< -768.||w.z>=256.)return false;
  ivec2 i=ivec2(floor(w.xz)+vec2(256.,768.));
  vec3 flags=texelFetch(excavationMap,i,0).rgb;
  vec2 p=fract(w.xz);
  float s=p.x+p.y;
  if((s>1.?flags.g:flags.r)<.5)return false;
  if(w.y<-.01)return true;
  float x=texelFetch(excavationMap,i+ivec2(1,0),0).b;
  float z=texelFetch(excavationMap,i+ivec2(0,1),0).b;
  float m=s<=1.?flags.b*(1.-s)+x*p.x+z*p.y:
    texelFetch(excavationMap,i+ivec2(1,1),0).b*(s-1.)+x*(1.-p.y)+z*(1.-p.x);
  return m>brokenEdge(w.xz);
}
`
export const pavement=header+sceneUniforms+inputs+cutSurface+`
layout(location=0) out vec4 color;
layout(location=1) out vec4 normalData;
void main(){
  if(dugOut())discard;
  vec2 p=abs(2.*uv-1.);
  float intensity=1.-smoothstep(.0,1.,length(p));
  if(id==34.){
    vec2 d=max(vec2(0.),p-vec2(.441,.591));
    intensity=1.-smoothstep(0.,1.,length(d*vec2(1.82,2.47)));
  }
  if(id==36.){
    float cone=1.-smoothstep(.0,.21+.84*uv.y,p.x);
    intensity=cone*smoothstep(.03,.24,uv.y)*(1.-smoothstep(.21,1.,uv.y));
  }
  if(id==38.){
    // Width at the threshold comes from the two glass doors. Penumbrae
    // spread outward from the jambs and the centre mullion.
    float width=1.-smoothstep(.22+.291*uv.y,1.-.33*uv.y,p.x);
    float jamb=smoothstep(.0,.188-.157*uv.y,p.x);
    intensity=width*smoothstep(.01,.82,uv.y)*(.58+.42*jamb);
    intensity+=.24*(1.-smoothstep(.18,.95,p.x))*smoothstep(.0,.23,uv.y)*(1.-smoothstep(.46,.79,uv.y));
  }
  if(id==36.||tint.r>.5){
    float rough=texture(asphalt,w.xz*.19).r;
    intensity*=(.62+.77*rough)*(.22+.89*climate.x+.72*climate.y);
  }
  color=vec4(tint.rgb,tint.a*intensity);
  normalData=vec4(0.);
}
`
export const surface = header+sceneUniforms+inputs+atmosphere+cutSurface+`
uniform highp sampler2D officeView;
uniform sampler2DShadow nearShadow, flashDepth, shoreShadow;
uniform sampler2D historyMap;
uniform vec4 ripples[8];
uniform float dustActive;
uniform mat4 nearVP, shoreVP;
uniform float nearTexel, flashTexel;
uniform sampler2D turbulence;
layout(location=0) out vec4 color;
layout(location=1) out vec4 normalData;
float noise21(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1213,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise2(vec2 uv){return texture(asphalt,uv).r;}
float sunSample(sampler2DShadow map,vec3 p,float texel){
  vec2 h=vec2(texel*.66,0.);
  return .25*(texture(map,p+h.xyy)+texture(map,p-h.xyy)+texture(map,p+h.yxy)+texture(map,p-h.yxy));
}
float sunLight(vec3 N) {
  if(device>.5)return 1.;
  if(id==5.){
    vec3 proj=(shoreVP*vec4(w+N*1.35,1.)).xyz*.5+.5;
    if(any(greaterThan(abs(proj-.5),vec3(.499))))return 1.;
    proj.z-=.00018;
    return texture(shoreShadow,proj);
  }
  vec3 close=(nearVP*vec4(w+N*.026,1.)).xyz*.5+.5;
  float blend=smoothstep(.395,.49,max(abs(close.x-.5),abs(close.y-.5)));
  close.z-=.000041;
  float local=1.;
  if(blend<1.)local=sunSample(nearShadow,close,nearTexel);
  if(blend<=0.)return local;
  vec3 proj=(shadowVP*vec4(w+N*.09,1.)).xyz*.5+.5;
  proj.z-=.00024;
  float farSun=any(greaterThan(abs(proj.xy-.5),vec2(.499)))||proj.z>1.?
     1.:sunSample(shadow,proj,shadowTexel);
  return mix(local,farSun,blend);
}
float flashVisibility(vec3 d){
  // Match FlashViews. Keep bilinear taps inside the selected atlas tile.
  vec3 a=abs(d);
  vec2 uv,cell;
  float radius;
  if(a.x>=max(a.y,a.z)){
    radius=a.x;
    uv=vec2(d.x>0.?-d.z:d.z,-d.y);
    cell=vec2(d.x>0.?0.:1.,0.);
  }else if(a.y>=a.z){
    radius=a.y;
    uv=vec2(d.x,d.y>0.?d.z:-d.z);
    cell=d.y>0.?vec2(2.,0.):vec2(0.,1.);
  }else{
    radius=a.z;
    uv=vec2(d.z>0.?d.x:-d.x,-d.y);
    cell=vec2(d.z>0.?1.:2.,1.);
  }
  if(radius<.36)return 1.;
  vec2 q=clamp(uv*(.5/radius)+.5,.57*flashTexel,1.-.57*flashTexel);
  float z=max(.19,radius-.16-.005*radius);
  float depth=(132.-132.*.19/z)/(132.-.19);
  return .049+.951*texture(flashDepth,vec3((q+cell)/vec2(3.,2.),depth));
}
vec2 localHistory(){
  return (w.xz+vec2(0.,w.z< -349.?600.:0.))/512.+.5;
}
vec2 bankHistory(vec2 loc){
  return vec2(loc.x,(loc.y+(w.z< -349.?1.:0.))*.5);
}
vec2 powderSlice(vec2 loc,float layer){
  vec2 slice=vec2(mod(layer,4.),floor(layer*.25));
  return textureLod(historyMap,bankHistory((slice+clamp(loc,.004,.996))*.25),0.).ba;
}
float residue(vec3 normal){
  vec2 ground=localHistory();
  if(max(abs(ground.x-.5),abs(ground.y-.5))>.48)return 0.;
  if(w.y<3.1&&normal.y>.45)return textureLod(historyMap,bankHistory(ground),0.).g*normal.y;
  float l=clamp((w.y-2.)*.125,0.,15.);
  vec2 high=ground+normal.xz*.002;
  vec2 field=mix(powderSlice(high,floor(l)),powderSlice(high,ceil(l)),fract(l));
  if(field.x<.006)return 0.;
  float angle=(field.y-.5)*6.283185;
  float facing=clamp(-dot(normal.xz,vec2(cos(angle),sin(angle))),0.,1.);
  return field.x*clamp(.19+normal.y*.84+facing*.68,0.,1.);
}
float lineAA(float d,float wide,float aa){
  return 1.-smoothstep(wide-aa,wide+aa,d);
}
vec3 environment(vec3 reflected, vec3 point, float rough) {
  vec2 u=sphereUV(reflected);
  vec2 cityUV=vec2(u.x*1.72+point.x*.0012+point.z*.0015, .28+reflected.y*.94+point.y*.0033);
  // Planar glass is slightly bowed between mullions. A second panorama
  // represents the buildings too far to resolve in the street reflection.
  vec3 city=textureLod(glassMap,vec2(cityUV.x,clamp(abs(cityUV.y)+.018,.02,.97)),rough).rgb;
  // Keep the sunset only in the evening pass, even on vertical glass.
  float brightness=dot(city,vec3(.32,.57,.11));
  float warmth=smoothstep(.015,.39,city.r-city.b);
  vec3 neutral=mix(city,vec3(brightness),.31+.69*warmth);
  vec3 day=neutral*vec3(1.04,1.118,1.192)+vec3(.019,.046,.078)*smoothstep(.2,.8,cityUV.y);
  vec3 clouds=mix(neutral,vec3(brightness),.55)*vec3(.874,.951,1.035);
  city=mix(mix(day,clouds,climate.y),city*vec3(1.05,.966,.891),climate.x);
  city=mix(vec3(.078,.103,.124),city,.24+.76*smoothstep(-.29,.17,cityUV.y));
  float horizon=smoothstep(.67,1.,cityUV.y);
  if(horizon<=0.)return city;
  return mix(city,panorama(reflected,rough),horizon);
}
float reflectivity=0.;
vec3 reflectNormal;
vec4 occupant(){
  uvec4 data=uvec4(texelFetch(officeView,ivec2(gl_FragCoord.xy),0)*255.+.5);
  uint roomNumber=data.a+((data.r&7u)<<8u)+((data.g&7u)<<11u);
  float weight=roomNumber==uint(tint.a+.5)?float(data.b&7u)/7.:0.;
  return vec4(vec3(data.rgb>>3u)/31.,weight);
}
vec3 roomImage(bool lobby,vec2 atlas,vec2 uv,float lod){
  vec2 p=(atlas+clamp(uv,.022,.978))/3.;
  return lobby?textureLod(stores,p,lod).rgb:textureLod(interiors,p,lod).rgb;
}
// Trace the view from the glass into a 5.2 m bay. Desks and people
// already have world-space depth in officeView. Their feet and the
// rendered carpet both start just above the supporting floor.
vec3 roomSurfaces(vec2 front,vec3 ray,vec2 atlas,float layoutTurn,float suite,
                   float motif,float lit,float lod,bool lobby,bool masonry){
  vec3 start=vec3(front,0.);
  // The perpendicular corner window looks into the SAME volume. Turn
  // both the aperture and direction into the front window's coordinates.
  if(layoutTurn==2.){
    start.xz=vec2(1.,front.x);
    ray.xz=vec2(-ray.z,ray.x);
  }else if(layoutTurn==3.){
    start.xz=vec2(0.,1.-front.x);
    ray.xz=vec2(ray.z,-ray.x);
  }
  vec3 edge=mix(vec3(0.,.003,0.),vec3(1.,.94,1.),step(vec3(0.),ray));
  vec3 travel=abs(edge-start)/max(abs(ray),vec3(.00001));
  float d=min(min(travel.x,travel.y),travel.z);
  vec3 p=clamp(start+ray*d,0.,1.);
  vec2 lamp=vec2(.195+.61*motif,.25+.54*suite);
  float pool=1./(1.+23.*dot(p.xz-lamp,p.xz-lamp));
  float wallY=clamp(p.y/.94,0.,1.);
  vec2 inside=min(p.xz,1.-p.xz);
  float contact=smoothstep(.0,.132,min(inside.x,inside.y));
  vec3 lampTone=mix(vec3(1.,.836,.64),vec3(.902,.967,1.),motif*.77);
  vec3 c;
  if(travel.y<=min(travel.x,travel.z)){
    if(ray.y<0.){
      vec2 tile=p.xz*vec2(11.,6.);
      if(masonry)tile*=vec2(1.34,.5);
      float grain=noise21(floor(tile));
      vec2 joint=abs(fract(tile)-.5);
      float gap=smoothstep(.476,.50,max(joint.x,joint.y));
      c=mix(vec3(.246,.219,.183),vec3(.298,.303,.305),lobby?.75:suite);
      c*=.77+grain*.141+.173*contact-.19*gap;
      c+=lampTone*pool*(.057+.122*lit);
      c+=vec3(.057,.066,.074)*pow(1.-p.z,3.);
    }else{
      vec2 grid=abs(fract(p.xz*6.)-.5);
      float seam=smoothstep(.482,.5,max(grid.x,grid.y));
      vec2 span=abs(p.xz-lamp);
      float light=1.-smoothstep(.0,.013,max(span.x-.126,span.y-.037));
      c=vec3(.344,.34,.324)*(.79+.21*contact-.142*seam);
      c+=lampTone*(lit*(pool*.43+light*.92)+light*.143);
    }
  }else if(travel.z<travel.x&&ray.z>0.){
    // Fit the photograph to the rear wall. Address-specific cabinetry,
    // lamp placement and finish change independently of the blinds.
    float along=mix(p.x,1.-p.x,step(.49,motif));
    along=(along-.5)*(.807+.17*suite)+.5+(motif-.5)*.135;
    c=roomImage(lobby,atlas,vec2(along,wallY*.876+.055),lod);
    c*=.804+.196*smoothstep(.0,.11,inside.x);
    c*=mix(vec3(1.04,.97,.94),vec3(.907,1.,1.069),suite);
  }else{
    // A return wall is a separate surface with a skirting board,
    // sconce or panel, reveal and reflected light along the ceiling.
    float along=travel.z<travel.x?p.x:p.z;
    if(p.x<.5)along=1.-along;
    vec2 inset=abs(vec2(along-.261-.47*motif,wallY-.54));
    float frame=max(inset.x-.164,inset.y-.145);
    c=mix(vec3(.322,.29,.26),vec3(.421,.421,.39),suite);
    c*=.63+.22*wallY+.22*(1.-p.z);
    c*=.69+.31*smoothstep(.0,.09,min(along,1.-along));
    c+=lampTone*lit*(.135*pool+.106*pow(wallY,10.));
    if(frame<.005){
      vec3 panel=roomImage(false,mod(atlas+vec2(1.,2.),3.),vec2(along+.03,wallY),lod+1.6);
      c=mix(c,vec3(.147,.13,.106),1.-smoothstep(.0,.005,frame));
      c=mix(c,panel*.67,1.-smoothstep(-.018,-.012,frame));
    }
    c*=.41+.59*smoothstep(.02,.036,wallY);
  }
  return c;
}
${facades}
${harborReflection}
void main() {
  ${coverageTest}
  if(dugOut())discard;
  vec3 base=tint.rgb,N=normalize(n),V=normalize(eye-w),R=reflect(-V,N);
  reflectNormal=N;
  float dist=length(eye-w);
  float h=smoothstep(-6.,72.,w.y);
  float shadowFactor=sunLight(N);
  float NoL=max(0.,dot(N,sun));
  float up=N.y*.5+.5;
  float spec=max(dot(R,sun),0.);
  vec3 warmth=sunTint();
  vec3 down=mix(vec3(.345,.336,.323),vec3(.317,.286,.269),climate.x);
  vec3 zenith=mix(vec3(.695,.8,.93),vec3(.618,.728,.866),climate.x);
  zenith=mix(zenith,vec3(.948,.993,1.054),climate.y);
  float ambient=.773+.227*h;
  vec3 skylight=mix(down,zenith,up)*ambient;
  float beam=NoL*shadowFactor*climate.w;
  vec3 diffuse=sqrt(skylight*skylight+warmth*warmth*beam*1.77);
  vec3 c=base*diffuse;
  // Moving concrete keeps its grain as the parent turns through sunlight.
  bool torn=id==17.||((id==1.||id==16.)&&seed>=1024.);
  vec3 materialPoint=torn?local:w;
  vec2 plane=abs(face.y)>.5?materialPoint.xz:abs(face.z)>.5?materialPoint.xy:materialPoint.zy;
  if(torn)plane+=vec2(dot(base,vec3(19.,11.,7.)),dot(base,vec3(5.,3.,41.)));
  float grain=texture(asphalt,plane*.114).r-.352;
  if(id==39.){
    // Exposed aggregate, a seam of fractured asphalt and darker soil
    // follow elevation. Strata bend with the local profile of the cut.
    if(uv.x<=brokenEdge(w.xz)*.27&&w.y>=0.)discard;
    vec2 sampleAt=w.xz+vec2(.55,.79)*w.y;
    vec3 chips=texture(concrete,sampleAt*.48).rgb;
    float stone=dot(chips,vec3(.31,.53,.16));
    float grit=texture(asphalt,sampleAt*.71).r-.4;
    float clump=noise2(sampleAt*.65+stone*.8);
    float shale=noise2(sampleAt*3.1+vec2(.34,.52)*clump);
    float sand=textureLod(concrete,sampleAt*.069,.72).r;
    float layer=w.y+1.04*grain+.62*(stone-.42)+.83*(clump-.5);
    float exposed=smoothstep(-1.6,-.36,layer);
    vec3 clay=mix(base,vec3(.36,.243,.168),.46*clump);
    vec3 gravel=mix(vec3(.39,.322,.25),vec3(.45,.418,.396),stone);
    float dark=smoothstep(-.53,.1,layer);
    c=mix(clay,gravel,exposed);
    c=mix(c,vec3(.191,.18,.17),.7*dark);
    float bed=smoothstep(.57,.84,noise2(vec2(layer*2.,dot(w.xz,vec2(.14,.28)))));
    c*=clamp(1.04+1.18*grit+1.22*(stone-.44)+.36*grain+.30*(clump-.49)-.17*bed,.42,1.56);
    c*=clamp(.97+.87*(sand-.52)+.51*(shale-.43),.48,1.42);
    c*=mix(.49,1.,smoothstep(-10.,.15,w.y))*(diffuse+vec3(.079,.058,.046));
    c+=warmth*shadowFactor*climate.w*.051*pow(spec,14.);
  }else if(id>=10. && id<=15.){
    c=windowMaterial(V,N,diffuse,base,R,shadowFactor);
${streets}
${water}
${skyline}
  }else if(id==37.){
    // Skin and matte fabrics pick up soft window light and warm pavement
    // bounce in the street canyon. Details stay in garment coordinates.
    float rim=1.-abs(dot(N,V));
    float grazing=rim*rim;
    float skyFill=smoothstep(-.82,.94,N.y);
    vec3 fill=mix(vec3(.48,.427,.416),vec3(.817,.879,.94),skyFill);
    vec3 wrap=warmth*shadowFactor*climate.w*(.74*NoL+.19*max(0.,dot(N,sun)+.39));
    c=base*(fill+wrap);
    if(seed==1.){
      float scatter=clamp(.5+.5*dot(N,sun),0.,1.);
      c*=vec3(1.05,.966,.947);
      c+=base*vec3(.158,.088,.054)*scatter+vec3(.057,.044,.036)*grazing;
      c+=.080*warmth*climate.w*pow(spec,29.)*shadowFactor;
    }else if(seed==2.){
      float strand=noise2(uv*vec2(79.,5.));
      c*=.81+.34*strand;
      c+=vec3(.072,.066,.059)*pow(rim,.96)*(.43+.61*skyFill);
    }else if(seed>=3.&&seed<=5.){
      float edge=abs(fract(uv.x*2.)-.5);
      float stitch=smoothstep(.467,.498,edge);
      float fold=sin(uv.y*34.+sin(uv.x*15.)*2.+seed);
      float fiber=noise2(uv*vec2(68.,92.))-.5;
      float fabric=1.+fiber*.082+.033*fold-.097*stitch;
      if(seed==3.)fabric-=.122*(1.-smoothstep(.0,.053,abs(uv.y-.102)));
      if(seed==5.)fabric*=.49+.51*smoothstep(.0,.31,uv.y);
      c=c*fabric+vec3(.046,.052,.065)*grazing;
    }
    float contact=smoothstep(.22,.62,w.y);
    c*=.87+.13*contact;
  }else if(id==28.){
    c*=(.55+texture(brick,plane*.24).rgb*1.47);
  }else if(id==30.){
    vec2 bay=fract(plane/vec2(1.38,3.54));
    vec2 gap=min(bay,1.-bay);
    float pane=smoothstep(.204,.226,gap.x)*smoothstep(.095,.12,gap.y);
    float edge=1.-smoothstep(.06,.13,gap.x);
    vec3 detail=environment(R,w,1.5)*vec3(.323,.43,.48);
    c=mix(c*(1.+grain*.63+edge*.18),detail,pane);
    reflectivity=.23*pane;
  }else if(id==32.){
    float plank=abs(fract((w.x+w.z)*5.8)-.5);
    c*=.68+noise2(plane*vec2(1.14,.20))*.95;
    c*=.65+.35*smoothstep(.008,.04,plank);
${turf}
  }else if(id==29.) {
    float letter=texture(labels,vec2(uv.x,(uv.y+seed)/float(textureSize(labels,0).y/32))).r;
    if(face.z<.95||letter<.21)discard;
    c=base*min(1.23,letter*1.52);
  }else if(id==7.) {
    c=base*(1.025+.168*max(dot(N,V),0.));
    if(w.y>1.8&&seed<60.&&base.g>.41){
      // Daylight on the diffusers of shop lights and lamps.
      c=mix(c*vec3(.69,.76,.82),c,.12+.88*climate.x+.55*climate.y);
    }
    if(seed>=60.){
      vec2 lens=local.xz/.129;
      float r=length(lens);
      float diode=1.-smoothstep(.15,.43,length(fract(lens*8.)-.5));
      c*=.93+.37*diode*(1.-smoothstep(.07,.24,fwidth(r)));
      c*=1.-.81*smoothstep(.86,1.,r);
      c+=vec3(.29,.2,.14)*pow(max(0.,1.-r),2.);
    }
${planting}
${markings}
${vehicleFinish}
    if(device>.5){
      // The weapon pass uses camera-space vertices. Rotate the light and
      // reflection basis back into the same world as the visible sunset.
      mat3 toWorld=mat3(rightDir,upDir,cross(rightDir,upDir));
      vec3 wn=toWorld*N,wv=toWorld*V;
      vec3 cameraPos=invVP[2].xyz/min(-.0001,invVP[2].w);
      bool turned=seed>=8., rubber=id==24.;
      float finishID=mod(seed,8.);
      float metal=rubber||id==26.?0.:finishID==1.?.84:finishID==2.?.055:.41;
      float rough=rubber?.81:finishID==1.?.345:finishID==2.?.566:.51;
      vec3 axes=abs(normalize(face));
      vec2 coords=axes.y>.72?local.zx:axes.x>.72?local.zy:local.xy;
      if(turned&&axes.y<.72)coords=vec2(uv.x*.48,local.y);
      float grainFine=noise2(coords*4.18+.26)-.365;
      float brush=texture(asphalt,coords*vec2(.76,19.7)+.62).g-.37;
      rough=clamp(rough+grainFine*.29+brush*.27,.26,.88);
      vec2 border=min(uv,1.-uv);
      float edge=turned?border.y:min(border.x,border.y);
      float bevel=turned?0.:smoothstep(.012,.205,1.-max(axes.x,max(axes.y,axes.z)));
      float wear=bevel*smoothstep(.04,.22,grainFine+.43*brush)*(rubber?.02:.38);
      vec3 coat=mix(base,vec3(.63,.626,.597),wear);
      if(id==26.){
        float band=uv.x*5.+uv.y*.69;
        float stripe=lineAA(abs(fract(band)-.5),.248,max(.005,fwidth(band)*.56));
        coat=mix(vec3(.091,.099,.098),base,stripe);
      }
      vec3 albedo=coat*coat*(1.+grainFine*.45+brush*.235);
      vec3 probe=environment(toWorld*R,cameraPos,1.35+rough*5.7);
      float nv=max(.035,dot(N,V)),nl=max(0.,dot(wn,sun))*climate.w;
      vec3 halfway=normalize(sun+wv);
      float nh=clamp(dot(wn,halfway),0.,1.);
      float vh=clamp(dot(wv,halfway),0.,1.);
      // Roughness drives both GGX highlight width and panorama blur.
      float a2=rough*rough*rough*rough;
      float den=1.+nh*nh*(a2-1.);
      float k=.125*(rough+1.)*(rough+1.);
      float dg=.25*a2/(pi*den*den*mix(nv,1.,k)*mix(nl,1.,k));
      vec3 f0=mix(vec3(rubber?.019:.042),albedo,metal);
      vec3 directF=mix(f0,vec3(1.),pow(1.-vh,5.));
      vec3 skyF=mix(f0,vec3(1.-rough*.62),fresnel);
      vec3 hemi=mix(vec3(.224,.219,.208),vec3(.681,.77,.886),.5+.5*wn.y);
      vec3 radiance=albedo*(1.-metal*.76)*(hemi+warmth*nl);
      radiance+=warmth*directF*dg*nl*1.72+probe*probe*skyF*(1.32-.57*rough);
      float contact=.68+.32*smoothstep(.0,.082,edge);
      float cavity=.69+.31*smoothstep(-.36,-.14,w.y);
      radiance*=cavity*contact;
      radiance+=bevel*(rubber?.004:.037)*(.28+.72*nl);
      // The device bypasses the city tone curve. Roll off only the bright
      // specular peaks, keeping matte rubber and painted panels distinct.
      c=sqrt(max(vec3(0.),radiance/(1.+.84*radiance)));
      if(finishID==3.&&id==23.)c+=vec3(.415,.077,.012)*smoothstep(.04,.72,base.r-base.g);
      if(id==25.){
        // Smoked covers on the charge gauge, rail lamps and coil gaps.
        float lens=smoothstep(.028,.18,seed==3.?border.y:edge);
        float power=seed==3.?.52:seed==2.?.875:.78;
        c=base*power*(.35+.65*lens)+probe*(.069+.16*fresnel);
      }
    }
  }
  if(device<.5){
    if(w.y<.34 && (id==2.||id==3.||id==18.||id==33.)){
      vec2 parcel=localHistory();
      float soot=any(greaterThan(abs(parcel-.5),vec2(.495)))?0.:
        textureLod(historyMap,bankHistory(parcel),0.).r*clamp(.89+grain*.58,.56,1.08);
      for(int i=0;i<8;i++){
        vec4 mark=scars[i];
        if(mark.z==0.)break;
        vec2 delta=mark.xy-w.xz;
        float f=dot(delta,delta)/(mark.z*mark.z);
        soot=max(soot,mark.w*(1.-smoothstep(.045,.86,f+.91*grain)));
      }
      c=mix(c,c*vec3(.29,.215,.185),soot);
      reflectivity*=1.-soot;
    }
    if(dustActive>.5&&dist<178.&&id!=4.&&id!=5.&&id!=7.&&id!=9.&&id>0.&&id<=21.){
      float powder=residue(N);
      float cover=clamp(powder*(.639+.67*grain+.22*max(0.,N.y)),0.,.86);
      c=mix(c,vec3(.746,.702,.64)*diffuse,cover);
      reflectivity*=1.-cover;
    }
    if(w.y<13.){
      for(int i=0;i<3;i++){
        if(beacons[i].w==0.)break;
        vec3 delta=beacons[i].xyz-w;
        float power=beacons[i].w;
        float d2=max(2.,dot(delta,delta));
        float spill=clamp(abs(power)/d2-.071,0.,1.4);
        c+=(power<0.?vec3(.04,.24,1.):vec3(1.,.026,.018))*spill*(.14+.58*max(dot(N,normalize(delta)),0.));
      }
    }
    for(int i=0;i<4;i++){
      vec3 delta=flash[i].xyz-w;
      float energy=flash[i].w;
      if(energy==0.)break;
      float d2=max(dot(delta,delta),.1);
      float atten=clamp(abs(energy)/d2-.018,0.,1.55);
      if(i==0&&abs(energy)>5.&&atten>.0)atten*=flashVisibility(-delta);
      vec3 lightColor=energy<0.?vec3(.47,.21,1.):vec3(1.,.37,.07);
      c+=lightColor*atten*(.18+.82*max(dot(N,delta*inversesqrt(d2)),0.));
    }
    // Horizon contrast varies with humidity and height along the view.
    float scatter=pow(max(0.,dot(-V,sun)),6.);
    vec3 fog=mix(vec3(.609,.753,.879),vec3(.536,.622,.74),climate.x);
    fog=mix(fog,vec3(.676,.742,.785),climate.y);
    fog=mix(fog,mix(vec3(.954,.936,.847),vec3(1.,.703,.413),climate.x),
            climate.w*(.065+.815*scatter));
    float layer=1.-smoothstep(4.,118.,(w.y+eye.y)*.5);
    float humidity=.00092+.00024*climate.x+.00102*climate.y;
    float density=humidity*(.862+.45*layer)+scatter*climate.w*.00057;
    float amount=1.-exp(-dist*density*(id==4.?.72:1.));
    c=mix(c,fog,amount);
    c+=warmth*climate.w*scatter*scatter*(.018+.056*climate.x)*smoothstep(2.,86.,dist);
    if(id==4.)c=mix(c,skyColor(-V),smoothstep(600.,1650.,dist));
  }
  normalData=vec4(reflectNormal*.5+.5,reflectivity);
  color=device>.5?vec4(c,0.):vec4(filmLight(c),1.);
}
`

export {particles} from './particle-shader.js'

export const trace=header+`
uniform highp sampler2D zBuffer;
uniform sampler2D frame, normalMap;
uniform mat4 vp, invVP;
uniform vec3 eye;
in vec2 uv;
out vec4 color;
${offscreenReflection}
float linearDepth(float d){return .12/(1.-d*(1.-.12/2300.));}
void main(){
  color=vec4(0.);
  vec4 data=texture(normalMap,uv);
  if(data.a<.056)return;
  float zd=texture(zBuffer,uv).r;
  float z=linearDepth(zd);
  if(z>146.)return;
  vec4 h=invVP*vec4(uv*2.-1.,zd*2.-1.,1.);
  vec3 start=h.xyz/h.w;
  vec3 normal=normalize(data.rgb*2.-1.);
  vec3 direction=reflect(normalize(start-eye),normal);
  vec4 offset=vp*vec4(start+normal*.145,1.);
  vec4 ray=vp*vec4(direction,0.);
  float travel=.28;
  for(int i=0;i<17&&z<123.;i++){
    travel=travel*1.275+.19;
    vec4 projected=offset+travel*ray;
    if(projected.w<=.19)break;
    vec2 sampleUV=projected.xy/projected.w*.5+.5;
    float edge=max(abs(sampleUV.x-.5),abs(sampleUV.y-.5));
    if(edge>.497)break;
    float depth=linearDepth(textureLod(zBuffer,sampleUV,0.).r);
    float gap=projected.w-depth;
    if(gap>0. && gap<min(4.5,.26+.187*travel) && travel>.9){
      vec3 targetNormal=textureLod(normalMap,sampleUV,0.).xyz*2.-1.;
      if(dot(normal,targetNormal)>.92||dot(direction,targetNormal)>.07)break;
      float confidence=(1.-smoothstep(.365,.497,edge))*(1.-smoothstep(70.,123.,z));
      vec3 reflected=textureLod(frame,sampleUV,0.).rgb;
      color=vec4(reflected,confidence*(1.-smoothstep(36.,83.,travel)));
      break;
    }
  }
  if(color.a<.99){
    vec4 proxy=outsideFrame(start+normal*.97,direction,z);
    float fill=proxy.a*(1.-color.a);
    float total=color.a+fill;
    color=vec4((color.rgb*color.a+proxy.rgb*fill)/max(.0001,total),total);
  }
}
`


export const finish=header+`
uniform sampler2D frame, normalMap, reflectionFrame;
uniform highp sampler2D zBuffer;
uniform vec2 size;
uniform float time, slow, quality;
uniform vec4 climate;
in vec2 uv;
out vec4 color;
vec3 sampleScene(vec2 offset){return texture(frame,uv+offset/size).rgb;}
float luma(vec3 x){return dot(x,vec3(.282,.629,.089));}
float depthAt(vec2 offset){return .12/max(1.0-texture(zBuffer,uv+offset/size).r,.00008);}
float occ(float center,vec2 offset){
  float dz=(center-depthAt(offset))/center;
  return smoothstep(.001,.036,dz)*(1.-smoothstep(.061,.32,dz));
}
void main() {
  vec4 pixel=texture(frame,uv);
  vec3 c=pixel.rgb;
  vec3 a=sampleScene(vec2(-1,0)),b=sampleScene(vec2(1,0)),d=sampleScene(vec2(0,-1)),e=sampleScene(vec2(0,1));
  vec2 slope=vec2(luma(a-b),luma(d-e));
  float contrast=max(abs(slope.x),abs(slope.y));
  vec3 average=(a+b+d+e)*.25;
  float ridge=abs(luma(average-c));
  float strength=smoothstep(.041,.277,max(contrast,ridge));
  if(strength>0.&&quality>.5){
    // Sample along high-contrast edges to round stair steps while retaining
    // narrow railings and the line of light between adjoining window panes.
    vec2 along=vec2(-slope.y,slope.x)/max(.039,length(slope));
    vec3 smoothPair=(sampleScene(along*.79)+sampleScene(-along*.79))*.5;
    c=mix(c,mix(smoothPair,average,.35),strength*.57);
  }else c=mix(c,average,strength*.29);
  if(pixel.a<.42){
    color=vec4(c,1.);
    return;
  }
  if(quality>1.5){
    float amount=texture(normalMap,uv).a;
    if(amount>.026){
      vec4 live=texture(reflectionFrame,uv);
      c=mix(c,live.rgb*vec3(.86,.95,1.),amount*live.a);
    }
  }
  vec3 bloom=max(vec3(.0),average-.77);
  if(quality>.5){
    float center=depthAt(vec2(0));
    float ao=0.;
    vec2 shift=vec2(2.,.7);
    for(int i=0;i<6;i++) {
      ao+=occ(center,shift);
      bloom+=max(vec3(0.),sampleScene(shift*1.35)-.79)*.31;
      shift=mat2(-.84,.867,-.867,-.84)*shift;
    }
    c*=1.-ao*.048;
  }
  c+=bloom*vec3(.159,.153,.143);
  vec2 u=(uv-.5)*2.;
  float vignette=dot(u,u);
  // Gentle contrast in the midtones without clipping dim blue shadows.
  float value=clamp(luma(c),0.,1.);
  float s=value*value*(3.-2.*value);
  c+=(s-value)*.22;
  c=mix(vec3(luma(c)),c,.98-.065*climate.y);
  c*=mix(1.042,1.017,climate.x)*(1.-.046*vignette);
  c+=vec3(.011,.014,.019)*(1.-value);
  float peak=max(max(c.r,c.g),c.b);
  float roll=max(0.,peak-.905);
  c*=(.905+roll/(1.+9.*roll))/max(.905,peak);
  c=mix(c,c*vec3(.71,.91,1.12)+vignette*vec3(.012,.049,.097),slow);
  c+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+.001*time))-.5)*.006;
  color=vec4(c,1.);
}
`
