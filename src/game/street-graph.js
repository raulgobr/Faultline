import {PITCH} from './common.js'
import {AREAS} from './world.js'
import {OUTER,stretches} from './street-net.js'
import {roadCutouts} from './road-course.js'
import {pushable} from './shove.js'
export {OUTER,areaOf,gridAt,nextNode,roadAt,shoreAt} from './street-net.js'

// The streets as a net of blocks, for vehicles that come from far away. Every
// block runs from one lattice point to the next, once in each direction, and
// over a bridge or a dam in one go. Three roads lead out of the city. A search
// goes over all blocks once per call and allocates nothing.
//
// Whoever comes with a siren drives along the middle of the road, where the
// others make room. These are the other tracks around something in the way.
export const TRACKS=[0,2.4,-2.4,4.2,-4.2]
const ALL=(1<<TRACKS.length)-1
// Seconds lost at a bend, around something in the way, behind a wreck that has
// to be pushed aside and for every car.
const BEND=2.2,DODGE=2.5,PUSH=5,BUSY=.22
const CELL=7,ROOM=.38
// The roads that lead out of the city: in line with which bridge, and where
// each of them starts, in a tunnel at the outer edge.
export const gates=[
  {k:1,x:-OUTER.side,z:PITCH,dir:1},
  {k:3,x:OUTER.side,z:-PITCH,dir:3},
  {k:0,x:PITCH,z:OUTER.north,dir:0,causeway:true}
]

export const nodes=[],edges=[],blocks=[]
const across=new Int16Array(8192).fill(-1)
const key=(axis,i,n)=>axis*4096+(i+32)*64+n+32
const nodeIds=new Map()
function node(x,z){
  const id=x*8192+z
  let n=nodeIds.get(id)
  if(n===undefined){
    nodeIds.set(id,n=nodes.length)
    nodes.push({x,z,out:[-1,-1,-1,-1]})
  }
  return n
}
let cellCount=0
// One stretch of road along x (axis 1) or z (axis 0), like the car lanes.
for(const {axis,line:i,from,to,low,high,k,area} of stretches){
  const id=blocks.length,line=i*PITCH,size=Math.ceil((high-low)/CELL)
  blocks.push({axis,line,low,high,k,cell:cellCount,size,area,main:onWayOut(axis,i,from)})
  cellCount+=size
  for(let n=from;n<to;n++)across[key(axis,i,n)]=id
  const a=axis?node(low,line):node(line,low),b=axis?node(high,line):node(line,high)
  const up=axis?1:0,down=axis?3:2,first=edges.length
  edges.push({from:a,to:b,dir:up,block:id,length:high-low,twin:first+1},
    {from:b,to:a,dir:down,block:id,length:high-low,twin:first})
  nodes[a].out[up]=first
  nodes[b].out[down]=first+1
}
for(const gate of gates){
  gate.node=node(gate.x,gate.z)
  gate.edge=nodes[gate.node].out[gate.dir]
}
// The three roads from the gates to the bridges go through districts. They are
// there even in a city that is built without these.
function onWayOut(axis,i,n){return axis?i===(n<0?1:-1):i===1&&n<0}

// The tracks that are free in every cell of a block, and those that are free or
// can be cleared.
const free=new Uint8Array(cellCount),firm=new Uint8Array(cellCount),load=new Float32Array(blocks.length)
const delay=new Float32Array(blocks.length),shut=new Uint8Array(blocks.length)
const clock=new Float64Array(edges.length),before=new Int16Array(edges.length),settled=new Uint8Array(edges.length)
const heap=new Int16Array(edges.length*4)
let heaped=0

// The block at this place of a street, or -1 over water and houses.
export const blockAt=(axis,i,at)=>i<-32||i>31?-1:across[key(axis,i,Math.max(-32,Math.min(31,Math.floor(at/PITCH))))]
export function edgeAt(x,z,dir){
  const axis=dir%2,id=axis?blockAt(1,Math.round(z/PITCH),x):blockAt(0,Math.round(x/PITCH),z)
  return id<0?-1:2*id+(dir>1?1:0)
}

function cover(b,from,to,mask,loose=false){
  const last=Math.min(b.size-1,Math.floor((to-b.low)/CELL))
  for(let c=Math.max(0,Math.floor((from-b.low)/CELL));c<=last;c++){
    free[b.cell+c]&=mask
    if(!loose)firm[b.cell+c]&=mask
  }
}
// Something lies or stands on a road: which tracks does it leave open?
function obstruct(axis,p,rx,rz,half,width,flowing,loose=false){
  const at=axis?p.x:p.z,side=axis?p.z:p.x,long=(axis?rx:rz)+half,wide=(axis?rz:rx)+width+ROOM
  const i=Math.round(side/PITCH),off=side-i*PITCH
  if(Math.abs(off)>=wide+4.2)return
  const from=Math.floor((at-long)/PITCH),to=Math.floor((at+long)/PITCH)
  let mask=ALL
  if(!flowing)for(let t=0;t<TRACKS.length;t++)if(Math.abs(off-TRACKS[t])<wide)mask&=~(1<<t)
  let last=-1
  for(let n=from;n<=to;n++){
    const id=blockAt(axis,i,n*PITCH+1)
    if(id<0||id===last)continue
    last=id
    if(flowing)load[id]++
    else if(mask!==ALL)cover(blocks[id],at-long,at+long,mask,loose)
  }
}

// A deck counts as far as it can carry the vehicle.
const spot={x:0,z:0}
function deckTracks(b,bridge,width){
  if(!bridge?.roadOpen){
    if(b.k<4)free[b.cell]=firm[b.cell]=0
    return
  }
  if(!bridge.revision)return
  const deck=bridge.deck,first=deck[0].start,last=deck.at(-1).end
  for(let c=0;c<b.size;c++)for(let j=0;j<2;j++){
    const at=b.low+(c+.25+.5*j)*CELL,d=Math.abs(at)
    if(d<=first||d>=last)continue
    for(let t=0;t<TRACKS.length;t++){
      const side=b.line+TRACKS[t]
      spot.x=b.axis?at:side
      spot.z=b.axis?side:at
      if(bridge.surfaceAt(spot,width*.9)===null){
        free[b.cell+c]&=~(1<<t)
        firm[b.cell+c]&=~(1<<t)
      }
    }
  }
  for(const panel of bridge.moving)if(panel.failure){
    const sign=b.low<0?-1:1,from=Math.min(sign*panel.start,sign*panel.end)
    cover(b,from-4,from+panel.end-panel.start+4,0)
  }
}

// A city may be built without some of its districts. Where they would be lies
// bare ground, which nobody drives over except on the way out.
const absent=new Uint8Array(blocks.length)
function missing(built){
  blocks.forEach(({area,main,cell,size},i)=>{
    absent[i]=Number(area>=0&&!main&&!built?.includes(AREAS[area]))
    if(!absent[i])return
    free.fill(0,cell,cell+size)
    firm.fill(0,cell,cell+size)
  })
}
// With the gift of the Lantern Quarter, see gifts.js, the heavy ones may drive through it
// and never stop there.
const LANES=AREAS.findIndex(a=>a.id==='oldtown'),HEAVY={tank:true,truck:true}
let spared=false
export const blockMissing=id=>absent[id]===1||spared&&blocks[id].area===LANES

// Is there a way through these cells? One is shut where no track gets past, or
// where two of them would have to swap over on the spot.
function through(tracks,cell,size){
  if(!tracks[cell])return false
  for(let c=cell+1;c<cell+size;c++)if(!(tracks[c]&tracks[c-1]))return false
  return true
}

// Look at every block once for a vehicle of this size. Cars that belong to the
// traffic make room and only cost time, and so does a wreck that it can push.
export function lookAtStreets(arena,list,unit){
  const half=unit.s.z*.5,width=unit.s.x*.5
  free.fill(ALL)
  firm.fill(ALL)
  load.fill(0)
  for(const h of list){
    const {a}=h
    if(a===unit||h.bottom>=unit.s.y||a.military&&a.route&&!a.stopped)continue
    const flowing=a.vehicle&&!a.active&&!a.abandoned&&a.speed>0&&!a.wrecked
    if(h.moving&&!flowing)continue
    const loose=!flowing&&pushable(a,unit)
    obstruct(0,h.p,h.x,h.z,half,width,flowing,loose)
    obstruct(1,h.p,h.x,h.z,half,width,flowing,loose)
  }
  for(const h of roadCutouts(arena.craters)){
    obstruct(0,h.p,h.radius,h.radius,half,width,false)
    obstruct(1,h.p,h.radius,h.radius,half,width,false)
  }
  for(const b of blocks)if(b.k>=0&&b.k<4)deckTracks(b,arena.bridges?.find(a=>a.k===b.k),width)
  missing(arena.areas)
  spared=!!HEAVY[unit.kind]&&!!arena.gifts?.has('oldtown')
  for(let i=0;i<blocks.length;i++){
    const {cell,size}=blocks[i],open=through(free,cell,size)
    let lost=0
    for(let c=cell;c<cell+size;c++)if(!(free[c]&1)&&(c===cell||free[c-1]&1))lost+=open?DODGE:PUSH
    shut[i]=open||through(firm,cell,size)?0:1
    delay[i]=lost+load[i]*BUSY
  }
  arena.response?.lines?.closeStreets?.(unit)
}
export const blockShut=id=>shut[id]===1
export const shutBlock=id=>{if(id>=0)shut[id]=1}

function push(e){
  let i=heaped++
  while(i){
    const up=(i-1)>>1
    if(clock[heap[up]]<=clock[e])break
    heap[i]=heap[up]
    i=up
  }
  heap[i]=e
}
function pop(){
  const top=heap[0],last=heap[--heaped]
  let i=0
  while(true){
    let down=2*i+1
    if(down>=heaped)break
    if(down+1<heaped&&clock[heap[down+1]]<clock[heap[down]])down++
    if(clock[heap[down]]>=clock[last])break
    heap[i]=heap[down]
    i=down
  }
  heap[i]=last
  return top
}

// Start with some blocks and the seconds until a vehicle drives into each.
export function resetSearch(){
  clock.fill(Infinity)
  before.fill(-1)
  settled.fill(0)
  heaped=0
}
// `force` lets a vehicle out of a block that is shut somewhere else.
export function startFrom(edge,seconds,force=false){
  if(edge<0||!force&&shut[edges[edge].block]||seconds>=clock[edge])return
  clock[edge]=seconds
  before[edge]=-1
  push(edge)
}
export function spread(pace){
  while(heaped){
    const e=pop()
    if(settled[e])continue
    settled[e]=1
    const edge=edges[e],{out}=nodes[edge.to]
    const at=clock[e]+edge.length/pace+delay[edge.block]
    for(let dir=0;dir<4;dir++){
      const f=out[dir]
      if(f<0||f===edge.twin||settled[f]||shut[edges[f].block])continue
      const t=at+(dir===edge.dir?0:BEND)
      if(t>=clock[f]||heaped>=heap.length)continue
      clock[f]=t
      before[f]=e
      push(f)
    }
  }
}
export const reachedAt=edge=>edge<0?Infinity:clock[edge]
// The blocks on the way there, first to last.
export function wayTo(edge){
  const way=[]
  for(let e=edge;e>=0;e=before[e])way.push(e)
  return way.reverse()
}
// The last street may be blocked further on, behind the place to stop. So look
// at the ways that lead to its beginning. With `begun` the search may have
// started right there.
let last=-1
export function entering(edge,pace,begun=false){
  const {from,dir,twin}=edges[edge],{out}=nodes[from]
  let best=begun&&before[edge]<0?clock[edge]:Infinity
  last=-1
  for(let d=0;d<4;d++){
    if(out[d]<0||out[d]===edge)continue
    const e=edges[out[d]].twin
    if(e===twin||clock[e]===Infinity)continue
    const t=clock[e]+edges[e].length/pace+delay[edges[e].block]+(edges[e].dir===dir?0:BEND)
    if(t<best){best=t;last=e}
  }
  return best
}
export function wayInto(edge,pace,begun=false){
  const seconds=entering(edge,pace,begun)
  return last<0?seconds<Infinity?[edge]:[]:[...wayTo(last),edge]
}
