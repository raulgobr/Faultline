import {PITCH} from './common.js'
import {TileGrid,tileKey} from './crowd-grid.js'
import {UNIFORMED} from './crowd-person.js'
import {above} from './terrain-contact.js'

// A walker reacts to traffic up to a second ahead of its bumper, but only
// within a lane's width to the side.
export const SIDE_CLEARANCE=2.1
const HEADWAY=.98,LATERAL=.75
// Each vehicle is looked at again after this many ticks. Its box includes
// the distance that it can cover until then.
const TURNS=6,STALE=.15
const cellOf=v=>Math.floor(v/PITCH)

// The road as people on foot see it: one box per vehicle, outside of which
// nobody can notice it. Boxes sit side by side in memory, and a walker reads
// the few on the same block. The vehicle itself is only consulted inside.
export class RoadView{
  constructor(){
    this.cars=[]
    this.boxes=new Float64Array(0)
    this.spans=new Int32Array(0)
    this.cells=new TileGrid()
    this.count=0
    this.turn=0
  }
  // A few vehicles every tick, or all of them after a change of scene.
  update(cars,everyone=false){
    if(cars!==this.cars){
      this.cars=cars
      everyone=true
    }
    if(cars.length*4>this.boxes.length)this.grow(cars.length+64)
    const step=everyone?1:TURNS
    this.turn=(this.turn+1)%TURNS
    for(let i=everyone?0:this.turn;i<Math.max(cars.length,this.count);i+=step)this.place(i,cars[i])
    if(everyone||cars.length>this.count)this.count=cars.length
  }
  grow(n){
    const boxes=new Float64Array(n*4),spans=new Int32Array(n*4).fill(1)
    boxes.set(this.boxes)
    spans.set(this.spans)
    // An empty slot spans from 1 to 0 and covers no cell.
    for(let i=this.spans.length;i<spans.length;i+=4)spans[i+1]=spans[i+3]=0
    this.boxes=boxes
    this.spans=spans
  }
  place(i,car){
    const k=i*4,{boxes,spans}=this
    if(!car||above(car.p)>4.5){this.assign(i,1,0,1,0);return}
    const {x,z}=car.p,speed=Math.abs(car.velocity??car.speed??0),half=(car.s?.z||4)*.5
    const wide=(car.s?.x||2)*.5+LATERAL+SIDE_CLEARANCE
    // A turning, uniformed or damaged vehicle may point anywhere.
    const free=!!car.turn?.travel||!!car.military||!!UNIFORMED[car.kind]||!!car.active
    const long=Math.max(half+1.2,half+.7+speed*(HEADWAY+STALE),free?wide:0)
    const rx=free||car.axis===1?long:wide,rz=free||car.axis!==1?long:wide
    boxes[k]=x
    boxes[k+1]=z
    boxes[k+2]=rx
    boxes[k+3]=rz
    const x0=cellOf(x-rx),x1=cellOf(x+rx),z0=cellOf(z-rz),z1=cellOf(z+rz)
    if(spans[k]!==x0||spans[k+1]!==x1||spans[k+2]!==z0||spans[k+3]!==z1)this.assign(i,x0,x1,z0,z1)
  }
  assign(i,x0,x1,z0,z1){
    const {spans,cells}=this,k=i*4
    for(let x=spans[k];x<=spans[k+1];x++)for(let z=spans[k+2];z<=spans[k+3];z++)cells.delete(tileKey(x,z),i)
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)cells.add(tileKey(x,z),i)
    spans[k]=x0
    spans[k+1]=x1
    spans[k+2]=z0
    spans[k+3]=z1
  }
  // Slots of the vehicles on this block, for use with noticed().
  around(p){return this.cells.get(tileKey(cellOf(p.x),cellOf(p.z)))}
  noticed(i,p){
    const {boxes}=this,k=i*4
    const dx=p.x-boxes[k],rx=boxes[k+2]
    if(dx>=rx||dx<=-rx)return false
    const dz=p.z-boxes[k+1],rz=boxes[k+3]
    return dz<rz&&dz>-rz&&i<this.cars.length
  }
}
