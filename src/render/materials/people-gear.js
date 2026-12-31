import {KIT} from '../../game/crowd-outfit.js'

// What people wear over the clothes of a smooth body: straps of bags, vests,
// belts, tape that shines in the light. It is painted on the body in its rest
// pose, so it fits everybody and bends along, and costs the processor nothing.
// `o` always counts from the middle between the hip joints, in metres.
const bits=Object.entries(KIT).map(([name,bit])=>`const int ${name}=${bit};`).join('')

// Shared by both shaders, because gear also pushes the surface out.
export const gearShapeGLSL=bits+`
float framed(vec2 p,vec2 reach){vec2 d=abs(p)-reach;return length(max(d,vec2(0.)))+min(max(d.x,d.y),0.);}
// How far a place is from the edge of a vest, below zero inside it: a band
// around the trunk, a plate in front and one behind, and two shoulder straps.
// A safety vest is a waistcoat without sleeves.
float vestAt(vec3 o,int kit){
  vec2 p=vec2(abs(o.x),o.y);
  if((kit&WAISTCOAT)!=0)return framed(p-vec2(0.,.28),vec2(.3,.24));
  float plates=min(framed(p-vec2(0.,.2),vec2(.3,.085)),framed(p-vec2(0.,.35),vec2(.106,.105))-.012);
  return min(plates,framed(p-vec2(.09,.5),vec2(.02,.1))-.005);
}
float beltAt(vec3 o){return abs(o.y-.014)-.023;}
`

// `trunk` is how much of a place belongs to the trunk and not to an arm.
export const gearLiftGLSL=gearShapeGLSL+`
float liftOf(vec3 o,float trunk,int kit,bool vest){
  float k=vest?((kit&WAISTCOAT)!=0?.006:.02)*(1.-smoothstep(-.01,.012,vestAt(o,kit))):0.;
  if((kit&BELT)!=0)k=max(k,.01*(1.-smoothstep(-.005,.009,beltAt(o))));
  return k*smoothstep(.5,.8,trunk);
}
`

export const gearGLSL=gearShapeGLSL+`
// How far a place is from the middle of a strap. A backpack has two, down the
// chest and back under the arms. A satchel hangs from the right shoulder
// across to the left hip.
float strapAt(vec3 o){
  if(strap<0.)return abs(dot(o.xy-vec2(.16,.02),vec2(.875,.484)));
  float x=abs(o.x),around=mix(atan(x,o.z)*.153,x,smoothstep(.26,.36,o.y));
  return abs(length(min(vec2(around-.195,o.y-.2),vec2(0.)))-.09);
}
// Cloth that lies on other cloth: rounded at its edge, with a little shade
// beside it. d is the distance to the edge, away the direction out of it.
void laid(inout Surface s,vec3 colour,float rough,float d,vec3 away,float on,float px){
  relief(s,-away*1.3*on*smoothstep(-.006,0.,d)*resolved(.012,px));
  s.ao*=1.-.5*(1.-on)*(1.-smoothstep(0.,.016,d));
  s.albedo=mix(s.albedo,colour,on);
  s.rough=mix(s.rough,rough,on);
}
float inside(float d,float px){return (1.-smoothstep(-.5*px,.5*px,d))*smoothstep(.5,.6,worn.w);}
const vec2 E=vec2(.002,0.);
void strapSurface(inout Surface s,float px){
  if(strap==0.||worn.y>.6)return;
  // Padded on the shoulder, webbing further down.
  float wide=strap<0.?.018:mix(.011,.024,smoothstep(.12,.26,worn.y)),middle=strapAt(worn.xyz),d=middle-wide;
  if(d>.02)return;
  vec3 away=(vec3(strapAt(worn.xyz+E.xyy),strapAt(worn.xyz+E.yxy),strapAt(worn.xyz+E.yyx))-middle)/E.x;
  float seam=(1.-smoothstep(.0005,.0012,abs(d+.0045)))*resolved(.003,px);
  laid(s,max(toLinear(webbing),vec3(.012))*(1.+.7*seam),.72,d,away,inside(d,px),px);
}
// Bright yellow with a silver line of glass beads in the middle.
void tapeSurface(inout Surface s,float px,float d){
  float on=1.-smoothstep(.025-.5*px,.025+.5*px,d),silver=1.-smoothstep(.0125-.5*px,.0125+.5*px,d);
  s.albedo=mix(s.albedo,mix(vec3(.5,.62,.06),vec3(.66,.68,.7),silver),on);
  s.rough=mix(s.rough,mix(.62,.34,silver),on);
}
void vestSurface(inout Surface s,float px){
  float d=vestAt(worn.xyz,kit);
  if(d>.02)return;
  vec3 o=worn.xyz,away=(vec3(vestAt(o+E.xyy,kit),vestAt(o+E.yxy,kit),vestAt(o+E.yyx,kit))-d)/E.x,c=max(toLinear(armour),vec3(.012));
  float on=inside(d,px),fine=resolved(.012,px),weave=grain3(local*vec3(420.)).x-.5;
  if((kit&WAISTCOAT)!=0){
    laid(s,c*(1.+.16*weave*resolved(.003,px)),.72,d,away,on,px);
    if(on>.5)tapeSurface(s,px,min(abs(o.y-.1),abs(o.y-.25)));
    return;
  }
  // Rows of webbing hold the pouches, sewn down every few centimetres.
  vec2 cell=vec2(o.x/.038,o.y/.036);
  float row=abs(fract(cell.y)-.5),web=(1.-smoothstep(.3,.36,row))*step(o.y,.44),tack=(1.-smoothstep(.02,.06,abs(fract(cell.x)-.5)))*web;
  c*=1.+(.16*web-.3*tack-.24*smoothstep(.4,.48,row)*step(o.y,.44))*fine+.2*weave*resolved(.003,px);
  laid(s,c,.8,d,away,on,px);
  relief(s,vec3(0.,(fract(cell.y)-.5)*smoothstep(.24,.32,row)*web*fine*on*1.5,0.));
}
void beltSurface(inout Surface s,float px){
  float d=beltAt(worn.xyz),clip=max(abs(worn.x)-.027,abs(worn.y-.014)-.018);
  if(d>.02)return;
  float on=inside(d,px),metal=on*step(0.,worn.z)*(1.-smoothstep(-.5*px,.5*px,clip));
  laid(s,vec3(.013,.013,.014),.6,d,vec3(0.,sign(worn.y-.014),0.),on,px);
  s.albedo=mix(s.albedo,vec3(.16,.16,.165),metal);
  s.rough=mix(s.rough,.36,metal);
}
// Three tones of the dye in blotches, for uniforms.
vec3 camouflage(vec3 c,vec3 who,float px){
  float soft=.02+px*2.,a=grain3(local*vec3(13.,9.,13.)+who).x+.22*(grain3(local*vec3(41.,30.,41.)-who).x-.5),b=grain3(local*vec3(17.,11.,17.)-who*2.).x;
  c*=mix(vec3(1.),vec3(1.5,1.42,1.12),smoothstep(.56-soft,.56+soft,b));
  return c*mix(vec3(1.),vec3(.42,.43,.4),smoothstep(.57-soft,.57+soft,a));
}
// Not on skin, hair and eyes.
void gearSurface(inout Surface s,float px){
  if(finish==1.||finish==2.||finish==6.)return;
  if((kit&TAPE)!=0&&finish!=5.)tapeSurface(s,px,min(abs(worn.y+.05),min(abs(worn.y-.25),abs(worn.y+.63))));
  if(worn.w<.5)return;
  if(armour.x>=0.)vestSurface(s,px);
  if((kit&BELT)!=0)beltSurface(s,px);
  strapSurface(s,px);
}
`
