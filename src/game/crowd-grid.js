import {vec,PITCH} from './common.js'
import {OUTER_ROADS,WORLD,mainGrid,northGrid} from './world.js'

export const TILE=12
const reachOf=(side,sign)=>Math.max(...[WORLD,...OUTER_ROADS].map(r=>sign*r[side]))/TILE
// Columns run north to south. Both numbers are rounded up to whole blocks of
// 16 tiles, with room for somebody who is thrown a little beyond the shore.
const room=tiles=>Math.ceil((tiles+4)/16)*16
const WEST=room(reachOf('left',-1)),NORTH=room(reachOf('top',-1))
const ROWS=WEST+room(reachOf('right',1)),COLUMNS=NORTH+room(reachOf('bottom',1))
// The number of a tile, from its row and column. Every table and every map of
// tiles uses this one, also for the blocks of the road view.
export const tileKey=(i,j)=>i*COLUMNS+j
export const tile=(x,z)=>tileKey(Math.floor(x/TILE),Math.floor(z/TILE))
// The same for the squares of the lattice between the streets. The world is more
// than 64 of them long.
export const cellKey=(i,j)=>i*256+j
export const cell=(x,z)=>cellKey(Math.floor(x/PITCH),Math.floor(z/PITCH))

// A flat table over all the land answers the thousands of lookups per tick
// without hashing. A stray body far out over the bay falls back to a map, under
// the same integer key.
const SPAN=ROWS*COLUMNS,ORIGIN=tileKey(WEST,NORTH)
export class TileGrid{
  constructor(){
    this.table=new Array(SPAN).fill(undefined)
    this.far=new Map()
    this.used=[]
    this.live=[]
    this.size=0
  }
  get(key){
    const at=key+ORIGIN
    return at>=0&&at<SPAN?this.table[at]:this.far.get(key)
  }
  // Bins are kept once they exist, so a walk around the block allocates nothing.
  open(key){
    let bin=this.get(key)
    if(bin)return bin
    bin=[]
    bin.fixed=bin.movers=0
    bin.live=false
    bin.spots=[]
    const at=key+ORIGIN
    if(at>=0&&at<SPAN)this.table[at]=bin
    else this.far.set(key,bin)
    this.used.push(bin)
    return bin
  }
  add(key,item){
    const bin=this.open(key)
    if(!bin.length)this.size++
    if(!bin.live){
      bin.live=true
      this.live.push(bin)
    }
    bin.push(item)
  }
  delete(key,item){
    const bin=this.get(key),i=bin.indexOf(item)
    if(i<0)return
    const last=bin.pop()
    if(i<bin.length)bin[i]=last
    if(!bin.length)this.size--
  }
  // Everything added so far stays for good. A rebuild only drops the rest.
  // Keep the coordinates of these objects side by side, so that passing a
  // tree across the street does not cost a trip to each of its records.
  seal(){
    for(const bin of this.used){
      bin.fixed=bin.movers=bin.length
      for(const {p} of bin)bin.spots.push(p.x,p.z)
    }
  }
  // Only the bins that received something since the last time need work.
  clear(){
    for(const bin of this.live){
      if(bin.length&&!bin.fixed)this.size--
      bin.length=bin.movers=bin.fixed
      bin.live=false
    }
    this.live.length=0
  }
  markMovers(){
    for(const bin of this.live)bin.movers=bin.length
  }
  values(){return this.used.values()}
}

// Lists per tile in plain numbers. A tile starts a chain of entries, each entry
// names its owner and the next entry, and entry 0 ends every chain. Following
// one touches three small tables instead of a scattered object per member.
export class Chains{
  constructor(){
    this.heads=new Int32Array(SPAN)
    this.next=new Int32Array(1)
    this.owner=new Int32Array(1)
    this.spare=0
  }
  grow(){
    const from=this.next.length,size=Math.max(512,from*2)
    const next=new Int32Array(size),owner=new Int32Array(size)
    next.set(this.next)
    owner.set(this.owner)
    // Entries that nobody uses form a chain of their own.
    for(let e=from;e<size-1;e++)next[e]=e+1
    this.next=next
    this.owner=owner
    this.spare=from
  }
  add(at,who){
    if(!this.spare)this.grow()
    const {heads,next}=this,e=this.spare
    this.spare=next[e]
    this.owner[e]=who
    next[e]=heads[at]
    heads[at]=e
  }
  remove(at,who){
    const {heads,next,owner}=this
    let e=heads[at],before=0
    while(e&&owner[e]!==who){before=e;e=next[e]}
    if(!e)return
    if(before)next[before]=next[e]
    else heads[at]=next[e]
    next[e]=this.spare
    this.spare=e
  }
}

// Everyone on foot, by tile. Every driver and every walker asks who is near,
// and the answer is mostly nobody. The bins hold the people themselves. Beside
// them, the chains and `places` (x and z of everybody, by their number) answer
// that question without opening anyone's record.
// Whoever moves a person calls Crowd.index() afterwards. Only a car may push
// somebody aside in between, at most SLACK metres until their next step.
export const SLACK=2.5
export class LiveGrid extends TileGrid{
  constructor(){
    super()
    this.chains=new Chains()
    this.places=new Float64Array(4096)
    this.people=[]
  }
  // Index of a tile in the flat tables. Far out over the bay it is outside.
  static at(key){return key+ORIGIN}
  enter(key,a){
    this.add(key,a)
    this.people[a.id]=a
    const at=key+ORIGIN
    if(at>=0&&at<SPAN)this.chains.add(at,a.id)
  }
  leave(key,a){
    this.delete(key,a)
    this.people[a.id]=null
    const at=key+ORIGIN
    if(at>=0&&at<SPAN)this.chains.remove(at,a.id)
  }
  place({id,p}){
    if(2*id>=this.places.length){
      const places=new Float64Array(Math.max(4*id,2*this.places.length))
      places.set(this.places)
      this.places=places
    }
    this.places[2*id]=p.x
    this.places[2*id+1]=p.z
  }
}

const walk=PITCH*.5-10.74
const ids=[-1,1]

// Corners on each raised sidewalk form a ring. Short inter-block links are
// crosswalks. A panicked pedestrian can reverse and change routes at corners.
export function sidewalks(towers,expanded){
  const blocks=new Map(), nodes=[]
  for(const g of expanded?[mainGrid,northGrid]:[mainGrid])
  for(let i=g.left;i<g.right;i++)for(let j=g.top;j<g.bottom;j++){
    const block={x:(i+.5)*PITCH,z:(j+.5)*PITCH,corners:[],towers:[],north:g===northGrid,shore:false,solids:null}
    for(const sx of ids)for(const sz of ids){
      const p=vec(block.x+sx*walk,.22,block.z+sz*walk)
      const n={p,sx,sz,block,links:[],over:null,rest:null}
      block.corners.push(n)
      nodes.push(n)
    }
    blocks.set(cell(block.x,block.z),block)
  }
  for(const tower of towers){
    const block=blocks.get(cell(tower.x,tower.z))
    if(block)block.towers.push(tower)
  }
  for(const n of nodes){
    const {block,sx,sz}=n
    const peers=block.corners
    n.links.push(peers.find(k=>k.sx===-sx&&k.sz===sz),peers.find(k=>k.sx===sx&&k.sz===-sz))
    const acrossX=blocks.get(cell(block.x+sx*PITCH,block.z))
    const acrossZ=blocks.get(cell(block.x,block.z+sz*PITCH))
    if(acrossX)n.links.push(acrossX.corners.find(k=>k.sx===-sx&&k.sz===sz))
    if(acrossZ)n.links.push(acrossZ.corners.find(k=>k.sx===sx&&k.sz===-sz))
  }
  return {blocks,nodes}
}

// Distance from a street corner to the walking line of its block.
export const curbWalk=walk
