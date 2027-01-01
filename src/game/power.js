import {PITCH,clamp,vec} from './common.js'
import {landAt} from './world.js'

// Which blocks of the city have electricity. One cell of `cells` is a block of
// the lattice with half of the streets around it, 1 while it has power. Whoever
// draws or drives by it reads `lit` or `cells`, and `revision` tells whether
// anything has changed since the last look.
//
// A block hangs on the street cabinets at its kerbs, a quarter of the city on
// its substation, and all of it on the power station of Dynamo Flats, which
// watches over its machines itself (areas/power-plant.js) and calls `cut`. What
// keeps a whole district dark is in districts-lines.js: it calls `hold`.
export const GRID=64,HALF=32
const ALL=GRID*GRID
// Half of a block inside its kerbs.
const BLOCK=20.9
// Crews patch a cut of a few blocks after this many seconds. A larger one stays.
const PATCHED=240,PATCHABLE=4
// The cable of a cabinet lies under the road, this far from the middle of its
// block, and runs this far to both sides of it.
const CABLE=23.4,RUN=17,SHALLOW=-.95
// The crossing of two lines nearest to a point, numbered like the block whose
// north-west corner it is.
export const crossingAt=(x,z)=>(Math.round(x/PITCH)+HALF)*GRID+Math.round(z/PITCH)+HALF
export const cellAt=(x,z)=>(Math.floor(x/PITCH)+HALF)*GRID+Math.floor(z/PITCH)+HALF
export const cellMiddle=(cell,out=vec())=>out.set((Math.floor(cell/GRID)-HALF+.5)*PITCH,0,(cell%GRID-HALF+.5)*PITCH)

// The blocks between these lines of the lattice.
export function cellsIn({left,right,top,bottom}){
  const cells=[]
  for(let i=left;i<right;i++)for(let j=top;j<bottom;j++)cells.push((i+HALF)*GRID+j+HALF)
  return cells
}
// Blocks that a circle on the street plan touches. The one it lies in is
// always among them.
export function cellsAround(x,z,radius=0){
  const cells=[],at=cellAt(x,z)
  if(radius>=PITCH*HALF){
    for(let i=0;i<ALL;i++)cells.push(i)
    return cells
  }
  const column=v=>clamp(Math.floor(v/PITCH)+HALF,0,GRID-1)
  for(let i=column(x-radius);i<=column(x+radius);i++)for(let j=column(z-radius);j<=column(z+radius);j++){
    const dx=Math.max(0,Math.abs(x-(i-HALF+.5)*PITCH)-BLOCK),dz=Math.max(0,Math.abs(z-(j-HALF+.5)*PITCH)-BLOCK)
    const cell=i*GRID+j
    if(cell===at||dx*dx+dz*dz<=radius*radius)cells.push(cell)
  }
  return cells
}

// About one block in fifteen has a generator in its basement. It only starts
// when a whole district is dark.
export const generator=cell=>(Math.imul(cell+7,0x9e3779b1)>>>16)%15===0

export class Power{
  constructor(arena){
    this.name='power'
    this.arena=arena
    this.cells=new Uint8Array(ALL).fill(1)
    this.revision=0
    // How many cuts there are on the way to each block.
    this.faults=new Uint16Array(ALL)
    this.outages=[]
    this.next=Infinity
    // What feeds the blocks: {kind,p,cells,alive,obj}, see feed().
    this.sources=[]
    this.cables=[]
    // One per crossing of two lines of the lattice, 1 while its signals work.
    this.signals=new Uint8Array(ALL).fill(1)
    for(const o of arena.objects??[])if(o.kind==='cabinet')this.cabinet(o)
    for(const yard of arena.city?.substations??[])this.substation(yard)
    if(arena.trafficGrid)arena.trafficGrid.power=this
  }
  lit(x,z){return this.cells[cellAt(x,z)]!==0}
  // Do the traffic lights work where these two lines cross? They hang on all
  // four blocks around them.
  signalled(x,z){return this.signals[crossingAt(x,z)]!==0}
  // Called with a list of blocks that went dark or came back.
  rewire(cells){
    const {signals,cells:lit}=this
    for(const c of cells)for(const at of [c,c+1,c+GRID,c+GRID+1])
      if(at<ALL)signals[at]=lit[at]&(lit[at-1]??1)&(lit[at-GRID]??1)&(lit[at-GRID-1]??1)
    this.revision++
  }

  // A cabinet or a substation, and `cells` go dark with it. The station comes
  // here too, so that everybody finds it, but its owner says when it fails.
  feed(kind,p,cells,obj=null){
    const source={kind,p,cells,alive:true,obj}
    this.sources.push(source)
    return source
  }
  // A box at the kerb feeds its own block, and every second one the block across
  // the street as well.
  cabinet(o){
    const cell=cellAt(o.p.x,o.p.z),middle=cellMiddle(cell),dx=o.p.x-middle.x,dz=o.p.z-middle.z
    const side=Math.abs(dx)>Math.abs(dz)?vec(Math.sign(dx)):vec(0,0,Math.sign(dz)),cells=[cell]
    const over=middle.clone().addScaledVector(side,PITCH)
    if((Math.imul(cell+this.sources.length,0x9e3779b1)>>>20)%2&&landAt(over.x,over.z))cells.push(cellAt(over.x,over.z))
    const source=this.feed('cabinet',o.p.clone(),cells,o),along=side.x?'z':'x'
    const at=clamp(o.p[along]-middle[along],-RUN,RUN)
    middle[along]+=at
    this.cables.push({source,along,from:-RUN-at,to:RUN-at,p:middle.addScaledVector(side,CABLE).clone()})
    o.uprooted=()=>this.lose(source)
  }
  // Two transformers in a yard. Without one of them the other burns out too.
  substation({name,p,blocks,units}){
    const source=this.feed('substation',p.clone(),blocks.map(([x,z])=>cellAt(x,z)))
    source.name=name
    source.units=units
    for(const o of units)o.uprooted=()=>{
      source.p.copy(o.p)
      this.lose(source)
    }
  }
  // The source is gone. `quiet` is for whoever makes the bang himself.
  lose(source,seconds,quiet=false){
    if(!source.alive)return null
    source.alive=false
    if(!quiet)this.arena.emit('transformerBlow',source.p.clone(),source.kind==='cabinet'?1:3,null,source)
    return this.fail(source.cells,source.p,seconds)
  }

  // Everybody who breaks a line calls this. Radius 0 is the block at the point,
  // Infinity the whole city. Without `seconds` the size of the cut decides.
  cut(x,z,radius=0,seconds){
    const cells=cellsAround(x,z,radius)
    if(cells.length<ALL)return this.fail(cells,vec(x,0,z),seconds)
    for(const s of this.sources)if(s.kind==='station')s.alive=false
    return this.fail(cells.filter(c=>!generator(c)),vec(x,0,z),seconds)
  }
  fail(cells,p,seconds=cells.length>PATCHABLE?Infinity:PATCHED){
    const {outages}=this,until=this.arena.time+seconds
    // A storm that cuts the same line again and again is one outage. A part of a larger
    // one that stays dark for longer is one of its own, or all of it would wait for that.
    const known=outages.find(o=>(o.until>=until||o.cells.length===cells.length)&&o.cells.length>=cells.length&&cells.every(c=>o.has.has(c)))
    if(known){
      known.until=Math.max(known.until,until)
      return known
    }
    return this.hold(cells,p,until)
  }
  // An outage of its own, whatever else is dark there, until somebody ends it.
  hold(cells,p,until=Infinity){
    const {outages,faults}=this,outage={p:p.clone(),cells,has:new Set(cells),until}
    let dark=0
    for(const c of cells){
      faults[c]++
      if(!this.cells[c])continue
      this.cells[c]=0
      dark++
    }
    outages.push(outage)
    this.next=Math.min(this.next,until)
    if(dark){
      this.rewire(cells)
      this.arena.emit('powerDown',outage.p.clone(),dark,null,outage)
    }
    return outage
  }

  // Ends one outage, those that touch a circle, or all of them.
  restore(x,z,radius=0){
    const cells=typeof x==='number'?new Set(cellsAround(x,z,radius)):null
    const over=o=>x===undefined||o===x||cells?.has(o.cells.find(c=>cells.has(c)))
    const ended=this.outages.filter(over)
    for(const o of ended)this.mend(o)
    return ended.length
  }
  mend(outage){
    const at=this.outages.indexOf(outage)
    if(at<0)return
    this.outages.splice(at,1)
    let back=0
    for(const c of outage.cells)if(!--this.faults[c]){this.cells[c]=1;back++}
    if(!back)return
    this.rewire(outage.cells)
    this.arena.emit('powerUp',outage.p.clone(),back,null,outage)
  }
  // These blocks have current again, whatever was broken on the way to them. An outage
  // that reaches further goes on in the others.
  relight(cells,p){
    const own=new Set(cells),back=[]
    this.outages=this.outages.filter(o=>{
      const rest=o.cells.filter(c=>!own.has(c))
      if(rest.length===o.cells.length)return true
      for(const c of o.cells)if(own.has(c)&&!--this.faults[c]){this.cells[c]=1;back.push(c)}
      o.cells=rest
      o.has=new Set(rest)
      return rest.length>0
    })
    if(!back.length)return
    this.rewire(back)
    this.arena.emit('powerUp',p.clone(),back.length,null,null)
  }

  // A crater that reaches down to the cable of a cabinet cuts it.
  event(kind,p,size){
    if(kind!=='excavate'||!p)return
    for(const {source,along,from,to,p:at} of this.cables){
      if(!source.alive)continue
      const across=along==='x'?'z':'x',run=clamp(p[along],at[along]+from,at[along]+to)
      if(Math.abs(p[across]-at[across])>size||Math.abs(p[along]-run)>size)continue
      const x=along==='x'?run:at.x,z=along==='z'?run:at.z
      if((this.arena.craters.heightAt(x,z)??0)<SHALLOW)this.lose(source)
    }
  }
  step(){
    if(this.arena.time<this.next)return
    for(const o of this.outages.filter(o=>o.until<=this.arena.time))this.mend(o)
    this.next=this.outages.reduce((t,o)=>Math.min(t,o.until),Infinity)
  }
  dispose(){
    // A cabinet still in a collision buffer would keep the whole grid alive.
    for(const source of this.sources){
      if(source.kind==='cabinet'&&source.obj)source.obj.uprooted=null
      if(source.units)for(const o of source.units)o.uprooted=null
    }
    const grid=this.arena?.trafficGrid
    if(grid?.power===this)grid.power=null
    this.sources.length=this.cables.length=this.outages.length=0
    this.arena=null
  }
}

export function createPower(arena,player){
  return new Power(arena)
}
