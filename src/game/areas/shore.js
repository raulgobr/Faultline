import {MAT as M,PITCH,TAU,rot,seeded} from '../common.js'
import {DAMS,WATER} from '../world.js'
import {harborSlips,slipParts} from '../slipway.js'
import {netOf,linkRoom,ROAD,SEA,SEAM,COUNTRY} from './plots.js'
import {kerb,TOP} from './ground.js'
import {leftToField} from './airfield-ground.js'
import {layWay,wayBuilders} from './ways.js'
import {cableDrum,crates,pipeStack} from './power-props.js'

// Around the lots: the quays towards the water, the green verge along the
// outer wall, and the dams. A quay is `work` (concrete, bollards, open edge),
// `walk` (paving and a railing), `green` (a lawn with a path at the water) or
// `bank` (grass down to a slope of boulders). Where the land goes on there is no
// quay: on a seam the paving meets that of the neighbour, and in the open
// country a shoulder of grass or gravel runs out into the meadow.
const quays={fort:'work',docks:'work',refinery:'work',power:'work',oldtown:'walk',pier:'walk',airport:'green',hills:'green',
  cargo:'work',airfield:'bank',concourse:'green',meridian:'walk'}
const STONE=0x999381,CAP=0xc0b29c,STEEL=0x303d42,WET=0x5f5b54,WOOD=0x4b3a2b,APRON=0x85827a,LAWN=0x6f8248
const BEAM=0x7d776d,WALL=0x8b8579,PALE=0xb1aa9b,PAINT=0xc9a64a,ROCK=[0x6d6a64,0x7b776e,0x5f5d5a]
const WALL_HEIGHT=3.1
const horizontal=side=>side%2===1            // an edge or strip that runs along x
const outward=side=>side===0||side===3?-1:1

// A box beside an edge: `inland` metres from it, along the whole run.
function beside(kit,{side,at,from,to},inland,y,deep,high,color,mat,ends=0){
  const across=at-outward(side)*inland,middle=(from+to)*.5,long=to-from-ends*2
  return horizontal(side)?kit.box(middle,y,across,long,high,deep,color,mat):kit.box(across,y,middle,deep,high,long,color,mat)
}
// Something that repeats along a run, at least once, never closer than `gap`.
function along({from,to},gap,use){
  const count=Math.max(1,Math.floor((to-from)/gap))
  for(let n=0;n<count;n++)use(from+(n+.5)*(to-from)/count,n)
}
const at=(run,inland,t)=>{
  const across=run.at-outward(run.side)*inland
  return horizontal(run.side)?[t,across]:[across,t]
}

// The wall down to the water: a ledge, a timber beam and piles for the boats.
function seaWall(kit,run){
  beside(kit,run,-.3,-2.5,.7,4.6,WET,M.CONCRETE)
  beside(kit,run,-.72,-1.25,.2,.42,WOOD,M.WOOD)
  along(run,15,t=>{
    const [x,z]=at(run,-.86,t)
    kit.box(x,-2.35,z,.42,5,.42,WOOD,M.BARK,undefined,'drum')
  })
}
function coping(kit,run,style){
  if(style==='work'){
    beside(kit,run,.55,.36,1.1,.34,STONE,M.CONCRETE)
    beside(kit,run,1.32,TOP+.012,.22,.024,PAINT,M.MARK)
    along(run,19,t=>{
      const [x,z]=at(run,2.3,t)
      kit.box(x,.45,z,.42,.5,.42,STEEL,M.METAL,undefined,'drum')
      kit.box(x,.73,z,.62,.12,.62,STEEL,M.METAL,undefined,'drum')
    })
    return
  }
  beside(kit,run,.55,.384,1.09,.518,STONE,M.CONCRETE)
  beside(kit,run,.55,.673,1.1,.085,CAP,M.CONCRETE)
  beside(kit,run,.43,1.349,.113,.106,STEEL,M.METAL)
  beside(kit,run,.43,.984,.066,.053,STEEL,M.METAL)
  along(run,6,t=>{
    const [x,z]=at(run,.43,t)
    kit.box(x,1.011,z,.13,.688,.13,STEEL,M.METAL)
  })
}
// The city ends at a wall. Nothing gets past it on the ground.
function outerWall(kit,run){
  kit.solid(beside(kit,run,.3,WALL_HEIGHT*.5,.5,WALL_HEIGHT,WALL,M.CONCRETE))
  beside(kit,run,.3,WALL_HEIGHT+.07,.72,.16,PALE,M.CONCRETE)
  beside(kit,run,.62,.55,.2,1.1,PALE,M.CONCRETE)
  along(run,14,t=>{
    const [x,z]=at(run,.62,t)
    kit.box(x,WALL_HEIGHT*.5,z,horizontal(run.side)?.62:.3,WALL_HEIGHT,horizontal(run.side)?.3:.62,PALE,M.CONCRETE)
  })
}

// Grass or gravel that falls from the verge into the open ground outside.
const SHOULDER=11,FALL=.05
function shoulder(kit,run,look){
  const [color,mat]=look.yard??[LAWN,M.GRASS],deep=SHOULDER/Math.cos(FALL),out=outward(run.side)
  const across=run.at+out*SHOULDER*.5,middle=(run.from+run.to)*.5,long=run.to-run.from,y=.22-SHOULDER*.5*Math.tan(FALL)-.2
  if(horizontal(run.side))kit.solid(kit.box(middle,y,across,long,.4,deep,color,mat,rot(out*FALL)))
  else kit.solid(kit.box(across,y,middle,deep,.4,long,color,mat,rot(0,0,-out*FALL)))
}
// The sea wall of the airfield: two rows of boulders below a low kerb.
function boulders(kit,run){
  beside(kit,run,.3,.2,.6,.3,STONE,M.CONCRETE)
  beside(kit,run,-.3,-2.5,.7,4.6,WET,M.CONCRETE)
  for(const [out,y,size] of [[1.1,-1.5,3.4],[3.4,-3.2,3.8]])along(run,4.6,t=>{
    const [x,z]=at(run,-out-kit.rng()*.8,t+kit.rng()*1.5),s=size*(.8+.45*kit.rng())
    kit.box(x,y+kit.rng()*.6,z,s,s*.8,s*.92,ROCK[Math.floor(kit.rng()*3)],M.WALL,rot(kit.rng()*3,kit.rng()*6,0),'rock')
  })
}

// Kerbs where a strip borders on a street, from one end of the plan to the other.
function innerKerb(kit,strip){
  const {left,right,top,bottom}=kit.area,flat=horizontal(strip.side)
  const [lo,hi,a,b]=flat?['x0','x1',left,right]:['z0','z1',top,bottom]
  const from=Math.max(strip[lo],a*PITCH-ROAD),to=Math.min(strip[hi],b*PITCH+ROAD),out=outward(strip.side)
  const edge=flat?out>0?strip.z0:strip.z1:out>0?strip.x0:strip.x1
  const line=(edge-out*ROAD)/PITCH
  if(Number.isInteger(line))kerb(kit,flat?1:0,line*PITCH,out,from,to)
}
// A working quay too narrow for a yard. Beside the street runs a lane for lorries, at the
// water are marked places where what came by ship waits until somebody fetches it.
const NARROW=18,LANE=7.8,PLACE=9.6,RIM=2.9
const loads=[pipeStack,cableDrum,crates]
function berths(kit,run){
  const rng=seeded(4711),turn=horizontal(run.side)?0:TAU/4
  const stripe=(from,to,inland,deep,color)=>beside(kit,{...run,from,to},inland,TOP+.012,deep,.024,color,M.MARK)
  along(run,7,t=>stripe(t-1.6,t+1.6,LANE+2.6,.14,PALE))
  along(run,26,(t,n)=>{
    for(const inland of [RIM,LANE])stripe(t-PLACE,t+PLACE,inland,.16,PAINT)
    for(const end of [t-PLACE,t+PLACE])stripe(end-.08,end+.08,(RIM+LANE)*.5,LANE-RIM,PAINT)
    for(let i=0;i<3;i++)if(rng()<.8){
      const [x,z]=at(run,5.1+rng()*.5,t+(i-1)*6.2)
      loads[(n+i*(n%2))%3](kit,x,z,turn+(rng()-.5)*.3)
    }
  })
  // Their arms reach out over the quay.
  along(run,42,t=>kit.lamp(...at(run,13.2,t),run.side))
}
function surface(kit,{side,outer,beyond,x0,x1,z0,z1},style,look){
  const x=(x0+x1)*.5,z=(z0+z1)*.5,w=x1-x0,d=z1-z0
  if(beyond!==SEA||style==='bank'){
    const [color,mat]=beyond===SEAM&&style==='work'?[APRON,M.CONCRETE]:beyond===SEAM&&style==='walk'?look.walk:look.yard??[LAWN,M.GRASS]
    kit.solid(kit.box(x,.095,z,w,.25,d,color,mat))
    return
  }
  const work=style==='work'&&!outer
  kit.solid(kit.box(x,.095,z,w,.25,d,work?APRON:0xb7b0a6,work?M.CONCRETE:M.PAVING))
  const deep=horizontal(side)?d:w
  if(work&&deep<NARROW)berths(kit,horizontal(side)?{side,at:outward(side)>0?z1:z0,from:x0,to:x1}:{side,at:outward(side)>0?x1:x0,from:z0,to:z1})
  if(work||style==='walk'&&!outer)return
  // Leave a path along the street, and one along the water.
  const path=Math.min(3.2,deep*.24),rim=outer?1.1:5.4,wide=deep-path-rim
  if(wide<2)return
  const inner=(outward(side)>0?1:-1)*(path-rim)*.5
  if(horizontal(side))kit.box(x,.237,z+inner,w,.04,wide,LAWN,M.GRASS)
  else kit.box(x+inner,.237,z,wide,.04,d,LAWN,M.GRASS)
  const run=horizontal(side)?{from:x0,to:x1}:{from:z0,to:z1}
  along(run,outer?19:23,(t,n)=>{
    const across=(n%2?.22:-.2)*wide
    if(horizontal(side))kit.tree(t,z+inner+across,.8+.45*kit.rng())
    else kit.tree(x+inner+across,t,.8+.45*kit.rng())
  })
}

// A road over the shallows, from one shore to the next.
function dam(kit,{left,right,top,bottom}){
  const long=right-left>bottom-top,middle=long?(top+bottom)*.5:(left+right)*.5
  const [from,to]=long?[left,right]:[top,bottom],wide=long?bottom-top:right-left
  const lay=(across,y,w,h,color,mat,a=from,b=to)=>long?
    kit.box((a+b)*.5,y,middle+across,b-a,h,w,color,mat):kit.box(middle+across,y,(a+b)*.5,w,h,b-a,color,mat)
  lay(0,-2.4,wide,4.68,WET,M.CONCRETE)
  lay(0,-.04,2*ROAD,.08,0x66686e,M.ROAD)
  for(const s of [-1,1]){
    lay(s*.16,.013,.105,.02,0xe3aa45,M.MARK)
    lay(s*6.8,.015,.11,.015,0xd8d5cd,M.MARK)
    lay(s*(ROAD+wide*.5)*.5,.095,wide*.5-ROAD,.25,0xb7b0a6,M.PAVING)
    lay(s*(ROAD+.18),.19,.36,.139,0xbeb9b1,M.CONCRETE)
    kit.solid(lay(s*(wide*.5-.2),.66,.4,.9,PALE,M.CONCRETE))
    lay(s*(wide*.5-.2),1.16,.5,.1,STEEL,M.METAL)
    for(let t=from+4;t<to-3;t+=6.8)lay(s*3.45,.015,.15,.018,0xd8d5cd,M.MARK,t,t+3.6)
    // Boulders break the waves on both sides.
    for(let t=from+3;t<to-2;t+=4.4){
      const size=2.6+kit.rng()*1.6,out=middle+s*(wide*.5+.5+kit.rng()*.7),q=rot(kit.rng()*3,kit.rng()*6,0)
      const color=ROCK[Math.floor(kit.rng()*3)],y=WATER-.2+kit.rng()*.7
      kit.box(long?t:out,y,long?out:t,size,size*.72,size*.9,color,M.WALL,q,'rock')
    }
  }
  for(const [n,t] of [from+14,from+41,(from+to)*.5,to-41,to-14].entries()){
    const s=n%2?-1:1
    kit.lamp(long?t:middle+s*8.42,long?middle+s*8.42:t,long?s>0?3:1:s>0?0:2)
  }
  // Steel joints, flush with the road.
  for(const t of [from,to])lay(0,-.014,2*ROAD,.05,0x4b5051,M.METAL,t-.18,t+.18)
}
// Each dam belongs to the district at its far end.
const builders={northDam:'hills',westDam:'airport',eastDam:'airport'}

export function shoreOf(kit,look){
  const {area}=kit,style=look.quay??quays[area.id]??'walk'
  for(const strip of kit.strips){
    if(!leftToField(area,strip))surface(kit,strip,style,look)
    innerKerb(kit,strip)
  }
  for(const run of kit.edges){
    if(run.outer)outerWall(kit,run)
    else if(run.beyond===COUNTRY)shoulder(kit,run,look)
    else if(style==='bank')boulders(kit,run)
    else{
      seaWall(kit,run)
      coping(kit,run,style)
    }
  }
  // Bare lanes to the water, where a landing craft can put down its ramp.
  for(const l of netOf(area.land).links)if(l.area===area.id&&l.to==='slip'){
    const {low,high}=linkRoom(l)
    for(const s of [-1,1])kit.box((low+high)*.5,.19,l.line*PITCH+s*(l.wide*.5+.18),high-low,.139,.36,0xbeb9b1,M.CONCRETE)
  }
  for(const slip of harborSlips)if(slip.area===area.id)kit.fixed(...slipParts(slip))
  for(const d of DAMS){
    if(builders[d.id]===area.id)dam(kit,d)
    else if(wayBuilders[d.id]===area.id)layWay(kit,d)
  }
}
