import {vec,clamp} from './common.js'
import {design,grain} from './crush-front.js'

// The record of one burning building. A fire goes from bay to bay, so all
// that it knows about them lies in flat arrays, one place for each bay: storey
// times bays per storey plus bay. The arrays are made once and used again for
// the next building, and only the bays on the `live` list cost time.
export const BAYS=36,LEVELS=64,MOST=400
export const COLD=0,SMOULDER=1,BURN=2,FEEBLE=3,OUT=4,SOAKED=5
const CELLS=BAYS*LEVELS

export class Fire{
  constructor(){
    this.stage=new Uint8Array(CELLS)
    this.warmth=new Float32Array(CELLS) // taken up from flames next to it, a bay catches fire at 1
    this.left=new Float32Array(CELLS)   // seconds until its stage ends
    this.span=new Float32Array(CELLS)   // how long the stage lasts in all
    this.lost=new Float32Array(CELLS)   // share of its strength that the steel has lost
    this.live=new Uint16Array(MOST)     // bays that smoulder or burn
    this.eye=vec()                      // where it burns highest, for people who look up
    this.posts=[]                       // flames that the fire brigade can see, see blaze-crews.js
    this.spare=[]                       // their records
    this.near=[]                        // buildings that it can jump to
    this.b=null
    this.count=0
    this.top=-1                         // the highest window that burns
  }
  begin(b,unpaid,chain,rng){
    const {floors}=design(b),cells=Math.min(b.rows.length,LEVELS)*b.nx*b.nz
    this.b=b
    this.N=b.nx*b.nz
    this.count=this.most=0
    this.top=-1
    this.height=b.rows.length           // storeys, to see when some of them have come down
    this.fallen=false
    this.age=this.idle=0
    this.saved=0                        // bays that the hoses have put out
    this.dry=false                      // there is no water nearby
    this.fuelled=false                  // petrol, kerosene or a warhead has lit it
    this.told=0                         // what the player has heard: 1 it burns, 2 it will fall
    this.doomed=false                   // it will not stand much longer
    this.unpaid=unpaid
    this.chain=chain
    this.cause=undefined                // what has lit it, for the price of a collapse
    // Old houses have timber floors. They burn through in half the time.
    this.pace=clamp(2.05-.066*(floors-3),.88,2.05)
    this.next=rng()
    this.groan=this.cave=this.call=this.shout=this.roar=0
    this.eye.set(b.x,b.top,b.z)
    this.near.length=this.posts.length=0
    this.stage.fill(COLD,0,cells)
    this.lost.fill(0,0,cells)
    // Some rooms are full of paper and others nearly bare.
    for(let n=0;n<cells;n++)this.warmth[n]=-.6*grain(b,n/this.N|0,n%this.N,0,9)
    return this
  }
  kindle(n,stage,seconds){
    this.stage[n]=stage
    this.left[n]=this.span[n]=seconds
    this.live[this.count++]=n
  }
  // Takes the bay in this place of the list off it. The last one moves up.
  drop(at,stage){
    this.stage[this.live[at]]=stage
    this.live[at]=this.live[--this.count]
  }
  tile(n){return this.b.rows[n/this.N|0]?.tiles[n%this.N]}
  // 0 to 1. It takes a while until all of a room burns, and then dies down.
  glow(n){
    const s=this.stage[n]
    if(s===SMOULDER)return .12
    if(s!==BURN&&s!==FEEBLE)return 0
    const rest=this.left[n]/this.span[n],full=Math.min(1,(1-rest)*7+.15,rest*3.2+.12)
    return s===BURN?full:full*.42
  }
}
