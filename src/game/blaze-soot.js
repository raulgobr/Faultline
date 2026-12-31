import {suiteAddress} from './common.js'
import {BAYS,LEVELS} from './blaze-fire.js'

// How hot every bay is and how black, for the facade shader. Two bytes for a
// bay: heat, which is gone when the fire is, and soot, which stays. Buildings
// lie side by side, 36 bays wide and 64 storeys high, under the same address
// that their panels carry. So no panel has to be packed again when it burns.
export const ROW=56,WIDTH=ROW*BAYS,HEIGHT=3*LEVELS,LOTS=113
// Two buildings on different shores can share an address, see suiteAddress().
// The top storey, which no building has, says where this one stands.
export const PLACE=LEVELS-1,REACH=2048
const STEP=5 // smaller changes than this wait
export const PLACES=16 // buildings whose pillars and floors are black as well

// Walls of more than six bays begin again, as their addresses do.
const bayOf=({i,j})=>i%6*6+j%6
export const lotOf=b=>Math.floor((suiteAddress(b,0,0)%4096-1)/BAYS)

export class Soot{
  constructor(){
    this.data=new Uint8Array(WIDTH*HEIGHT*2)
    this.owner=new Array(LOTS).fill(null)
    this.levels=new Uint8Array(LOTS)  // storeys that hold anything
    this.dirty=new Uint8Array(LOTS)
    this.waiting=false
    this.version=0
    this.places=[]                                  // buildings, the latest last
    this.boxes=new Float32Array(PLACES*4)           // their middle and half their size
    this.lots=new Float32Array(PLACES*4)            // lot, bays along x and z, height of the ground floor
    this.count=0
  }
  // The building that the marks of this lot are for from now on.
  claim(b){
    const lot=lotOf(b)
    if(this.owner[lot]===b)return
    const at=this.at(lot,0,0)
    for(let f=0;f<LEVELS;f++)this.data.fill(0,at+f*WIDTH*2,at+(f*WIDTH+BAYS)*2)
    this.owner[lot]=b
    this.levels[lot]=Math.min(LEVELS-1,b.rows.length)
    const place=this.at(lot,PLACE,0),x=Math.round((b.x+REACH)*16),z=Math.round((b.z+REACH)*16)
    this.data[place]=x>>8;this.data[place+1]=x&255
    this.data[place+2]=z>>8;this.data[place+3]=z&255
    this.touch(lot)
    this.remember(b)
  }
  // Pillars, floors and beams carry no address. The shader finds them by
  // where they are, for as many buildings as it can look through.
  remember(b){
    const list=this.places.filter(o=>o!==b).concat(b).slice(-PLACES)
    this.places=list
    this.count=list.length
    list.forEach((o,i)=>{
      this.boxes.set([o.x,o.z,o.w*.5,o.d*.5],i*4)
      this.lots.set([lotOf(o),o.nx,o.nz,o.base],i*4)
    })
  }
  at(lot,f,bay){return ((Math.floor(lot/ROW)*LEVELS+f)*WIDTH+lot%ROW*BAYS+bay)*2}
  mark(b,f,tile,heat,soot){
    const lot=lotOf(b),n=this.at(lot,f,bayOf(tile)),{data}=this
    const h=Math.round(heat*255),s=Math.max(data[n+1],Math.round(soot*255))
    if(Math.abs(h-data[n])<STEP&&h&&s-data[n+1]<STEP&&s<255)return
    if(h===data[n]&&s===data[n+1])return
    data[n]=h
    data[n+1]=s
    // The wall ends here, and with it the soot, not one bay before.
    const {i,j}=tile
    if(i===b.nx-1&&i<5)data[n+13]=s
    if(j===b.nz-1&&j<5)data[n+3]=s
    this.touch(lot)
  }
  burnt(b,f,tile){
    const lot=lotOf(b)
    return this.owner[lot]===b?this.data[this.at(lot,f,bayOf(tile))+1]/255:0
  }
  // No bay of this building glows any more.
  cool(b){
    const lot=lotOf(b)
    if(this.owner[lot]!==b)return
    for(let f=0;f<this.levels[lot];f++)for(let i=0,n=this.at(lot,f,0);i<BAYS;i++)this.data[n+i*2]=0
    this.touch(lot)
  }
  touch(lot){this.dirty[lot]=1;this.waiting=true}
  // The renderer takes what has changed a few times a second.
  publish(){
    if(!this.waiting)return
    this.waiting=false
    this.version++
  }
}
