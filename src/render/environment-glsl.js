// Reading the sky in shaders, and the same nine-term light on the CPU.
// Values are linear radiance. Irradiance is already divided by pi, so
// diffuse light is albedo times skyIrradiance(n).
export const environmentGLSL=`
uniform sampler2D skyMap;  // equirectangular, u=.5 looks down -Z, v=0 is the zenith
uniform vec3 skySH[9];     // see skyIrradiance for the order
uniform float skyLods;     // mip level that holds roughness 1
uniform vec3 zenithColor,horizonColor,groundColor; // plain averages, for fog
vec2 skyUV(vec3 d){
  // Two-argument atan stays exact at the poles, where acos loses its digits.
  return vec2(.5+.15915494*atan(d.x,1e-20-d.z),.31830989*atan(length(d.xz),d.y));
}
// The picture behind everything, without the sun disc. One texel covers
// about three screen pixels, so a plain lookup shows soft diamonds along the
// clouds. Catmull-Rom keeps them crisp. The four texels around the point
// bound the result, which removes the dark rim it would draw in the blue.
vec3 skyRadiance(vec3 d){
  vec2 size=vec2(textureSize(skyMap,0)),at=skyUV(d)*size-.5,base=floor(at),f=at-base;
  ivec2 lo=ivec2(base),wrap=ivec2(size);
  ivec2 hi=ivec2((lo.x+1)%wrap.x,min(lo.y+1,wrap.y-1));
  lo=ivec2((lo.x+wrap.x)%wrap.x,max(lo.y,0));
  vec3 a=texelFetch(skyMap,lo,0).rgb,b=texelFetch(skyMap,ivec2(hi.x,lo.y),0).rgb;
  vec3 c=texelFetch(skyMap,ivec2(lo.x,hi.y),0).rgb,e=texelFetch(skyMap,hi,0).rgb;
  vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);
  vec2 mid=w1+w2,p0=(base-.5)/size,p1=(base+.5+w2/mid)/size,p2=(base+2.5)/size;
  vec3 sum=textureLod(skyMap,p1,0.).rgb*(mid.x*mid.y)
    +textureLod(skyMap,vec2(p1.x,p0.y),0.).rgb*(mid.x*w0.y)+textureLod(skyMap,vec2(p0.x,p1.y),0.).rgb*(w0.x*mid.y)
    +textureLod(skyMap,vec2(p2.x,p1.y),0.).rgb*(w3.x*mid.y)+textureLod(skyMap,vec2(p1.x,p2.y),0.).rgb*(mid.x*w3.y);
  sum/=mid.x*mid.y+mid.x*(w0.y+w3.y)+mid.y*(w0.x+w3.x);
  return clamp(sum,min(min(a,b),min(c,e)),max(max(a,b),max(c,e)));
}
// Mirror image of the sky for a surface of this roughness. The direct
// highlight of the sun is not in here, the lighting pass adds it.
vec3 envSpecular(vec3 d,float roughness){
  return textureLod(skyMap,skyUV(d),skyLods*sqrt(clamp(roughness,0.,1.))).rgb;
}
vec3 skyIrradiance(vec3 n){
  return max(skySH[0]+skySH[1]*n.y+skySH[2]*n.z+skySH[3]*n.x+skySH[4]*(n.x*n.y)+skySH[5]*(n.y*n.z)
    +skySH[6]*(3.*n.z*n.z-1.)+skySH[7]*(n.x*n.z)+skySH[8]*(n.x*n.x-n.y*n.y),vec3(0.));
}
// The disc is .53 degrees wide. Its real radiance is 46000 times sunColor,
// far more than a half float target or a bloom filter can carry, so it is held
// at 90 times: always white, and still the brightest thing in the frame.
// A sun behind closed cloud (little sunColor) shows no disc at all.
vec3 sunDisc(vec3 d,vec3 sunDir,vec3 sunColor){
  float a=57.29578*length(d-sunDir); // chord, exact where acos(dot) is not
  float open=smoothstep(.2,.8,dot(sunColor,vec3(.2126,.7152,.0722)));
  if(open<=0.||a>9.)return vec3(0.);
  float x=min(a/.265,1.),limb=.4+.6*sqrt(1.-x*x);
  float disc=90.*limb*(1.-smoothstep(.235,.295,a));
  float glow=16.*exp(-a*3.4)+.16*exp(-a*.62)*(1.-a/9.);
  return sunColor*(open*(disc+glow));
}
`

// skyIrradiance(n) in JavaScript. `sh` holds nine RGB triples.
export function skyIrradianceAt(sh,x,y,z,out=[0,0,0]){
  const terms=[1,y,z,x,x*y,y*z,3*z*z-1,x*z,x*x-y*y]
  return out.map((_,c)=>Math.max(0,terms.reduce((sum,t,i)=>sum+t*sh[i*3+c],0)))
}
