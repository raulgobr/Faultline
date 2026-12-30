// What tops a column of the block map. PLAIN and up stand above the street.
// TREE is ground below a crown. Towers add their facade style (0 to 5) to
// TOWER, apartment houses also BRICK.
export const SURFACE={WATER:0,ROAD:1,PAVING:2,GRASS:3,DECK:4,TREE:5,PLAIN:6,BRICK:8,TOWER:16}
// Flags beside the style in the same byte.
export const MORE_WINDOWS=32,TALL_SILL=64

// Average wall colour and window rhythm of a building, for its mirror image
// and the light it throws back. The facade material draws these numbers from
// the same four random values per building, so keep the two in step
// (materials/facade-layout.js and facade-walls.js).
const fract=v=>v-Math.floor(v)
// hash12 of glsl.js
export function hash12(x,y){
  const a=fract(x*.1031),b=fract(y*.1031),d=a*(b+33.33)+b*(a+33.33)+a*(a+33.33)
  return fract((a+b+2*d)*(a+d))
}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const scale=(a,s,add=0)=>a.map(v=>v*s+add)

// base: authored colour of the building in linear light.
export function wallOf(b,base){
  const [x,y,z,w]=[3.7,19.1,41.3,67.9].map(k=>hash12(b.index??0,k))
  const kind=SURFACE.TOWER+b.style
  // Mortar, sills and lintels take some of the red out of a brick front.
  if(b.residential)return {kind:kind+SURFACE.BRICK,paint:scale(mix(base,[.37,.34,.3],.33),.95+.25*z)}
  switch(b.style){
    case 1:return {kind,paint:mix([.4,.375,.335],[.3,.305,.3],w)}
    case 2:return {kind,paint:scale(base,.9)}
    case 3:return {kind:kind+(x<.55?0:MORE_WINDOWS),
      paint:y>.55?[.33,.342,.335]:mix([.45,.44,.41],[.37,.375,.365],w)}
    case 4:return {kind,paint:scale(base,.98)}
    case 5:return {kind,paint:scale(base,.22,.022)}
    default:return {kind:kind+(x<.5?0:MORE_WINDOWS)+(y<.55?0:TALL_SILL),
      paint:w>.5?[.38,.39,.4]:scale(base,.22,.022)}
  }
}

// The same layouts for the shaders. A bay is 5.2 m wide, a storey 4 m high.
export const wallGLSL=`
struct CityWall{vec3 paint,panel;vec2 bay;float pier,sill,head,glass;}; // metres, mirror reflectance
CityWall cityWall(int kind,vec3 paint){
  int style=(kind&${SURFACE.BRICK})!=0?6:kind&7;
  bool more=(kind&${MORE_WINDOWS})!=0;
  // Between two floors: more wall, or a panel that runs up from window to window.
  if(style==6)return CityWall(paint,paint,vec2(2.6,4.),.62,.69,3.46,.075);
  if(style==1)return CityWall(paint,paint,vec2(2.6,4.),.29,.89,3.3,.1);
  if(style==2)return CityWall(paint,paint,vec2(2.6,4.),.53,.8,3.12,.085);
  if(style==3)return CityWall(paint,vec3(.062,.065,.066),vec2(more?1.3:2.6,4.),more?.17:.3,.74,3.1,.13);
  if(style==4)return CityWall(paint,paint*.45,vec2(2.6,4.),.44,.92,3.2,.08);
  if(style==5)return CityWall(paint,paint*.75,vec2(1.3,4.),.055,.42,3.04,.12);
  return CityWall(paint,vec3(.055,.062,.066),vec2(more?1.3:1.7333,4.),.032,(kind&${TALL_SILL})!=0?.78:.05,3.14,.19);
}
`
