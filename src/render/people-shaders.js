import {frameBlock,mathGLSL,surfaceGLSL,KIND} from './glsl.js'
import {finishGLSL} from './materials/finish.js'
import {powderGLSL} from './materials/ground.js'
import {bodyGLSL,dyeGLSL} from './materials/people.js'
import {gearLiftGLSL,gearGLSL} from './materials/people-gear.js'
import {fleshGLSL} from './materials/people-skin.js'
import {locksGLSL} from './materials/people-hair.js'
import {stuffGLSL} from './materials/people-cloth.js'
import {REACH,FINISH,STUFF} from './people-model.js'
import {ABOUT} from '../game/crowd-bones.js'

// Bends one mesh per person. The rows of the bone texture are described in
// src/game/crowd-bones.js, the vertices in people-model.js.
const PARENT=[-1,0,1,2,3,2,5,6,2,8,9,0,11,12,0,14,15]
const boneGLSL=frameBlock+`
uniform mat4 pass;
uniform sampler2D bonesNow;
uniform int firstRow;
uniform sampler2D restPose; // a row per model, see REST_TEXELS in people-model.js
layout(location=0) in vec4 position;
layout(location=1) in vec4 normal; // and what the surface is made of
layout(location=2) in vec2 st;
layout(location=3) in vec4 bone;
layout(location=4) in vec4 weight;
${Object.entries(ABOUT).map(([name,i])=>`const int ${name}=${i};`).join('')}
float about(int what,int person){return texelFetch(bonesNow,ivec2(what*2,person),0).w;}
int model; // of the person at hand
// Rest place of a bone, and 1 for the long ones of arms and legs.
vec4 joint(int b){return texelFetch(restPose,ivec2(b,model),0);}
vec3 spun(vec4 q,vec3 p){return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
// Bones only turn. What makes somebody broad or slim is done before, across
// the bone, so that no joint moves.
vec3 grown(int b,vec3 rest,vec4 build){
  // Which way it points at rest, and its share in a broad chest.
  vec4 from=joint(b),axis=texelFetch(restPose,ivec2(b+17,model),0);
  vec3 o=rest-from.xyz;
  if(from.w>.5)o=mix(axis.xyz*dot(o,axis.xyz),o,build.w);
  return o*mix(vec3(1.),vec3(build.y,1.,build.z),axis.w)*build.x;
}
vec4 buildOf(int person){return vec4(about(SIZE,person),about(SHOULDERS,person),about(WAIST,person),about(LIMBS,person));}
vec3 bent(sampler2D rows,int person,vec3 rest,vec4 build){
  vec3 p=vec3(0.);
  for(int i=0;i<4;i++){
    if(weight[i]<=0.)continue;
    int b=int(bone[i]+.5);
    vec4 q=texelFetch(rows,ivec2(b*2+1,person),0);
    p+=weight[i]*(texelFetch(rows,ivec2(b*2,person),0).xyz+spun(q,grown(b,rest,build)));
  }
  return p;
}
`
export const bodyDepthVertex=boneGLSL+`
flat out float coverage;
void main(){
  int person=firstRow+gl_InstanceID;
  model=int(about(KIT,person))>>8;
  coverage=about(COVERAGE,person);
  gl_Position=pass*vec4(bent(bonesNow,person,position.xyz*${REACH.toFixed(4)},buildOf(person)),1.);
}
`
// Fixed in screen space like the holes in everything else that fades. Below
// zero the pixels are taken that the other mesh of the same person leaves.
const fading='if(coverage<0.?ign(gl_FragCoord.xy,0.)<=-coverage:coverage<1.&&ign(gl_FragCoord.xy,0.)>coverage)discard;'
export const bodyDepthFragment=frameBlock+mathGLSL+`
flat in float coverage;
void main(){${fading}}
`
const varyings=way=>['vec3 w','vec3 n','vec3 local','vec2 uv','vec4 spin','vec4 then','vec3 share','float bending','vec4 worn'].map(v=>`${way} ${v};`).join('\n')+
  ['int row','float finish','int stuff','vec3 tint','float seed','float track','float coverage','float dust','float known','float hurt','float strap','vec3 webbing','vec3 armour','int kit'].map(v=>`\nflat ${way} ${v};`).join('')
export const bodyVertex=boneGLSL+gearLiftGLSL+`
uniform sampler2D bonesThen;
uniform float linked; // 1 while bonesThen holds the picture before this one
${varyings('out')}
const int PARENT[17]=int[17](${PARENT.join()});
vec3 pigment(float packed_){
  uint c=uint(packed_);
  return vec3(float(c>>16u&255u),float(c>>8u&255u),float(c&255u))/255.;
}
void main(){
  row=firstRow+gl_InstanceID;
  kit=int(about(KIT,row));
  model=kit>>8;
  kit&=255;
  finish=floor(position.w*32767.+.5);
  stuff=int(normal.w*127.+.5);
  vec4 build=buildOf(row);
  vec3 rest=position.xyz*${REACH.toFixed(4)};
  local=rest;
  uv=st;
  // Nobody goes barefoot: a foot that shows through its shoe is painted as one.
  if(finish==${FINISH.SKIN}.&&(bone.x==13.||bone.x==16.))finish=${FINISH.SHOES}.;
  tint=vec3(1.);
  int what=finish==${FINISH.SKIN}.?SKIN:finish==${FINISH.HAIR}.?HAIR:finish==${FINISH.COAT}.?COAT:finish==${FINISH.LEGS}.?LEGS:finish==${FINISH.SHOES}.?SHOES:-1;
  if(what>=0)tint=pigment(about(what,row));
  // Gear lies on the trunk alone, not on the arms beside it.
  strap=about(STRAP,row);
  webbing=pigment(max(0.,abs(strap)-1.));
  float vest=about(VEST,row);
  armour=vest>0.?pigment(vest-1.):vec3(-1.);
  worn=vec4(rest-joint(0).xyz,0.);
  for(int i=0;i<4;i++)if(bone[i]<3.5)worn.w+=weight[i];
  if(kit!=0||vest>0.)rest+=normal.xyz*liftOf(worn.xyz,worn.w,kit,vest>0.);
  // A hat presses the hair down, and gloves are hands in leather.
  if((kit&HAT)!=0&&finish==${FINISH.HAIR}.){vec3 up=rest-joint(4).xyz;rest-=up*.2*smoothstep(-.01,.035,up.y);}
  if((kit&GLOVES)!=0&&finish==${FINISH.SKIN}.&&(bone.x==7.||bone.x==10.)){
    finish=${FINISH.SHOES}.;
    tint=(kit&BLUE)!=0?vec3(.2,.42,.62):vec3(.13,.13,.125);
  }
  w=bent(bonesNow,row,rest,build);
  // One turn for the normal and for patterns that lie on the body.
  vec4 first=texelFetch(bonesNow,ivec2(int(bone.x+.5)*2+1,row),0),q=first*weight.x;
  for(int i=1;i<4;i++)if(weight[i]>0.){
    vec4 next=texelFetch(bonesNow,ivec2(int(bone[i]+.5)*2+1,row),0);
    q+=next*(dot(next,first)<0.?-weight[i]:weight[i]);
  }
  spin=normalize(q);
  n=spun(spin,normal.xyz);
  bending=1.-weight.x;
  seed=about(SEED,row);
  dust=about(DUST,row);
  coverage=about(COVERAGE,row);
  track=about(TRACK,row);
  // How much of each wound this place of the skin may show: its own bone and
  // the ones it is joined to, not a hand that hangs beside a bleeding hip.
  share=vec3(0.);
  hurt=texelFetch(bonesNow,ivec2(34,row),0).w;
  if(hurt>0.){
    uint hit=uint(texelFetch(bonesNow,ivec2(37,row),0).w+.5);
    for(int k=0;k<3;k++,hit>>=5u){
      int b=int(hit&31u);
      for(int i=0;i<4;i++){
        int c=int(bone[i]+.5);
        if(c==b||PARENT[c]==b||PARENT[b]==c)share[k]+=weight[i];
      }
    }
  }
  int before=int(about(BEFORE,row));
  known=before>=0?linked:0.;
  then=known>.5?prevViewProj*vec4(bent(bonesThen,before,rest,build),1.):vec4(0.,0.,0.,1.);
  gl_Position=pass*vec4(w,1.);
}
`
export const bodyFragment=frameBlock+mathGLSL+surfaceGLSL+varyings('in')+`
uniform sampler2D bonesNow,wear,bumps,historyMap;
vec3 N,V;
${Object.entries(STUFF).map(([name,i])=>`const int OF_${name}=${i};`).join('')}
`+finishGLSL+powderGLSL+dyeGLSL+gearGLSL+fleshGLSL+locksGLSL+stuffGLSL+bodyGLSL+`
void main(){
  ${fading}
  vec3 bump=texture(bumps,uv).rgb;
  bool cards=stuff==OF_CARDS;
  if(cards&&missing(bump.b))discard;
  N=normalize(n);
  // Cards carry the direction of the whole head of hair on both sides.
  if(!gl_FrontFacing&&!cards)N=-N;
  V=normalize(eye-w);
  if(clearGlass())discard;
  Surface s=Surface(vec3(.5),.8,0.,.04,N,vec3(0.),1.,${KIND.SKIN});
  bodySurface(s,bump);
  // Curvature inside a pixel becomes roughness, so highlights never sparkle.
  vec3 dx=dFdx(s.normal),dy=dFdy(s.normal);
  float a=s.rough*s.rough;
  s.rough=sqrt(sqrt(min(1.,a*a+min(.5*(dot(dx,dx)+dot(dy,dy)),.18))));
  writeSurface(s);
  gTrack=track/255.;
  // People do not glow. The emission carries how many pixels this spot has
  // moved since the last picture, and the signs: see post-temporal.js.
  if(known>.5&&then.w>0.){
    vec4 here=cleanViewProj*vec4(w,1.);
    vec2 way=(then.xy/then.w-here.xy/here.w)*.5*screen.xy;
    gEmit=vec3(min(abs(way),vec2(6e4)),1.+(way.x<0.?1.:0.)+(way.y<0.?2.:0.));
  }
}
`
