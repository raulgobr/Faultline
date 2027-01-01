import {clamp} from './common.js'
import * as models from './forest-models.js'

// A tree that breaks is two things: what stays in the ground keeps the number of
// the tree, what falls gets a number behind all trees. So a log is one more row in
// every list, and nobody has to know which of the two he is looking at.
//   cut     0, or where it is broken in two hundredths of its height, +SAWN
//   piece   the whole tree, what stays, or what falls
//   fine    eighths: snow on a green tree, how far the fire has climbed, what glows
export const WHOLE=0,STAYS=1,FALLS=2
export const LOGS=1600
const FINE=200,SAWN=512,SHARE=511
export const LOW=2            // metres: a stump up to here neither hides nor feeds anybody
export const SNAP=.55         // metres: height of the stump when nobody says anything else
const SNOW=[172,232]          // metres above the sea where the first lies, and all of it
const DOWN=3
const VARIANTS=8

export class Pieces{
  constructor(trees){
    const {count}=trees,room=this.room=count+LOGS
    this.trees=trees
    this.count=count
    // The lists of the trees grow by the logs. `count` is still the number of trees.
    for(const key of ['x','y','z','size','kind','state','yaw']){
      const long=new trees[key].constructor(room)
      long.set(trees[key].subarray(0,count))
      trees[key]=long
    }
    this.cut=new Uint16Array(room)
    this.piece=new Uint8Array(room)
    this.fine=new Uint8Array(room)
    this.variant=new Uint8Array(room)
    this.black=new Uint8Array(room)     // 1 burnt, 2 a blast has taken its branches
    this.logs=0               // how many numbers have been given away
    for(let i=0;i<count;i++){
      this.variant[i]=(Math.imul(i,2654435761)>>>20)%VARIANTS
      this.fine[i]=Math.round(8*clamp((trees.y[i]-SNOW[0])/(SNOW[1]-SNOW[0]),0,1))
    }
  }
  // As shares of the height: where this piece begins and ends.
  from(i){return this.piece[i]===FALLS?(this.cut[i]&SHARE)/FINE:0}
  to(i){return this.piece[i]===STAYS?(this.cut[i]&SHARE)/FINE:1}
  // Where tree i really parts when it is hit at a share of its height: between two
  // boughs, which can be half a metre away. Its body has to know that as well.
  partsAt(i,at){
    return Math.max(1,Math.round(models.breakAt(models.KIND_NAMES[this.trees.kind[i]],at,this.variant[i])*FINE))/FINE
  }
  // Breaks tree i at a share of its height. Returns the number of what falls: the
  // tree itself when it comes out with its roots or has been broken before.
  part(i,at,sawn,free){
    const {trees,cut,piece}=this
    if(at<=0||cut[i]||i>=this.count||!models.brokenParts)return i
    const j=this.allot(free)
    if(j<0)return i
    const a=this.partsAt(i,at)
    for(const key of ['x','y','z','size','kind','yaw'])trees[key][j]=trees[key][i]
    for(const key of ['fine','variant','black'])this[key][j]=this[key][i]
    cut[i]=cut[j]=Math.round(a*FINE)|(sawn?SAWN:0)
    piece[i]=STAYS
    piece[j]=FALLS
    trees.state[j]=DOWN
    if(a*trees.size[i]<LOW)trees.state[i]=DOWN
    return j
  }
  // The next number for a log. After LOGS of them the oldest ones are taken back.
  allot(free){
    for(let k=0;k<24;k++){
      const j=this.count+this.logs%LOGS
      this.logs++
      if(this.logs<=LOGS||free(j))return j
    }
    return -1
  }
  // The parts of this piece, one metre high with the foot of the tree at the origin.
  // `plain`: every kind has two shapes, and one of them will do for a far shadow.
  parts(i,level,look,plain=false){
    const {trees,cut,variant}=this,kind=models.KIND_NAMES[trees.kind[i]],amount=this.fine[i]/8
    if(!cut[i])return models.treeParts(kind,level,look,plain?variant[i]&~1:variant[i],amount)
    const b=models.brokenParts(kind,level,look,variant[i],(cut[i]&SHARE)/FINE,cut[i]>=SAWN,amount)
    return this.piece[i]===STAYS?b.stays:b.falls
  }
  // Everything that makes a difference to parts() in one number.
  key(i,level,look){
    return ((((this.trees.kind[i]*3+level)*3+look)*VARIANTS+this.variant[i])*9+this.fine[i])*4096+this.cut[i]*3+this.piece[i]
  }
}
