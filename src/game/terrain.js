import {vec,clamp} from './common.js'
import {LANDS,NATURE} from './world.js'
import {HEIGHTS,BIOMES} from './terrain-data.js'
import {unpack} from './terrain-file.js'
import {PASTURES} from './livestock-plan.js'

// The open country in the north: mountains, woods, a lake and a shore. It is one
// grid of heights, STEP metres apart, that tools/terrain/bake.mjs has worked out
// with running water and sliding rock. Two triangles fill every square, cut from
// its north-west corner to the south-east one, for the picture as well as for
// the solver, so whoever asks heightAt() stands exactly on what is drawn.
// The flat pieces of world.js lie in it at y=0, and the ground meets their edge.
export const STEP=5
// The grid goes on for a while behind the end of the world: nobody gets there,
// but whoever stands at the end looks out on it. world.js reads this module
// before its own, so the box of NATURE stands here in numbers.
const SEAM=150
export const GRID={left:-1500-SEAM,top:-2400-SEAM,wide:(3000+2*SEAM)/STEP+1,deep:(1830+SEAM)/STEP+1}
export const GRAIN=1/16              // metres: heights in the file are whole numbers of these
// The coarser grid for whatever spreads over the country, such as fire: see terrainGrid().
export const CELL=10
// Level places for buildings that stand on a slope: height `y` within `r` metres.
export const TERRACES=[
  {id:'summit',x:-60,z:-1955,r:34,y:392},      // observatory and the upper station
  {id:'shoulder',x:20,z:-1772,r:24,y:176},     // the station halfway up
  {id:'lookout',x:-890,z:-1330,r:9,y:58},      // fire watch above Pinewood
  {id:'crag',x:1175,z:-1120,r:10,y:64}         // the old tower above Goldfield
]
// A basin with a gorge in its southern rim, and the wall that closes it.
export const RESERVOIR={x:505,z:-1480,rx:125,rz:130,level:26,dam:{x:505,z:-1350,wide:92,high:32}}

const {left:LEFT,top:TOP,wide,deep}=GRID
let grid=null,kinds=null,coarse=null
function build(){
  const whole=unpack(HEIGHTS,wide*deep,wide)
  grid=new Float32Array(wide*deep)
  for(let i=0;i<grid.length;i++)grid[i]=whole[i]*GRAIN
}
// {heights, wide, deep, cell, left, top}: rows from north to south, columns from
// west to east. This is the ground itself, with the seam around the world.
export function groundGrid(){
  if(!grid)build()
  return {heights:grid,wide,deep,cell:STEP,left:LEFT,top:TOP}
}
// The same for NATURE alone, without the seam, every CELL metres: for whatever
// spreads over the country. The solver has its own, see flat-seam.js.
export const terrainGrid=()=>coarse??=cut(CELL)
function cut(cell){
  if(!grid)build()
  const n=cell/STEP,w=(NATURE.right-NATURE.left)/cell+1,d=(NATURE.bottom-NATURE.top)/cell+1,seam=SEAM/STEP,heights=new Float32Array(w*d)
  for(let j=0;j<d;j++)for(let i=0;i<w;i++)heights[j*w+i]=grid[(j*n+seam)*wide+i*n+seam]
  return {heights,wide:w,deep:d,cell,left:NATURE.left,top:NATURE.top}
}
export function heightAt(x,z){
  if(!grid)build()
  const u=clamp((x-LEFT)/STEP,0,wide-1.0001),v=clamp((z-TOP)/STEP,0,deep-1.0001)
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*wide+i
  const nw=grid[k],ne=grid[k+1],sw=grid[k+wide],se=grid[k+wide+1]
  return a>b?nw+a*(ne-nw)+b*(se-ne):nw+b*(sw-nw)+a*(se-sw)
}
export function normalAt(x,z,out=vec()){
  const e=STEP*.5
  return out.set(heightAt(x-e,z)-heightAt(x+e,z),STEP,heightAt(x,z-e)-heightAt(x,z+e)).normalize()
}

// What grows there. Everybody who sets something down in the open country asks
// here: the woods, the animals, the fire and the picture of the ground.
export const BIOME={WATER:0,BEACH:1,MEADOW:2,WOOD:3,ROCK:4,SNOW:5,CROP:6,FLAT:7}
export const TREE_LINE=215
// Fields around the farms, as {left,right,top,bottom}. They lie nearly level.
export const FIELDS=[{left:600,right:768,top:-868,bottom:-660},{left:800,right:1010,top:-868,bottom:-660},
  {left:984,right:1130,top:-1190,bottom:-890},{left:480,right:588,top:-986,bottom:-880},{left:600,right:820,top:-1330,bottom:-1204}]
// One number of BIOME for every point of groundGrid().
export function biomeGrid(){return kinds??=grazed(Uint8Array.from(unpack(BIOMES,wide*deep,wide)))}
// Fenced pastures are grass, also in the middle of a field or a wood.
function grazed(grid){
  for(const a of PASTURES)if(a.rails)for(let j=Math.ceil((a.top-TOP)/STEP);TOP+j*STEP<=a.bottom;j++){
    for(let i=Math.ceil((a.left-LEFT)/STEP);LEFT+i*STEP<=a.right;i++)grid[j*wide+i]=BIOME.MEADOW
  }
  return grid
}
export function biomeAt(x,z){
  if(z>=NATURE.bottom||x<NATURE.left||x>NATURE.right||z<NATURE.top)return BIOME.FLAT
  for(const a of LANDS)if(x>=a.left&&x<=a.right&&z>=a.top&&z<=a.bottom)return BIOME.FLAT
  return (kinds??biomeGrid())[Math.round((z-TOP)/STEP)*wide+Math.round((x-LEFT)/STEP)]
}
