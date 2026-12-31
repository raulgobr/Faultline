import {ARMY} from '../../game/fleet-apc.js'
// Paint of the army's own vehicles. Their models (tools/models/apc.mjs) bring
// two numbers instead of texture coordinates: uv.x is the way to the nearest
// edge of the plate in metres, uv.y a lot per plate. That tells the paint where
// it wears off. Needs finish.js, vehicles.js and metals.js.
export const armyGLSL=`
// Grains of dirt. Two layers on a tilted grid, so that no square cells show.
float armyGrit(vec3 p){
  vec3 q=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*p;
  return .55*grain3(q).x+.45*grain3(q.zxy*2.3+7.).x;
}
bool armyPart(){return id==6.&&seed>=${ARMY.CODE}.&&seed<${ARMY.CODE+10}.;}
// A burnt vehicle has a nearly black part colour.
float scorched(){return smoothstep(.045,.028,max(base.r,max(base.g,base.b)));}
// Three tones from a spray gun: green, earth and a little black in wide patches
// that run over all joints. The turret has its own part of the pattern.
vec3 sprayed(vec3 p,float px){
  vec4 warp=grain3(p*2.1+5.);
  vec3 q=p+(warp.yzw)*.045;
  float earth=grain3(q*vec3(.95,1.15,.62)+vec3(2.3,7.1,1.7)).x,dark=grain3(q*vec3(1.1,1.3,.74)+vec3(17.,3.,29.)).x;
  float soft=.012+px*.8;
  vec3 c=base;
  c=mix(c,base*vec3(1.16,.83,.68),smoothstep(.555-soft,.555+soft,earth));
  return mix(c,base*vec3(.40,.39,.45),smoothstep(.615-soft,.615+soft,dark));
}
// Waxed cotton: worn pale where it lies over something, dark in the folds,
// with stains that rain has carried down and dust on top.
void tentSurface(inout Surface s){
  float px=pixelSize();
  vec4 cloud=grain3(local*vec3(1.9,1.3,1.9)+w*.31),fold=grain3(local*vec3(5.,2.,5.)+w*.7);
  float run=grain3(vec3(w.x*6.,w.y*.7,w.z*6.)).x;
  s.albedo=base*mix(.72,1.22,cloud.x)*mix(1.,.80,smoothstep(.5,.8,run))*mix(.62,1.,cavity);
  s.albedo=mix(s.albedo,base*vec3(1.35,1.32,1.22),.35*smoothstep(.55,.8,fold.x));
  relief(s,fold.yzw*.020+grain3(local*23.).yzw*.018*resolved(.04,px)+grain3(local*310.).yzw*.050*resolved(.0035,px));
  s.rough=.93;s.f0=.03;
  coat(s,vec3(.27,.225,.16),.95,(1.-.75*climate.z)*clamp(.30*smoothstep(.3,.95,s.normal.y)*cloud.x+.25*(1.-cavity),0.,.6));
}
void armySurface(inout Surface s){
  if(seed>=${ARMY.CLOTH}.&&seed<${ARMY.CLOTH+1}.){tentSurface(s);return;}
  float px=pixelSize(),kind=seed-${ARMY.CODE}.,edge=uv.x,lot=uv.y,burnt=scorched();
  vec3 p=local+vec3(0.,0.,kind*9.7);
  vec4 cloud=grain3(p*vec3(2.7,1.9,2.7));
  vec3 paint=kind==${ARMY.PLAIN-ARMY.CODE}.?base:sprayed(p,px);
  s.albedo=paint*(.86+.24*cloud.x)*mix(.93,1.07,fract(lot*7.31));
  s.rough=.60+.12*cloud.x;
  s.f0=.04;
  // Rolled plate is never quite flat, and the paint on it is grainy.
  relief(s,grain3(local*vec3(6.,7.,5.)).yzw*.010+grain3(local*210.).yzw*.022*resolved(.005,px));
  // Hands, boots and branches rub the edges: a lighter rim, then bare metal.
  float grain=.6*grain3(local*41.).x+.4*grain3(local*103.).x,near=resolved(.02,px);
  s.albedo*=1.+.30*smoothstep(.007,.001,edge)*resolved(.012,px);
  float wear=grain3(p*2.3+7.).x,at=grain-.62-edge*8.+(wear-.5)*.42;
  float chip=smoothstep(-.012,.012,at)*near;
  coat(s,vec3(.125,.062,.040),.78,chip);
  if(chip>.5&&at>.055&&burnt<.5){s.albedo=vec3(.30,.29,.28);s.metal=1.;s.rough=.46;}
  // Rain draws the dirt down in streaks and rust from the seams.
  float steep=1.-smoothstep(.55,.85,abs(s.normal.y)),run=grain3(vec3(p.x*8.,p.y*.5,p.z*8.)).x;
  s.albedo*=1.-.26*steep*smoothstep(.5,.85,run);
  coat(s,vec3(.16,.075,.035),.85,.42*steep*smoothstep(.70,.86,grain3(vec3(p.z*19.+3.,p.y*.8,p.x*19.)).x)*(1.-cavity*.5));
  // Dust lies on everything level and in the corners, mud flies off the wheels.
  float grit=mix(.5,armyGrit(local*61.),resolved(.014,px)),dry=1.-.75*climate.z;
  float dust=.34*smoothstep(.35,.95,s.normal.y)*(.4+cloud.x)+.45*(1.-cavity)*(.3+grit);
  coat(s,vec3(.27,.225,.16),.92,clamp(dust,0.,.7)*dry);
  float h=w.y+(cloud.x-.5)*.62+(wear-.5)*.4,mud=smoothstep(1.32,.42,h);
  float splash=clamp(mud*(.35+1.1*smoothstep(.40,.62,grit))+smoothstep(1.75,.6,w.y)*smoothstep(.69,.75,grain3(local*vec3(57.,43.,57.)).x)*near*.7,0.,.92);
  coat(s,mix(vec3(.215,.17,.12),vec3(.075,.055,.038),climate.z),mix(.95,.4,climate.z),splash);
  if(splash>.4)s.metal=0.;
}
// What fire leaves of paint, cloth and rubber alike: soot, ash and red scale.
void scorch(inout Surface s){
  float burnt=scorched();
  if(burnt<=0.||s.emit.r>.5)return;
  Surface fired=s;
  charred(fired);
  s.albedo=mix(s.albedo*.12,fired.albedo,burnt);
  s.rough=mix(s.rough,.93,burnt);
  s.metal*=1.-burnt;
}
`
