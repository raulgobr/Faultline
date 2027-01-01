import {vec} from './common.js'
import {landAt} from './world.js'

// The crater under the core: far wider than any other, and shallow. The ground is a
// lattice of squares, see craters.js, and only one of them is cut in a step. The
// paving around it gets its new edge at the end, one slab at a time.
export const RADIUS=62,DEPTH=9       // metres
const SQUARE=16
const FROM=30                        // metres of the wave at which the digging begins
const PAUSE=2                        // steps from one square to the next

export class Bowl{
  constructor(arena,p){
    const {craters}=arena,land=landAt(p.x,p.z,2)
    this.arena=arena
    this.bowl={x:p.x,z:p.z,radius:RADIUS,depth:DEPTH}
    this.land=land
    this.squares=[]
    this.wait=0
    this.changed=[]
    this.slabs=null
    this.done=!craters||!land
    if(this.done)return
    const reach=RADIUS+1
    for(let x=Math.floor((p.x-reach)/SQUARE)*SQUARE;x<=p.x+reach;x+=SQUARE)
      for(let z=Math.floor((p.z-reach)/SQUARE)*SQUARE;z<=p.z+reach;z+=SQUARE)this.squares.push({x,z,d:Math.hypot(x+8-p.x,z+8-p.z)})
    this.squares.sort((a,b)=>a.d-b.d)
    this.at=0
  }
  step(front){
    if(this.done||front<FROM||this.wait-->0)return
    this.wait=PAUSE
    const {arena:{craters},squares}=this
    if(!this.at)this.clear()
    if(this.at<squares.length){
      const only=squares[this.at++]
      if(craters.dig(this.land,this.bowl,this.changed,only))craters.revision++
      if(this.at===squares.length){
        craters.list.push(this.bowl)
        this.slabs=craters.paving(this.changed)
      }
      return
    }
    const slab=this.slabs.pop()
    if(slab){
      craters.repave(slab)
      return
    }
    // Whatever still lies there comes to rest on the new ground.
    this.arena.excavate(this.bowl,vec(this.bowl.x,0,this.bowl.z))
    craters.revision++
    this.done=true
  }
  // The houses above it go in the same moment and hold the ground no longer.
  clear(){
    const {arena:{craters},bowl}=this
    craters.foundations=craters.foundations.filter(f=>Math.hypot((f.left+f.right)*.5-bowl.x,(f.top+f.bottom)*.5-bowl.z)>RADIUS+70)
  }
  dispose(){this.arena=this.land=null;this.done=true}
}
