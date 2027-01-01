import {LANDS,NATURE,OUTER_ROADS} from './world.js'
import {BIOME,FIELDS,RESERVOIR,TERRACES,TREE_LINE,biomeAt,heightAt} from './terrain.js'
import {PASTURES} from './livestock-plan.js'
import {STATIONS} from './cableway-line.js'
import {TRAILS} from './terrain-trails.js'
import {TAU,clamp} from './common.js'
import {KINDS} from './forest-models.js'
import {underLine} from './north-plan.js'

// Where the trees of the open country stand. One pass over a coarse net asks the
// land what grows there and how close together, a second one sets the trees down,
// none nearer to another than its place allows. The same trees every time.
//
// They are numbered along blocks of BLOCK metres and, inside of a block, along
// cells of CELL metres. So whatever lies together in the land lies together in
// every list, and the trees of a cell are a run of numbers: first[c]..first[c+1].
export const BLOCK=128,CELL=16
const SIDE=BLOCK/CELL
export const COLUMNS=Math.ceil((NATURE.right-NATURE.left)/BLOCK),ROWS=Math.ceil((NATURE.bottom-NATURE.top)/BLOCK)
export const BLOCKS=COLUMNS*ROWS,CELLS=BLOCKS*SIDE*SIDE
export const MOST=26000

// Metres that a trunk keeps from what is built.
const FLAT=8,ROAD=6,LINE=13,STOP=24,LEVEL=5,EDGE=4
// A trunk is inside of its cell all around: whoever looks along a line asks only the
// cells that the line crosses.
const INSIDE=.5
// The cable cars from Highmoor over the shoulder to the summit, and a box around them.
const CABLE=STATIONS.map(a=>[a.x,a.z])
const ROPES={left:Math.min(...CABLE.map(a=>a[0])),right:Math.max(...CABLE.map(a=>a[0])),top:Math.min(...CABLE.map(a=>a[1])),bottom:Math.max(...CABLE.map(a=>a[1]))}
const nearCable=(x,z,more)=>within(ROPES,x,z,STOP+more)&&
  (lineAway(CABLE,x,z)<LINE+more||CABLE.some(([a,b])=>(x-a)**2+(z-b)**2<(STOP+more)**2))
// The lake is a place that people go to, as are the villages and the roads.
const LAKE={x:-430,z:-1370,rx:135,rz:175}

const hash=(i,j,seed)=>{
  let n=Math.imul(i+seed*7919,374761393)^Math.imul(j-seed*1013,668265263)
  n=Math.imul(n^(n>>>13),1274126177)
  return ((n^(n>>>16))>>>0)/4294967296
}
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
// 0 to 1, one octave.
function noise(x,z,seed){
  const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j)
  const a=hash(i,j,seed),b=hash(i+1,j,seed),c=hash(i,j+1,seed),d=hash(i+1,j+1,seed)
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v
}
// Metres, squared, to a rectangle.
function beside(a,x,z){
  const u=x<a.left?a.left-x:x>a.right?x-a.right:0,w=z<a.top?a.top-z:z>a.bottom?z-a.bottom:0
  return u*u+w*w
}
function lineAway(line,x,z){
  let least=Infinity
  for(let i=1;i<line.length;i++){
    const [ax,az]=line[i-1],[bx,bz]=line[i],dx=bx-ax,dz=bz-az
    const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1)
    least=Math.min(least,(x-ax-t*dx)**2+(z-az-t*dz)**2)
  }
  return Math.sqrt(least)
}
const inBasin=(x,z,play)=>((x-RESERVOIR.x)/(RESERVOIR.rx+play))**2+((z-RESERVOIR.z)/(RESERVOIR.rz+play))**2<1

// The squares of PATCH metres that a footpath touches, and those around them.
const PATCH=2,ACROSS=Math.ceil((NATURE.right-NATURE.left)/PATCH),patchOf=(x,z)=>Math.floor((z-NATURE.top)/PATCH)*ACROSS+Math.floor((x-NATURE.left)/PATCH)
let paths=null
function pathsOf(){
  const marked=new Uint8Array(ACROSS*(Math.ceil((NATURE.bottom-NATURE.top)/PATCH)+1))
  for(const line of TRAILS)for(let n=1;n<line.length;n++){
    const [ax,az]=line[n-1],[bx,bz]=line[n],steps=Math.ceil(Math.hypot(bx-ax,bz-az)/PATCH)||1
    for(let k=0;k<=steps;k++)for(const i of [-PATCH,0,PATCH])for(const j of [-PATCH,0,PATCH])
      marked[patchOf(ax+(bx-ax)*k/steps+i,az+(bz-az)*k/steps+j)]=1
  }
  return marked
}
export const onPath=(x,z)=>(paths??=pathsOf())[patchOf(x,z)]===1

const within=(a,x,z,m)=>x>a.left-m&&x<a.right+m&&z>a.top-m&&z<a.bottom+m
// Nothing grows on roads and squares, on level places, in fields, under the cable,
// in the reservoir and around its wall, and below the power line. With `more` metres around all of that.
export function isKeptFree(x,z,more=0){
  for(const a of LANDS)if(within(a,x,z,FLAT+more))return true
  for(const a of OUTER_ROADS)if(within(a,x,z,ROAD+more))return true
  for(const a of FIELDS)if(within(a,x,z,EDGE+more))return true
  for(const a of PASTURES)if(a.rails&&within(a,x,z,2+more))return true
  for(const t of TERRACES)if((x-t.x)**2+(z-t.z)**2<(t.r+LEVEL+more)**2)return true
  if(nearCable(x,z,more)||underLine(x,z,more))return true
  const {dam}=RESERVOIR
  if(Math.abs(x-dam.x)<dam.wide*.5+14+more&&z>dam.z-40-more&&z<dam.z+46+more)return true
  return inBasin(x,z,more-14)||inBasin(x,z,12+more)&&(more>0||heightAt(x,z)<RESERVOIR.level+2)
}

// --- how close together ---------------------------------------------------------
const NET=20
const GROUND={NONE:0,WOOD:1,OPEN:2,ROCK:3,YOUNG:4}
// Metres to the nearest thing that people have built, or to the lake.
const HOMES=LANDS.filter(a=>a.bottom<=-420)
function homeAway(x,z){
  let least=Math.max(0,(Math.sqrt(((x-LAKE.x)/LAKE.rx)**2+((z-LAKE.z)/LAKE.rz)**2)-1)*LAKE.rx)**2
  for(const a of HOMES){
    const d=beside(a,x,z)
    if(d<least)least=d
  }
  return Math.sqrt(least)
}
// Metres between two trees, 0 where none grows, and what kind of ground it is.
// A wood that people walk or drive through is close, a remote one has tall trees
// further apart, because it is seen from the side of the mountain or from the air.
// Whatever looks down on the city from a slope is wood as well, even between rocks.
const answer={gap:0,ground:GROUND.NONE,young:0}
// Where people come, small trees fill the wood between the trunks: so many in a
// square of the net, down to none SHOWN metres from there.
const YOUNG=3.4,SHOWN=210,SLIM=2.6
const STEEP=[.95,1.55]          // slopes at which trees on rock become fewer, and end
function gapAt(x,z){
  answer.gap=answer.young=0
  answer.ground=GROUND.NONE
  const h=heightAt(x,z)
  if(h<.7||h>TREE_LINE+16)return answer
  const biome=biomeAt(x,z)
  if(biome!==BIOME.WOOD&&biome!==BIOME.MEADOW&&biome!==BIOME.ROCK)return answer
  const thin=smooth((h-TREE_LINE+62)/72)
  if(noise(x/33,z/33,9)<thin*.72)return answer
  if(biome===BIOME.WOOD){
    const home=homeAway(x,z)
    answer.ground=GROUND.WOOD
    // Glades, and a wood that opens towards its upper edge.
    if(noise(x/47,z/47,3)>.87)return answer
    answer.gap=5.2+1.2*noise(x/60,z/60,5)+smooth((home-40)/170)*1.8+smooth((home-260)/330)*.9+thin*2
    answer.young=YOUNG*(1-smooth(home/SHOWN))*(.35+1.3*noise(x/29,z/29,33))
    return answer
  }
  const group=noise(x/38,z/38,12),high=smooth((h-34)/40)
  if(biome===BIOME.MEADOW){
    answer.ground=GROUND.OPEN
    // Single trees and small groups down in the valley.
    if(group>.76-.42*high)answer.gap=9+2.5*high
    else if(group>.52-.3*high)answer.gap=high>.5?19:31
    return answer
  }
  const slope=Math.sqrt((heightAt(x+8,z)-heightAt(x-8,z))**2+(heightAt(x,z+8)-heightAt(x,z-8))**2)/16
  if(group<.22+.78*smooth((slope-STEEP[0])/(STEEP[1]-STEEP[0])))return answer
  answer.ground=GROUND.ROCK
  answer.gap=9+5*(1-group)
  return answer
}

// --- which one ------------------------------------------------------------------
const NAMES=Object.keys(KINDS),number=name=>KINDS[name].index
const [SPRUCE,PINE,LARCH,BIRCH,BEECH,DEAD]=['spruce','pine','larch','birch','beech','dead'].map(number)
function kindAt(x,z,h,ground,dice){
  if(dice<.018)return DEAD
  dice=(dice-.018)/.982
  if(ground===GROUND.YOUNG)return h<80?dice<.5?SPRUCE:dice<.76?BEECH:BIRCH:dice<.8?SPRUCE:LARCH
  if(ground===GROUND.ROCK)return dice<.78?PINE:h>120?LARCH:SPRUCE
  if(ground===GROUND.OPEN)return h>95?dice<.6?SPRUCE:LARCH:dice<.42?BIRCH:dice<.68?BEECH:dice<.86?PINE:SPRUCE
  if(h>TREE_LINE-70&&dice<.2+.5*smooth((h-TREE_LINE+70)/60))return LARCH
  // Dry backs of the hills carry pine, damp hollows birch, good low ground beech.
  const dry=noise(x/96,z/96,21),rich=noise(x/125,z/125,27)
  if(dry>.68&&h<150)return dice<.8?PINE:SPRUCE
  if(h<74){
    if(rich>.7)return dice<.72?BEECH:dice<.84?BIRCH:SPRUCE
    if(rich<.2)return dice<.5?BIRCH:dice<.7?PINE:SPRUCE
    if(dice<.09)return BIRCH
    if(dice<.15)return BEECH
  }
  return dice<.93?SPRUCE:LARCH
}
// Height in metres. Up at the tree line they stay small.
function heightOf(kind,h,ground,dice){
  if(ground===GROUND.YOUNG)return 2.6+5*dice*dice
  const [low,high]=KINDS[NAMES[kind]].high,poor=smooth((h-TREE_LINE+85)/95)
  const share=.22+.62*dice+(ground===GROUND.WOOD?.16:-.1)
  return (low+(high-low)*clamp(share,0,1))*(1-.55*poor)
}

// --- the pass -------------------------------------------------------------------
export const WIDE=COLUMNS*SIDE,DEEP=ROWS*SIDE     // cells
export const cellAt=(i,j)=>((j>>3)*COLUMNS+(i>>3))*SIDE*SIDE+(j&7)*SIDE+(i&7)
export const cellOf=(x,z)=>cellAt(clamp(Math.floor((x-NATURE.left)/CELL),0,WIDE-1),clamp(Math.floor((z-NATURE.top)/CELL),0,DEEP-1))
// In the precision of the lists, or a tree at an edge would be in two cells.
const inCell=(v,from)=>{
  const k=Math.floor((v-from)/CELL)*CELL+from
  return Math.fround(clamp(v,k+INSIDE,k+CELL-INSIDE))
}
// Candidates in a random order all over the land, so that the limit thins out
// everything alike and does not cut off the south.
function scatter(){
  const across=Math.ceil((NATURE.right-NATURE.left)/NET),down=Math.ceil((NATURE.bottom-NATURE.top)/NET)
  const room=MOST*2,heads=new Int32Array(CELLS).fill(-1),next=new Int32Array(room),grounds=new Uint8Array(room),groves=[]
  const xs=new Float32Array(room),zs=new Float32Array(room)
  let count=0
  const set=(x,z,ground)=>{
    if(count===room)return
    const c=cellOf(x,z)
    next[count]=heads[c]
    heads[c]=count
    xs[count]=x;zs[count]=z;grounds[count++]=ground
  }
  const crowded=(x,z,gap)=>{
    const u=x-NATURE.left,w=z-NATURE.top,i0=Math.max(0,Math.floor((u-gap)/CELL)),i1=Math.min(WIDE-1,Math.floor((u+gap)/CELL))
    const j0=Math.max(0,Math.floor((w-gap)/CELL)),j1=Math.min(DEEP-1,Math.floor((w+gap)/CELL))
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)for(let k=heads[cellAt(i,j)];k>=0;k=next[k])
      if((xs[k]-x)**2+(zs[k]-z)**2<gap*gap)return true
    return false
  }
  for(let j=0;j<down;j++)for(let i=0;i<across;i++){
    const x0=NATURE.left+i*NET,z0=NATURE.top+j*NET,{gap,ground,young}=gapAt(x0+NET*.5,z0+NET*.5)
    if(young>.3)groves.push(i,j,young)
    if(!gap)continue
    // A single tree in a wide meadow does not stand in every square.
    if(gap>20&&hash(i,j,73)>.42)continue
    const tries=Math.max(1,Math.round(NET*NET/(gap*gap)*1.5)),kept=isKeptFree(x0+NET*.5,z0+NET*.5,NET*.75)
    for(let k=0;k<tries;k++){
      const x=inCell(x0+hash(i*31+k,j,71)*NET,NATURE.left),z=inCell(z0+hash(i*31+k,j,72)*NET,NATURE.top)
      if(x<NATURE.left+6||x>NATURE.right-6||z<NATURE.top+6||onPath(x,z)||crowded(x,z,gap)||kept&&isKeptFree(x,z))continue
      set(x,z,ground)
    }
  }
  // The small ones come last and take the room that is left.
  for(let n=0;n<groves.length;n+=3){
    const i=groves[n],j=groves[n+1],x0=NATURE.left+i*NET,z0=NATURE.top+j*NET
    for(let k=Math.floor(groves[n+2]+hash(i,j,76));k>0;k--){
      const x=inCell(x0+hash(i*31+k,j,74)*NET,NATURE.left),z=inCell(z0+hash(i*31+k,j,75)*NET,NATURE.top)
      if(x>NATURE.left+6&&x<NATURE.right-6&&!onPath(x,z)&&!crowded(x,z,SLIM)&&!isKeptFree(x,z))set(x,z,GROUND.YOUNG)
    }
  }
  return {count,xs,zs,grounds}
}

// {count, x, y, z, size, kind, state, yaw, first}: `size` is the height of a tree
// in metres, `kind` the index of its KINDS, `state` 0 stands, 1 burns, 2 burnt,
// 3 down, 4 gone. (x,y,z) is the foot of the trunk.
export function placeTrees(most=MOST){
  const {count:all,xs,zs,grounds}=scatter(),share=Math.min(1,most/Math.max(1,all))
  // By cells: first how many there are in each, then everybody to his place.
  const cells=new Int32Array(all).fill(-1),first=new Int32Array(CELLS+1)
  let count=0
  for(let n=0;n<all;n++){
    if(heightAt(xs[n],zs[n])<.7||share<1&&hash(n,17,81)>share||count>=most)continue
    first[(cells[n]=cellOf(xs[n],zs[n]))+1]++
    count++
  }
  for(let c=0;c<CELLS;c++)first[c+1]+=first[c]
  const list=()=>new Float32Array(count),free=first.slice()
  const trees={count,x:list(),y:list(),z:list(),size:list(),kind:new Uint8Array(count),state:new Uint8Array(count),yaw:list(),first}
  for(let n=0;n<all;n++)if(cells[n]>=0)plant(trees,free[cells[n]]++,xs[n],zs[n],grounds[n],n)
  return trees
}
function plant(trees,i,x,z,ground,n){
  const y=heightAt(x,z),kind=kindAt(x,z,y,ground,hash(n,3,91))
  const u=heightAt(x+2,z)-heightAt(x-2,z),w=heightAt(x,z+2)-heightAt(x,z-2)
  trees.x[i]=x
  trees.z[i]=z
  trees.kind[i]=kind
  trees.size[i]=heightOf(kind,y,ground,hash(n,5,92))
  trees.yaw[i]=hash(n,7,93)*TAU
  // The lower side of the foot reaches into the slope.
  trees.y[i]=y-Math.min(.5,.022*trees.size[i]*Math.sqrt(u*u+w*w))
}
