import {PITCH} from './common.js'
import {STAYS} from './crowd-exodus.js'

// What is left of a fallen district: hardly anybody. Most of its people and drivers go at
// once, for good. Those near the player run over its edge, see crowd-exodus.js, and the
// drivers hurry out of it. Everybody else there is only a line in a list, see
// crowd-sleep.js and traffic-around.js, and is taken off it. From then on no driver turns
// into its inner streets, and nobody strolls in. All of it is done once, when a district
// falls. Nobody is counted, and whoever stays is nobody's fault.
const SEEN=420            // metres from the player to a district out of which one sees them run
const RUN=80              // seconds until its houses are empty
const FIRST=15            // and until the first of those in the street are gone for good, if nobody looks
const HURRY=30            // for so long its drivers step on it

const within=({left,right,top,bottom},x,z)=>x>=left&&x<=right&&z>=top&&z<=bottom
const away=({left,right,top,bottom},x,z)=>Math.hypot(Math.max(left-x,0,x-right),Math.max(top-z,0,z-bottom))
// Does this stretch of a street lie inside, and not on the edge, where others pass by?
const inside=({left,right,top,bottom},axis,line,n)=>{
  const x=axis?(n+.5)*PITCH:line*PITCH,z=axis?line*PITCH:(n+.5)*PITCH
  return x>left+1&&x<right-1&&z>top+1&&z<bottom-1
}

export class DistrictExodus{
  constructor(arena){
    this.arena=arena
    this.boxes=[]
    this.todo=[]          // one piece of work in a step
    this.houses=[]        // {box,at}: the houses in there are empty from then on
  }
  // `district` is one of arena.districts, and has just fallen.
  leave({id,box}){
    const {crowd,trafficGrid}=this.arena
    this.boxes.push(box)
    if(crowd)this.todo.push(()=>this.people(crowd,id,box))
    if(trafficGrid?.around)this.todo.push(()=>this.drivers(trafficGrid,box))
  }
  people(crowd,id,box){
    const {eye}=crowd,goes=a=>a.id%STAYS>0
    crowd.sleep.desert(box,goes)
    // Nobody has been there yet, so nobody of them has been made.
    for(const d of crowd.districts)if(d.area?.id===id)d.missing=Math.ceil(d.missing/STAYS)
    // Like those who come out of a house: in the street for a while, then out of sight.
    for(const a of crowd.people)if(a.role==='civilian'&&a.transient===undefined&&!a.dead&&goes(a)&&within(box,a.p.x,a.p.z)){
      a.transient=crowd.time+FIRST+(RUN-FIRST)*a.trait
    }
    const near=away(box,eye.x,eye.z)<SEEN
    if(near)crowd.exodus.district('fallen',box)
    this.houses.push({box,at:crowd.time+(near?RUN:0)})
  }
  drivers(grid,box){
    const {arena,boxes}=this,{around:{waiting},balance}=grid,goes=car=>!!car.speed&&car.serial%STAYS>0
    for(let i=waiting.length-1;i>=0;i--){
      const plan=waiting[i]
      if(!goes(plan)||!within(box,plan.x,plan.z))continue
      waiting[i]=waiting[waiting.length-1]
      waiting.pop()
      balance.forgo(plan.x,plan.z)
    }
    for(const car of arena.cars){
      const {x,z}=car.p
      if(!goes(car)||car.active||car.abandoned||car.leaving||!within(box,x,z))continue
      car.leaving=true
      car.panicUntil=Math.max(car.panicUntil,arena.time+HURRY)
      balance.forgo(x,z)
    }
    grid.shut??=(axis,line,n)=>boxes.some(b=>inside(b,axis,line,n))
  }
  step(){
    const {todo,houses,arena}=this,{crowd}=arena
    if(todo.length)todo.shift()()
    if(!houses.length)return
    for(let i=houses.length-1;i>=0;i--)if(crowd.time>=houses[i].at){
      const [{box}]=houses.splice(i,1)
      for(const b of arena.city.towers)if(within(box,b.x,b.z))crowd.evacuation.set(b,Infinity)
    }
  }
  dispose(){
    const {trafficGrid}=this.arena
    if(trafficGrid)trafficGrid.shut=null
    this.arena=null
  }
}
