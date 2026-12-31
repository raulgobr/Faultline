import {PITCH,clamp,vec} from './common.js'

// Which blocks of the city have electricity. One cell of `cells` is a block of
// the lattice with half of the streets around it, 1 while it has power. Whoever
// draws or drives by it reads `lit` or `cells`, and `revision` tells whether
// anything has changed since the last look.
//
// A block hangs on the street cabinets at its kerbs, a quarter of the city on
// its substation, and all of it on the power station of Dynamo Flats.
const GRID=64,HALF=32,ALL=GRID*GRID
// Half of a block inside its kerbs.
const BLOCK=20.9
// Crews patch a cut of a few blocks after this many seconds. A larger one stays.
const PATCHED=240,PATCHABLE=4
export const cellAt=(x,z)=>(Math.floor(x/PITCH)+HALF)*GRID+Math.floor(z/PITCH)+HALF
export const cellMiddle=(cell,out=vec())=>out.set((Math.floor(cell/GRID)-HALF+.5)*PITCH,0,(cell%GRID-HALF+.5)*PITCH)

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
// when the whole city is dark.
const generator=cell=>(Math.imul(cell+7,0x9e3779b1)>>>16)%15===0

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
  }
  lit(x,z){return this.cells[cellAt(x,z)]!==0}

  // A cabinet, a substation or the station itself. `cells` go dark with it.
  feed(kind,p,cells,obj=null){
    const source={kind,p,cells,alive:true,obj}
    this.sources.push(source)
    return source
  }
  // The source is gone. `quiet` is for whoever makes the bang himself.
  lose(source,seconds,quiet=false){
    if(!source.alive)return null
    source.alive=false
    if(!quiet)this.arena.emit('transformerBlow',source.p.clone(),source.kind==='cabinet'?1:source.kind==='substation'?3:6,null,source)
    return this.fail(source.cells,source.p,seconds)
  }

  // Everybody who breaks a line calls this. Radius 0 is the block at the point,
  // Infinity the whole city. Without `seconds` the size of the cut decides.
  cut(x,z,radius=0,seconds){
    const cells=cellsAround(x,z,radius)
    return this.fail(cells.length===ALL?cells.filter(c=>!generator(c)):cells,vec(x,0,z),seconds)
  }
  fail(cells,p,seconds=cells.length>PATCHABLE?Infinity:PATCHED){
    const {outages,faults}=this,until=this.arena.time+seconds
    // A storm that cuts the same line again and again is one outage.
    const known=outages.find(o=>o.cells.length>=cells.length&&cells.every(c=>o.cells.includes(c)))
    if(known){
      known.until=Math.max(known.until,until)
      return known
    }
    const outage={p:p.clone(),cells,until}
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
      this.revision++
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
    this.revision++
    this.arena.emit('powerUp',outage.p.clone(),back,null,outage)
  }

  step(){
    if(this.arena.time<this.next)return
    for(const o of this.outages.filter(o=>o.until<=this.arena.time))this.mend(o)
    this.next=this.outages.reduce((t,o)=>Math.min(t,o.until),Infinity)
  }
}

export function createPower(arena,player){
  return new Power(arena)
}
