import {CENTRAL,EAST,FIELD,FIELD_EAST,FIELD_WEST,GOLDFIELD,HIGHMOOR,HILLS,MERIDIAN,NORTH,PINEWOOD,QUARRY,SOUTH,WEST} from './world.js'
import {GATE,crossings,isOpen,stretches,streetAt} from './street-net.js'

// The shores share their drivers over the bridges. So that none of them runs
// empty in the long run, a driver prefers the direction in which there is more
// room, compared with the beginning. Whoever is on a bridge or a dam counts for
// no shore. From the seventh on they are the places of the larger world, to which
// no tunnel leads straight: see homecomer() in newcomers.js.
export const SHORES=[CENTRAL,NORTH,WEST,EAST,SOUTH,HILLS,FIELD_EAST,FIELD_WEST,FIELD,MERIDIAN,PINEWOOD,HIGHMOOR,GOLDFIELD,QUARRY]
const BETWEEN=SHORES.length
export const ISLAND=0
// The shore at the far end of bridge k, as an index into SHORES.
const beyond=[1,2,4,3]
export function shoreOf(x,z){
  for(let i=0;i<BETWEEN;i++){
    const {left,right,top,bottom}=SHORES[i]
    if(x>=left&&x<=right&&z>=top&&z<=bottom)return i
  }
  return BETWEEN
}

export class Balance{
  constructor(){
    this.usual=new Float64Array(BETWEEN+1)
    this.now=new Float64Array(BETWEEN+1)
    this.total=0
  }
  begin(cars,working,drivers){
    this.count(cars,working,drivers)
    this.usual.set(this.now)
    this.total=this.sum()
  }
  // Somebody from this place is gone for good, and nobody comes for him.
  forgo(x,z){
    const shore=shoreOf(x,z)
    if(this.usual[shore]<=0)return
    this.usual[shore]--
    this.total--
  }
  sum(){return this.now.reduce((a,b)=>a+b,0)}
  // `drivers` are those who have no car at the moment. Whoever has come to the
  // shore he was sent to turns where he likes.
  count(cars,working,drivers=[]){
    this.now.fill(0)
    for(const {speed,x,z} of drivers)if(speed)this.now[shoreOf(x,z)]++
    for(const car of cars){
      if(!working(car)||car.quay)continue
      const shore=shoreOf(car.p.x,car.p.z)
      this.now[shore]++
      if(car.errand===shore)car.errand=-1
    }
  }
  fullness(i){return this.usual[i]?this.now[i]/this.usual[i]:1}
  // Is there more room on the other side of bridge k?
  wants(k,leaving){
    const near=this.fullness(ISLAND),far=this.fullness(beyond[k])
    return leaving?far<=near:near<=far
  }
  // The shore that has lost most of its drivers, among those that somebody can
  // reach, or -1.
  emptiest(reachable=()=>true){
    let best=-1
    for(let i=0;i<BETWEEN;i++)if(this.now[i]<this.usual[i]&&(best<0||this.fullness(i)<this.fullness(best))&&reachable(i))best=i
    return best
  }
}

// The tunnels through which new cars come, as far as a street goes on behind
// them, and the shores that lie straight ahead, each with the bridges on the way:
// from the west and the east the island behind the first shore, from the north
// everything down to the airport.
const reach={1:{2:[],0:[1]},3:{3:[],0:[3]},0:{5:[],1:[],0:[0],4:[0,2]}}
export const leadsTo=({shores},shore,bridges)=>!!shores[shore]?.every(k=>bridges[k]?.roadOpen)
export function tunnels(net){
  return stretches.filter(s=>s.kind===GATE).flatMap(({axis,line,from,to,low,high})=>{
    const {k}=crossings.find(c=>c.axis===axis&&c.line===line&&(axis?c.dir===Math.sign(from):c.dir<0)),sign=from<0?1:-1
    const inner=sign>0?to:from-1
    if(!isOpen(net,axis,line,inner)&&!isOpen(net,1-axis,sign>0?to:from,line)&&!isOpen(net,1-axis,sign>0?to:from,line-1))return []
    return [{k,axis,line,sign,street:streetAt(axis,line),at:sign>0?low:high,shores:reach[k],nextCar:0,last:null}]
  })
}
