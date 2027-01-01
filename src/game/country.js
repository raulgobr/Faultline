import {vec} from './common.js'
import {FARM_ROAD,MOOR_ROAD,QUARRY_ROAD,WOOD_ROAD} from './world.js'
import {NorthLine} from './north-line.js'

// What the open country does for the city: four roads that can be lost for good, and the
// line that brings the north its power. wildfire.js hangs it up as arena.country.
//   road(id)     true as long as cars get through: 'farm' Orchard Road to Goldfield,
//                'pass' Pass Road to Highmoor, 'sawmill' Timber Road to Pinewood,
//                'quarry' Quarry Road. Once false it stays false.
//   shut(id,p)   closes one for good. The event `roadShut` tells it, with {road:id}.
//   block(id,p,r)  the same with rock on it, r metres around p
//   line         null or the line through the wood, see north-line.js
const ROADS={farm:FARM_ROAD,pass:MOOR_ROAD,sawmill:WOOD_ROAD,quarry:QUARRY_ROAD}
const KERB=7,CAR=3              // metres from the middle to the kerb, and that a car needs

// The first hole that leaves no lane open, alone or with those beside it.
function cutBy({left,right,top,bottom},holes){
  const along=right-left>bottom-top?'x':'z',across=along==='x'?'z':'x',middle=along==='x'?(top+bottom)/2:(left+right)/2
  const on=holes.filter(h=>h.x+h.radius>left&&h.x-h.radius<right&&h.z+h.radius>top&&h.z-h.radius<bottom)
  return on.find(hole=>{
    let free=-KERB
    const gaps=on.filter(h=>Math.abs(h[along]-hole[along])<h.radius).map(h=>{
      const half=Math.sqrt(h.radius**2-(h[along]-hole[along])**2),at=h[across]-middle
      return [at-half,at+half]
    }).sort((a,b)=>a[0]-b[0])
    for(const [from,to] of gaps){
      if(from-free>=CAR)return false
      free=Math.max(free,to)
    }
    return KERB-free<CAR
  })
}

export class Country{
  constructor(arena){
    this.arena=arena
    this.gone=new Set()
    this.holes=0                // revision of the craters that has been looked at
    const line=arena.structures?.list?.find(s=>s.def.role==='northline')
    this.line=line?new NorthLine(arena,line):null
  }
  road(id){return !this.gone.has(id)}
  shut(id,p){
    if(this.gone.has(id)||!Object.hasOwn(ROADS,id))return false
    this.gone.add(id)
    this.arena.emit('roadShut',p.clone(),1,null,{road:id})
    return true
  }
  // For whoever drives, rock from kerb to kerb is like a hole in the road, so it is in the
  // same list, only without any depth: see road-course.js.
  block(id,p,radius){
    const {craters}=this.arena
    if(craters?.list){
      craters.list.push({x:p.x,z:p.z,radius,depth:0})
      craters.revision++
    }
    return this.shut(id,p)
  }
  // Twice a second. Roads cost something only when there is a new hole somewhere.
  look(seconds){
    this.line?.look(seconds)
    const {craters}=this.arena
    if(!craters?.list||craters.revision===this.holes)return
    this.holes=craters.revision
    for(const [id,road] of Object.entries(ROADS)){
      const hole=this.road(id)&&cutBy(road,craters.list)
      if(hole)this.shut(id,vec(hole.x,0,hole.z))
    }
  }
}
