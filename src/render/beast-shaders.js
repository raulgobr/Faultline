import {frameBlock,mathGLSL,surfaceGLSL,KIND} from './glsl.js'
import {finishGLSL} from './materials/finish.js'
import {furGLSL} from './materials/fur.js'
import {BONES} from '../game/wildlife-kinds.js'
import {FINISH as F} from '../game/finishes.js'

// Bends one body per animal, see beasts.js. A row of the bone texture has two
// texels for every bone: where its joint is in the world, and its turn. The
// fourth number of the first ones tells something about the animal, see ABOUT.
export const ABOUT={KIND:0,SEED:1,BEFORE:2,SIZE:3,BLINK:4,SOOT:5}
export const TEXELS=BONES.length*2
const boneGLSL=frameBlock+`
uniform mat4 pass;
uniform sampler2D bonesNow;
uniform sampler2D restPose;  // a row per kind: joint and length of its hair, then the way that hair lies
uniform int firstRow;
uniform float reach;         // metres that the largest whole number stands for
layout(location=0) in vec3 position;
layout(location=1) in vec2 made;    // finish, and how open the place is
layout(location=2) in vec4 normal;
layout(location=3) in uvec2 bones;  // three bones of five bits, the shares of the second and the third
${Object.entries(ABOUT).map(([name,i])=>`const int ${name}=${i};`).join('')}
float about(int what,int row){return texelFetch(bonesNow,ivec2(what*2,row),0).w;}
vec3 spun(vec4 q,vec3 p){return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
ivec3 boneOf(){return ivec3(bones.x&31u,bones.x>>5&31u,bones.x>>10&31u);}
vec3 shareOf(){
  vec2 more=vec2(float(bones.y&255u)/510.,float(bones.y>>8&127u)/381.);
  return vec3(1.-more.x-more.y,more);
}
vec3 bent(sampler2D rows,int row,ivec3 b,vec3 share,int kind,vec3 rest,float size){
  vec3 p=vec3(0.);
  for(int i=0;i<3;i++){
    if(share[i]<=0.)continue;
    vec3 joint=texelFetch(restPose,ivec2(b[i]*2,kind),0).xyz;
    p+=share[i]*(texelFetch(rows,ivec2(b[i]*2,row),0).xyz+spun(texelFetch(rows,ivec2(b[i]*2+1,row),0),(rest-joint)*size));
  }
  return p;
}
`
export const beastDepthVertex=boneGLSL+`
void main(){
  int row=firstRow+gl_InstanceID;
  gl_Position=pass*vec4(bent(bonesNow,row,boneOf(),shareOf(),int(about(KIND,row)),position*reach,about(SIZE,row)),1.);
}
`
export const beastDepthFragment='void main(){}'
const varyings=way=>['vec3 w','vec3 n','vec3 local','vec3 localN','vec3 lay','vec4 spin','vec4 then','float open','float hairs'].map(v=>`${way} ${v};`).join('\n')+
  ['int kind','int finish','float seed','float known','float layer','float blink','float soot'].map(v=>`\nflat ${way} ${v};`).join('')
// Close animals wear their coat in layers, each a little further out and with
// more gaps between the hairs.
export const beastVertex=boneGLSL+`
uniform sampler2D bonesThen;
uniform float linked;   // 1 while bonesThen holds the picture before this one
uniform int layers;
${varyings('out')}
void main(){
  int row=firstRow+gl_InstanceID/layers,level=gl_InstanceID%layers;
  // The layers move a little from picture to picture. Their sum is a whole coat
  // where a single one shows its steps.
  layer=level>0?(float(level)+fract(float(frameIndex)*.618034+float(row)*.37)-.5)/float(layers):0.;
  kind=int(about(KIND,row));
  seed=about(SEED,row);
  blink=about(BLINK,row);
  soot=about(SOOT,row);
  finish=int(made.x+.5);
  open=made.y/255.;
  float size=about(SIZE,row);
  ivec3 b=boneOf();
  vec3 share=shareOf(),rest=position*reach,out_=normalize(normal.xyz);
  local=rest;
  localN=out_;
  lay=vec3(0.);
  hairs=0.;
  for(int i=0;i<3;i++)if(share[i]>0.){
    hairs+=share[i]*texelFetch(restPose,ivec2(b[i]*2,kind),0).w;
    lay+=share[i]*texelFetch(restPose,ivec2(b[i]*2+1,kind),0).xyz;
  }
  lay-=out_*dot(lay,out_);
  lay/=max(length(lay),1e-3);
  if(finish!=${F.FUR})hairs=0.;
  hairs*=smoothstep(.0,.3,open);
  rest+=(out_*.62+lay*.78*layer)*hairs*layer;
  w=bent(bonesNow,row,b,share,kind,rest,size);
  vec4 first=texelFetch(bonesNow,ivec2(b.x*2+1,row),0),q=first*share.x;
  for(int i=1;i<3;i++)if(share[i]>0.){
    vec4 next=texelFetch(bonesNow,ivec2(b[i]*2+1,row),0);
    q+=next*(dot(next,first)<0.?-share[i]:share[i]);
  }
  spin=normalize(q);
  n=spun(spin,out_);
  int before=int(about(BEFORE,row));
  known=before>=0?linked:0.;
  then=known>.5?prevViewProj*vec4(bent(bonesThen,before,b,share,kind,rest,size),1.):vec4(0.,0.,0.,1.);
  // Only fur has layers.
  gl_Position=level>0&&hairs<.0005?vec4(2.,2.,2.,1.):pass*vec4(w,1.);
}
`
export const beastFragment=frameBlock+mathGLSL+surfaceGLSL+varyings('in')+`
uniform sampler2D coats;
vec3 N,V;
`+finishGLSL+furGLSL+`
void main(){
  N=normalize(n);
  if(!gl_FrontFacing)N=-N;
  V=normalize(eye-w);
  Surface s=Surface(vec3(.3),.85,0.,.034,N,vec3(0.),1.,${KIND.SKIN});
  float px=pixelSize();
  if(finish==${F.FUR}){if(!furSurface(s,px))discard;}
  else if(finish==${F.GLOSS_BLACK})eyeOf(s);
  else if(finish==${F.SKIN})earOf(s,px);
  else hornOf(s,px);
  if(soot>0.)s.albedo=mix(s.albedo,vec3(.018,.016,.015),soot);
  s.albedo*=1.-.45*climate.z*step(layer,.5);
  vec3 dx=dFdx(s.normal),dy=dFdy(s.normal);
  float a=s.rough*s.rough;
  s.rough=sqrt(sqrt(min(1.,a*a+min(.5*(dot(dx,dx)+dot(dy,dy)),.18))));
  writeSurface(s);
  // How many pixels this spot has moved, as people-shaders.js tells it. An eye
  // that shines needs the same place for its light.
  if(known>.5&&then.w>0.&&s.kind==${KIND.SKIN}){
    vec4 here=cleanViewProj*vec4(w,1.);
    vec2 way=(then.xy/then.w-here.xy/here.w)*.5*screen.xy;
    gEmit=vec3(min(abs(way),vec2(6e4)),1.+(way.x<0.?1.:0.)+(way.y<0.?2.:0.));
  }
}
`
