import {BIOME} from '../game/terrain.js'
import {LINE_SEEN} from '../game/terrain-trails.js'

// The maps that the material of the open country reads, one texel per point of a
// grid of heights. Weights run smoothly from point to point, and the material
// gives their borders a ragged edge of its own.
export function texture(gl,internal,wide,deep,format,type,data,mode){
  const t=gl.createTexture()
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D,t)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
  gl.texImage2D(gl.TEXTURE_2D,0,internal,wide,deep,0,format,type,data)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,4)
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,mode],[gl.TEXTURE_MAG_FILTER,mode],
    [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
  return t
}
// One texel for every kind of ground, as four bytes: red first.
const texels=table=>{
  const bytes=new Uint8Array(32)
  for(const [kind,channel] of table)bytes[kind*4+channel]=255
  return new Uint32Array(bytes.buffer)
}
function paint(kinds,table){
  const out=new Uint32Array(kinds.length)
  for(let i=0;i<out.length;i++)out[i]=table[kinds[i]]
  return new Uint8Array(out.buffer)
}
// red wood, green rock, blue snow, alpha field
const KINDS=texels([[BIOME.WOOD,0],[BIOME.ROCK,1],[BIOME.SNOW,2],[BIOME.CROP,3]])
export const paintOf=kinds=>paint(kinds,KINDS)
// red sand and lake bed, green and blue the next footpath: see beside()
const SHORES=texels([[BIOME.BEACH,0],[BIOME.WATER,0]])
export function waysOf(kinds,grid,trails){return beside(paint(kinds,SHORES),1,grid,trails)}
// red and green the next stream, blue how much water it has gathered on its way, alpha
// how many metres it falls on every metre
export function brooksOf(grid,streams){return beside(new Uint8Array(grid.wide*grid.deep*4),0,grid,streams,2)}
// How close the next line is, and in the channel after that on which side of it a point
// lies: half of 255 is the line itself. So it can be much narrower than the squares.
function beside(data,channel,{wide,deep,cell,left,top,heights},lines,gathered=0){
  const r=LINE_SEEN,to=v=>Math.round(v/cell)
  const high=(x,z)=>heights[Math.min(deep-1,Math.max(0,to(z-top)))*wide+Math.min(wide-1,Math.max(0,to(x-left)))]
  let run=0,fall=0
  // way is the direction of the segment, from and on those at its two ends.
  const mark=(i,j,ax,az,dx,dz,way,from,on)=>{
    if(i<0||j<0||i>=wide||j>=deep)return
    let x=left+i*cell-ax,z=top+j*cell-az
    const t=Math.min(1,Math.max(0,(x*dx+z*dz)/(dx*dx+dz*dz||1)))
    x-=t*dx
    z-=t*dz
    const away=Math.hypot(x,z)/r,near=(1-away)*255,k=(j*wide+i)*4+channel
    if(near<=data[k])return
    // Outside of a bend both segments are equally close: what counts is the way between them.
    const [sx,sz]=t===0?from:t===1?on:way
    data[k]=near
    data[k+1]=127.5*(1+(x*sz<z*sx?-away:away))
    if(!gathered)return
    data[k+gathered]=Math.min(255,run*.4)
    data[k+gathered+1]=Math.min(255,Math.max(0,fall*255))
  }
  for(const line of lines){
    const ways=line.slice(1).map(([x,z],n)=>{const dx=x-line[n][0],dz=z-line[n][1],len=Math.hypot(dx,dz)||1;return [dx/len,dz/len]})
    const between=(a,b)=>a&&b?[a[0]+b[0],a[1]+b[1]]:a??b
    run=0
    for(let n=1;n<line.length;n++){
      const [ax,az]=line[n-1],[bx,bz]=line[n],way=ways[n-1],from=between(ways[n-2],way),on=between(way,ways[n])
      if(gathered)fall=(high(ax,az)-high(bx,bz))/Math.hypot(bx-ax,bz-az,1)
      for(let j=to(Math.min(az,bz)-r-top);j<=to(Math.max(az,bz)+r-top);j++)
        for(let i=to(Math.min(ax,bx)-r-left);i<=to(Math.max(ax,bx)+r-left);i++)mark(i,j,ax,az,bx-ax,bz-az,way,from,on)
      run+=Math.hypot(bx-ax,bz-az)
    }
  }
  return data
}
