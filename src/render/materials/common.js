// Helpers for all material files. Needs frameBlock, mathGLSL and surfaceGLSL.
export const PBR_LAYERS=['asphalt','asphaltPatched','concrete','concreteRough','sidewalk','brick','limestone','metalPanel',
  'roofing','grass','soil','rubble','bark','woodPlanks','rust','plasterInterior']
const names=['ASPHALT','ASPHALT_PATCHED','CONCRETE','CONCRETE_ROUGH','SIDEWALK','BRICK','LIMESTONE','METAL_PANEL',
  'ROOFING','GRASS','SOIL','RUBBLE','BARK','PLANKS','RUST','PLASTER']

export const materialUniforms=`
uniform sampler2DArray pbrColor,pbrDetail;
uniform vec4 pbrMean[16];   // average linear colour and roughness of each layer
uniform sampler2D turbulence,labels,leaves,interiors,stores,glassMap,officeView,historyMap,excavationMap;
uniform float device,mover,excavation;
uniform float silt;          // 1 where powder on the ground is the mud of a flood
${names.map((n,i)=>`const int ${n}=${i};`).join('\n')}
`
export const noiseGLSL=`
float noise21(vec2 p){return hash12(p);}
float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1.,0.)),f.x),mix(hash12(i+vec2(0.,1.)),hash12(i+vec2(1.,1.)),f.x),f.y);
}
// Coverage of a line of the given half width at distance x from its centre.
float lineAA(float x,float halfWidth,float footprint){
  float aa=max(footprint*.7,1e-4);
  return (1.-smoothstep(halfWidth-aa,halfWidth+aa,x))*min(1.,halfWidth/aa+.15);
}
// Tilts the normal by a height slope measured along two unit vectors.
void bump(inout Surface s,vec2 slope,vec3 tangent,vec3 bitangent){
  s.normal=normalize(s.normal-tangent*slope.x-bitangent*slope.y);
}
`
export const materialCommon=noiseGLSL+`
vec3 photo(int layer,vec2 st){return texture(pbrColor,vec3(st,float(layer))).rgb;}
// Photographed variation around the authored colour: the texture is divided
// by its own mean, so any tint keeps its brightness.
void pbr(inout Surface s,int layer,vec2 st,vec3 tangent,vec3 bitangent,float strength){
  vec3 c=texture(pbrColor,vec3(st,float(layer))).rgb;
  vec4 d=texture(pbrDetail,vec3(st,float(layer)));
  vec4 mean=pbrMean[layer];
  s.albedo*=mix(vec3(1.),clamp(c/max(mean.rgb,.01),0.,3.),strength);
  s.rough=clamp(d.b,.04,1.);
  bump(s,-(d.rg*2.-1.)*strength,tangent,bitangent);
}
`
