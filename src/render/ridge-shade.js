import {groundGrid} from '../game/terrain.js'

// Which ground lies in the shadow of the mountains. Every sixteen metres of the open
// country have the height below which a ridge keeps the sun out. One sweep away from
// the sun works it out, a few milliseconds for each look, and a pixel reads it once.
// The shadow maps hold what stands on the ground, see shadows.js, but not the ground.
const CELL=16,OPEN=-900

// {heights,wide,deep}: as many rows from north to south as `grid` has every CELL metres.
export function ridgeRoofs(sun,grid){
  const n=Math.round(CELL/grid.cell),wide=Math.floor((grid.wide-1)/n)+1,deep=Math.floor((grid.deep-1)/n)+1
  const flat=Math.hypot(sun.x,sun.z)||1e-6,dx=sun.x/flat,dz=sun.z/flat,fall=sun.y/flat*n*grid.cell
  // Step by step along the longer way, a row or a column at a time.
  const rows=Math.abs(dz)>=Math.abs(dx),along=rows?dz:dx,side=(rows?dx:dz)/Math.abs(along),drop=fall/Math.abs(along)
  const lines=rows?deep:wide,length=rows?wide:deep,towards=Math.sign(along)
  const heights=new Float32Array(wide*deep)
  const ground=(line,k)=>rows?grid.heights[line*n*grid.wide+k*n]:grid.heights[k*n*grid.wide+line*n]
  const at=(line,k)=>rows?line*wide+k:k*wide+line
  for(let s=0;s<lines;s++){
    const line=towards<0?s:lines-1-s,last=line+towards
    for(let k=0;k<length;k++){
      const q=k+side,i=Math.floor(q),f=q-i
      let roof=OPEN
      if(s&&i>=0&&i+1<length){
        const a=Math.max(ground(last,i),heights[at(last,i)]),b=Math.max(ground(last,i+1),heights[at(last,i+1)])
        roof=a*(1-f)+b*f-drop
      }
      heights[at(line,k)]=Math.max(OPEN,roof)
    }
  }
  return {heights,wide,deep,cell:n*grid.cell}
}

export const ridgeGLSL=`
uniform sampler2D ridgeMap;   // height below which the mountains keep the sun out
uniform vec4 ridgeArea;       // west and north edge, 1 / size
float ridgeRoof(vec2 xz){
  vec2 st=(xz-ridgeArea.xy)*ridgeArea.zw;
  return any(greaterThan(abs(st-.5),vec2(.499)))?${OPEN}.:textureLod(ridgeMap,st,0.).r;
}
float ridgeLight(vec3 p){return smoothstep(-2.5,3.,p.y-ridgeRoof(p.xz));}
`
export class RidgeShade{
  constructor(ctx){
    this.ctx=ctx
    this.texture=ctx.gl.createTexture()
    this.area=[0,0,1,1]
    this.write(1,1,new Float32Array([OPEN]))
  }
  setSun(sun){
    const grid=groundGrid(),{heights,wide,deep,cell}=ridgeRoofs(sun,grid)
    // The first texel has its middle where the grid begins.
    this.area=[grid.left-cell*.5,grid.top-cell*.5,1/(wide*cell),1/(deep*cell)]
    this.write(wide,deep,heights)
  }
  write(wide,deep,heights){
    const {gl}=this.ctx
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,this.texture)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R16F,wide,deep,0,gl.RED,gl.FLOAT,heights)
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
      [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
  }
  bind(program){return program.tex('ridgeMap',this.texture).set('ridgeArea',...this.area)}
}
