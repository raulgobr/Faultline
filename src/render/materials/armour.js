import {ARMOUR} from '../../game/fleet-tank.js'

// Field paint of armoured vehicles, for baked models in plain paint with the
// parameter ARMOUR. Their texture coordinates are facts about the place, see
// tools/models/tank-solid.mjs: uv.x is the height above the road in metres,
// uv.y how exposed the corner is, 1 on the ground edges of a plate.
// The colour of the part is the first tone of the camouflage. A wreck has very
// dark colours: it shows soot and scale instead. Needs finish.js and metals.js.
export const ARMOURED=`id==0.&&seed==${ARMOUR}.`
export const armourGLSL=`
bool armoured(){return ${ARMOURED};}
float charredArmour(){return 1.-smoothstep(.062,.1,max(base.r,max(base.g,base.b)));}
// Two tones sprayed over the first in bands with soft borders.
vec3 fieldTones(vec3 first){
  vec3 q=local*vec3(.55,.95,.5)+vec3(size.y*3.1,0.,size.z*.37);
  vec4 broad=grain3(q*1.35+3.7),wave=grain3(q*4.1+9.);
  float a=broad.x+(wave.x-.5)*.16,b=grain3(q*1.15+vec3(21.3,4.4,8.8)).x+(wave.x-.5)*.14;
  vec3 c=mix(first,first*vec3(.5,.455,.4),smoothstep(.535,.56,a));
  return mix(c,first*vec3(.335,.375,.31),smoothstep(.6,.625,b));
}
void armourSurface(inout Surface s){
  float px=pixelSize(),edge=clamp(uv.y,0.,1.),flat1=1.-abs(face.y);
  vec4 cloud=grain3(local*vec3(2.1,2.7,2.1)+size*3.),grit=grain3(local*vec3(46.,41.,46.)),fine=grain3(local*121.);
  s.rough=.74+.1*(cloud.x-.5);
  s.f0=.04;
  // The sun has bleached it, more on top than on the flanks.
  s.albedo=fieldTones(base)*(.86+.24*cloud.x)*mix(1.,1.1,clamp(face.y,0.,1.));
  // Rolled plate is never quite even, and the roller leaves a skin on the paint.
  relief(s,cloud.yzw*.006+grain3(local*vec3(9.,11.,9.)).yzw*.0045+grain3(local*390.).yzw*.035*resolved(.0034,px));
  // Rain draws dust and rust down from every ledge.
  vec3 along=vec3(local.x*31.,local.y*1.35,local.z*31.);
  float run=grain3(along).x,thin=grain3(along*vec3(2.7,1.6,2.7)+5.).x;
  s.albedo*=1.-.26*smoothstep(.5,.86,run)*flat1;
  coat(s,vec3(.17,.082,.04),.86,.5*smoothstep(.735,.9,thin*.62+run*.4)*flat1*smoothstep(.3,.7,cloud.x));
  // Paint chips where plates end. Primer shows first, then the steel itself.
  float near=resolved(.017,px),noise=grit.x*.62+fine.x*.38;
  float hurt=edge*.66+.1*smoothstep(.55,.8,cloud.x);
  float chip=mix(hurt*hurt*.62,smoothstep(.0,.05,hurt-noise),near),bare=mix(0.,smoothstep(.075,.13,hurt-noise),near);
  coat(s,vec3(.074,.058,.05),.7,chip*.92);
  relief(s,(grit.yzw*.5+fine.yzw*.4)*.05*chip*(1.-chip)*4.*near);
  if(bare>.5){s.metal=1.;s.albedo=vec3(.33,.315,.3)*(.75+.5*fine.x);s.rough=.4;}
  // Scratches from walls and branches, most of them along the hull.
  float scratch=smoothstep(.8,.87,grain3(vec3(local.x*7.,local.y*230.,local.z*2.2)).x)*smoothstep(.56,.72,cloud.x)*resolved(.0075,px)*flat1;
  coat(s,vec3(.3,.27,.215),.6,scratch*.55);
}
// Noise of two octaves, each turned out of the axes, so that no grid shows.
vec4 earthen(vec3 p){
  vec3 q=ASKEW*p;
  vec4 a=grain3(q),b=grain3(ASKEW*q*2.13+7.7);
  return vec4((a.x*.64+b.x*.36-.5)*1.3+.5,((a.yzw*.64+(b.yzw*ASKEW)*.77)*ASKEW)*1.3);
}
// Whatever lies on paint, rubber and steel alike. Runs after the finish.
void fieldDirt(inout Surface s){
  float px=pixelSize(),high=uv.x,charred=charredArmour();
  vec4 lump=earthen(local*5.1+1.7),clot=earthen(local*19.),grain=grain3(local*83.);
  if(charred>0.){
    // Burnt out: soot, bare scale and orange rust, and nothing shines.
    float scale=smoothstep(.42,.62,lump.x*.65+clot.x*.35);
    vec3 c=mix(vec3(.016,.015,.014),mix(vec3(.105,.04,.018),vec3(.2,.085,.032),clot.x),scale*.72);
    s.albedo=mix(s.albedo,c*(.7+.6*grain.x),charred);
    s.metal*=1.-charred;
    s.rough=mix(s.rough,.93,charred);
    s.emit*=1.-charred;
    relief(s,(clot.yzw*.05+grain.yzw*.03*resolved(.012,px))*charred);
    return;
  }
  // Dust settles on what faces up and stays in corners.
  float lying=smoothstep(.35,.95,turned(face).y),corner1=1.-cavity,film=.5*lump.x+.3*clot.x+.2*grain.x;
  float thrown=smoothstep(1.55,.45,high)*(.16+.6*smoothstep(.32,.72,film))*(finishId>.5?.55:1.);
  float dust=clamp(max(lying*(.2+.75*smoothstep(.3,.62,film)),thrown)+corner1*(finishId>.5?.3:.6),0.,.88)*(1.-.75*climate.z);
  coat(s,vec3(.335,.28,.2),.93,dust*.66);
  if(dust>.55)s.metal*=.4;
  // Mud: a crust below, splashes on the way up, single drops at the deck.
  float reach=1.02-high+(lump.x-.5)*.75,cover=lump.x*.3+clot.x*.45+grain.x*.25+(reach-.62)*.62;
  float mud=smoothstep(.5,.545,cover),wet=smoothstep(.2,.7,.62-high+(lump.x-.5)*.4);
  vec3 earth=mix(vec3(.225,.175,.12),vec3(.088,.064,.043),wet)*(.72+.5*clot.x);
  coat(s,earth,mix(.95,.62,wet*.6+.4*climate.z*wet),mud*.94);
  if(mud>.5)s.metal=0.;
  relief(s,(clot.yzw*.045+grain.yzw*.025*resolved(.012,px))*mud);
}
`
