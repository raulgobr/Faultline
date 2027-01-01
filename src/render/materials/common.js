// Helpers for all material files. Needs frameBlock, mathGLSL and surfaceGLSL.
// Name in GLSL and width in metres of each photographed layer, by the name of its files and in the order of
// public/art/pbr/manifest.json.
const layers={
  asphalt:['ASPHALT',1.85],asphaltPatched:['ASPHALT_PATCHED',1.85],concrete:['CONCRETE',3],concreteRough:['CONCRETE_ROUGH',.8],
  sidewalk:['SIDEWALK',2.4],brick:['BRICK',2],limestone:['LIMESTONE',2],metalPanel:['METAL_PANEL',2],
  roofing:['ROOFING',1.9],grass:['GRASS',1.4],soil:['SOIL',1.3],rubble:['RUBBLE',2],
  bark:['BARK',2.15],woodPlanks:['PLANKS',1],rust:['RUST',2.2],plasterInterior:['PLASTER',2],
  brickOld:['BRICK_OLD',2],stucco:['STUCCO',2],sandstone:['SANDSTONE',3],granite:['GRANITE',1],
  corrugated:['CORRUGATED',2.6],shingles:['SHINGLES',2],clayTiles:['CLAY_TILES',2.5],gravel:['GRAVEL',1],
  fabric:['FABRIC',.27],leather:['LEATHER',.24],barkPlane:['BARK_PLANE',1.1],litter:['LITTER',1.26],
  // Twigs with their outline in the alpha, see forest.js. Not a surface that repeats.
  needles:['TWIGS',1]
}
export const PBR_LAYERS=Object.keys(layers)
export const TILE_METRES=Object.fromEntries(PBR_LAYERS.map(name=>[name,layers[name][1]]))
const number=x=>Number.isInteger(x)?x+'.':String(x)

export const materialUniforms=`
uniform sampler2DArray pbrColor,pbrDetail;
uniform vec4 pbrMean[${PBR_LAYERS.length}];   // average linear colour and roughness of each layer
uniform sampler2D turbulence,labels,leaves,interiors,stores,glassMap,officeView,cabinFine,historyMap,excavationMap;
uniform float device,mover,excavation;
uniform float silt;          // 1 where powder on the ground is the mud of a flood
${PBR_LAYERS.map((name,i)=>`const int ${layers[name][0]}=${i};`).join('\n')}
const float pieceTile[${PBR_LAYERS.length}]=float[${PBR_LAYERS.length}](${PBR_LAYERS.map(name=>number(TILE_METRES[name])).join(',')}); // width of a layer in metres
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
// by its own mean, so any tint keeps its brightness. st.y grows towards the
// top of the picture, along the bitangent. The rows are stored from the top.
void pbr(inout Surface s,int layer,vec2 st,vec3 tangent,vec3 bitangent,float strength){
  vec3 at=vec3(st.x,-st.y,float(layer));
  vec3 c=texture(pbrColor,at).rgb;
  vec4 d=texture(pbrDetail,at);
  vec4 mean=pbrMean[layer];
  s.albedo*=mix(vec3(1.),clamp(c/max(mean.rgb,.01),0.,3.),strength);
  s.rough=clamp(d.b,.04,1.);
  bump(s,-(d.rg*2.-1.)*strength,tangent,bitangent);
}
`
