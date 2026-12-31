import {TRACKS} from '../game/tracks.js'
// GLSL shared by all modules in src/render. Light is linear and HDR. A white
// wall in full noon sun has a radiance of about 4.

// Values of Surface.kind. The renderer adds MOVING for things that move.
// SHADED is solid too, in a recess that the sun does not reach.
export const KIND={SOLID:0,LEAF:1,SKIN:2,DEVICE:3,MOVING:4,WATER:5,SHADED:6}

// Matches FrameState in frame.js. Every program can include this block.
export const frameBlock=`
layout(std140) uniform Frame{
  mat4 viewProj;       // world to clip, with this frame's jitter. Draw with this.
  mat4 invViewProj;    // its inverse, for positions from depth
  mat4 cleanViewProj;  // world to clip without jitter
  mat4 prevViewProj;   // last frame, without jitter
  mat4 view;           // world to camera
  mat4 proj;           // camera to clip, with jitter
  mat4 invDevice;      // clip to camera space for the hand-held device
  mat4 sunVP[3];       // world to shadow clip: 0 close-up, 1 city, 2 far shore
  vec3 eye; float time;
  vec3 sun; float sunOn;        // direction towards the sun
  vec3 sunColor; float visor;   // sun irradiance divided by pi. The vision mask, see visor.js
  vec4 screen;                  // width, height, 1/width, 1/height of the render targets
  vec4 jitter;                  // clip-space jitter: this frame xy, last frame zw
  vec4 climate;                 // evening light, cloud cover, wetness, sun strength
  vec3 rightDir; float tanX;    // camera axes and tangents of the half angles
  vec3 upDir; float tanY;
  float quality, slow, frameIndex, cameraCut; // quality 0 low, 1 medium, 2 high
  vec4 hour;                    // night, thunderstorm, lightning right now, share of the city with power
  uvec4 powerBits[32];          // blocks with power, see power-bits.js
};
`

export const lightBlock=`
layout(std140) uniform Lights{
  vec4 lightPlace[32]; // position, radius of influence in metres
  vec4 lightPower[32]; // colour times intensity: radiance on a white wall 1 m away. a = how far the air shows it
  ivec4 lightCount;    // number of lights, 1 when light 0 has a shadow map, the first beam, number of beams
  vec4 lightBeam[32];  // way of a beam and the cosine of its half angle, below -1 for a bulb
};
`

// The ways of moving bodies since the last picture, from src/game/tracks.js.
export const trackBlock=`
layout(std140) uniform Tracks{vec4 track[${TRACKS*3}];};
vec3 placeBefore(vec3 p,int number){
  vec4 h=vec4(p,1.);
  return vec3(dot(track[number*3],h),dot(track[number*3+1],h),dot(track[number*3+2],h));
}
`

export const mathGLSL=`
const float PI=3.14159265;
float sq(float x){return x*x;}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 toLinear(vec3 c){return mix(c/12.92,pow(max((c+.055)/1.055,0.),vec3(2.4)),step(.04045,c));}
vec3 toDisplay(vec3 c){c=max(c,0.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
float hash12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
// Interleaved gradient noise. Pass frameIndex to animate it under temporal filtering.
float ign(vec2 px,float frame){return fract(52.9829189*fract(dot(px+5.588238*mod(frame,64.),vec2(.06711056,.00583715))));}
mat3 basisAround(vec3 n){
  float s=n.z>=0.?1.:-1.,a=-1./(s+n.z),b=n.x*n.y*a;
  return mat3(vec3(1.+s*n.x*n.x*a,s*b,-s*n.x),vec3(b,s+n.y*n.y*a,-n.y),n);
}
`

// Physically based reflection. `alpha` is roughness squared.
export const brdfGLSL=`
float ggxD(float nh,float a){float d=(nh*a*a-nh)*nh+1.;return a*a/(PI*d*d);}
float ggxV(float nv,float nl,float a){
  return .5/max(nl*sqrt((nv-nv*a*a)*nv+a*a)+nv*sqrt((nl-nl*a*a)*nl+a*a),1e-5);
}
vec3 fresnel(vec3 f0,float u){return f0+(clamp(50.*f0.g,0.,1.)-f0)*pow(1.-u,5.);}
// Split-sum approximation of the environment BRDF (Karis).
vec3 envBRDF(vec3 f0,float rough,float nv){
  vec4 r=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);
  float a=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y;
  vec2 ab=vec2(-1.04,1.04)*a+r.zw;
  return f0*ab.x+ab.y*clamp(50.*f0.g,0.,1.);
}
`

// What a material describes, and how it is stored in the four targets.
//   gAlbedo  sRGB8 A8   linear base colour, reflectance code
//   gNormal  RGBA16F    normal scaled by cavity occlusion, kind + roughness
//   gEmit    R11G11B10F emitted radiance, or how far a spot on a person moved
//   gTrack   R8         number of the moving body, see src/game/tracks.js
const packing=`
float packReflectance(float metal,float f0){return metal>.5?1.:clamp(f0/.4,0.,1.)*.9;}
`
export const surfaceGLSL=`
struct Surface{
  vec3 albedo;  // linear base colour. Keep it between .02 and .9
  float rough;  // perceptual roughness, .03 mirror to 1 chalk
  float metal;  // 0 or 1
  float f0;     // mirror reflectance of non-metals: .04 most, .02 water, .08-.3 coated glass
  vec3 normal;  // world space, unit length
  vec3 emit;    // emitted radiance, same scale as sunlit surfaces
  float ao;     // cavity occlusion, 1 = open
  int kind;     // see KIND
};
${packing}
layout(location=0) out vec4 gAlbedo;
layout(location=1) out vec4 gNormal;
layout(location=2) out vec3 gEmit;
layout(location=3) out float gTrack;
void writeSurface(Surface s){
  gAlbedo=vec4(clamp(s.albedo,0.,1.),packReflectance(s.metal,s.f0));
  gNormal=vec4(normalize(s.normal)*(.25+.75*clamp(s.ao,0.,1.)),float(s.kind)+clamp(s.rough,.0,1.)*.98);
  gEmit=max(s.emit,0.);
  gTrack=0.;
}
`
// Reading the targets back. Needs frameBlock.
export const readGLSL=`
uniform sampler2D gAlbedoMap,gNormalMap,gEmitMap,gDepthMap;
struct Pixel{vec3 albedo,normal,emit,world,f0;float rough,metal,ao,depth;int kind;};
// Position from a depth buffer value. Distances are metres from the eye.
vec3 worldAt(vec2 uv,float depth){vec4 p=invViewProj*vec4(vec3(uv,depth)*2.-1.,1.);return p.xyz/p.w;}
float viewDistance(float depth){float z=depth*2.-1.;return proj[3][2]/(proj[2][2]+z);}
Pixel readPixel(ivec2 px){
  Pixel p;
  vec4 a=texelFetch(gAlbedoMap,px,0),n=texelFetch(gNormalMap,px,0);
  p.depth=texelFetch(gDepthMap,px,0).r;
  p.kind=int(n.w);
  // People carry their motion there, see people-shaders.js.
  p.emit=p.kind==2?vec3(0.):texelFetch(gEmitMap,px,0).rgb;
  p.rough=clamp(fract(n.w)/.98,.03,1.);
  float len=length(n.xyz);
  p.normal=n.xyz/max(len,1e-4);
  p.ao=clamp((len-.25)/.75,0.,1.);
  p.metal=step(.95,a.a);
  p.albedo=a.rgb*(1.-p.metal);
  p.f0=mix(vec3(a.a/.9*.4),a.rgb,p.metal);
  p.world=worldAt((vec2(px)+.5)*screen.zw,p.depth);
  return p;
}
`
