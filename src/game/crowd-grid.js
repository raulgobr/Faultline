import {vec,PITCH} from './common.js'
import {mainGrid,northGrid} from './world.js'

export const TILE=12
export const tile=(x,z)=>Math.floor(x/TILE)*128+Math.floor(z/TILE)
export const cell=(x,z)=>Math.floor(x/PITCH)*64+Math.floor(z/PITCH)

// Both islands fit within 64 tiles of the origin on either axis. A flat table
// answers the thousands of lookups per tick without hashing. A stray body far
// out over the bay falls back to a map, under the same integer key.
const HALF=64,SPAN=128*128,ORIGIN=HALF*128+HALF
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

const walk=PITCH*.5-10.74
const ids=[-1,1]

// Corners on each raised sidewalk form a ring. Short inter-block links are
// crosswalks. A panicked pedestrian can reverse and change routes at corners.
export function sidewalks(towers,expanded){
  const blocks=new Map(), nodes=[]
  for(const g of expanded?[mainGrid,northGrid]:[mainGrid])
  for(let i=g.left;i<g.right;i++)for(let j=g.top;j<g.bottom;j++){
    const block={x:(i+.5)*PITCH,z:(j+.5)*PITCH,corners:[],towers:[],north:g===northGrid}
    for(const sx of ids)for(const sz of ids){
      const p=vec(block.x+sx*walk,.22,block.z+sz*walk)
      const n={p,sx,sz,block,links:[]}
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
