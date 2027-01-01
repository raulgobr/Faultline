import {vec} from './common.js'
import {MOOD,interrupt} from './crowd-mood.js'
import {arrival} from './crowd-folk.js'
import {chance} from './crowd-attitude.js'
import {held} from './crowd-spots.js'
import {toWorld} from './ramp-plan.js'

// The gates of the large terminal. arena.airtraffic says which planes stand at their
// bridges. A while after one has docked its passengers come out of the bridge one after
// the other and walk off into the pier. Before it leaves, those in line at the desk go
// aboard, and whoever sits nearby gets up and joins the line. Who has gone aboard comes
// out again with the next plane, so there are never more people than before.
//
// The bridge belongs to arena.ramp, see ramp-bridge.js: a round house behind the glass,
// from which a tunnel turns away to the door of the plane. Nobody goes through it while
// it is on its way, and whoever is inside falls with it.
const NEAR=150,SEATS=17
// Seconds after the plane has docked, and before it leaves.
const LEAVE=[12,54],BOARD=[46,4],LINE_UP=14
const PACE=[1.2,2.5]
const WALL=3.3,HOUSE=2.4,INTO=3.6  // metres from the desk to the glass, on to the round house and into the tunnel
const ABOARD=26,NEW=36             // people kept for the next plane, and made for the first ones
const CLOSE=.72

export class Gates{
  constructor(crowd){
    this.crowd=crowd
    this.under=[]
    this.made=0
    const {city}=crowd.arena
    this.list=crowd.spots.groups.filter(g=>g.gate).map(group=>this.gate(group,city.places)).filter(Boolean)
  }
  gate(group,places=[]){
    const at=places.find(p=>p.kind==='gate'&&Math.hypot(p.x-group.home.x,p.z-group.home.z)<8)
    if(!at)return null
    // The desk stands beside the way out, and its line comes from the middle of the pier.
    const first=group.places[0].p,last=group.places.at(-1).p,s=Math.sign(first.x-last.x)||1,y=first.y
    const seats=this.crowd.spots.groups.filter(g=>!g.line&&!g.staff&&Math.abs(g.places[0].p.y-y)<1&&Math.hypot(g.home.x-at.x,g.home.z-at.z)<SEATS)
    return {id:at.name.split(' ').pop(),group,seats,next:0,call:0,aboard:[],
      out:s,door:vec(at.x+s*WALL,y,at.z),house:vec(at.x+s*(WALL+HOUSE),y,at.z),deep:vec(at.x+s*(WALL+HOUSE+INTO),y,at.z),hall:vec(at.x-s*2.4,y,at.z)}
  }
  // Is there a bridge, or none that could be missing?
  has(g){
    const {ramp}=this.crowd.arena
    return !ramp||ramp.bridges.has(g.id)
  }
  // Looks where the way through the bridge is. Returns false until it is at the door.
  through({id,house,deep}){
    const {ramp}=this.crowd.arena,b=ramp?.bridges.get(id)
    if(!b)return !ramp
    if(b.reach!==1)return false
    toWorld(b.stand,b.at.x,b.at.z,house)
    const x=b.tip.x-house.x,z=b.tip.z-house.z,k=INTO/(Math.hypot(x,z)||1)
    deep.x=house.x+x*k
    deep.z=house.z+z*k
    return true
  }
  step(eye){
    const {crowd,list}=this,air=crowd.arena.airtraffic
    if(!list.length||!air?.stands)return
    if(this.under.length)this.lead()
    for(const g of list){
      const {home}=g.group
      if((home.x-eye.x)**2+(home.z-eye.z)**2>NEAR*NEAR||g.group.shut)continue
      const spot=air.stands.get(g.id),plane=spot?.plane,docked=spot?.state==='docked'&&plane&&!plane.dead&&!air.closed&&this.has(g)
      const since=docked?air.time-spot.since:-1,left=docked?plane.ready-air.time:-1
      g.group.gate=!docked||since<LEAVE[1]-LINE_UP
      if(!docked||crowd.time<g.next||!this.through(g))continue
      if(since>LEAVE[0]&&since<LEAVE[1])this.out(g)
      else if(left<BOARD[0]&&left>BOARD[1])this.board(g)
      else continue
      g.next=crowd.time+PACE[0]+(PACE[1]-PACE[0])*chance(crowd.tick)
    }
  }
  // Somebody comes out of the bridge.
  out(g){
    const {crowd}=this,{node}=g.group,old=g.aboard.shift()
    if(!old&&(this.made>=NEW||crowd.people.length>=crowd.sleep.most))return
    if(old)crowd.sleep.bring(old,g.deep)
    else this.made++
    const a=old??arrival(crowd,crowd.districts.find(d=>d.halls&&d.nodes.includes(node)),g.deep,node)
    a.from=a.dest=node
    a.bored=crowd.time+70
    a.face.subVectors(g.house,g.deep).setY(0).normalize()
    this.under.push({a,g,way:[g.house,g.door,g.hall],k:0,aboard:false})
    a.spot=g.house
  }
  // The first of the line goes through the glass gate and into the bridge.
  board(g){
    const {crowd}=this,{places}=g.group,a=places[0].who
    this.call(g)
    if(!a||!held(places[0])||a.act!==MOOD.WAITING)return
    interrupt(a)
    a.from=a.dest=g.group.node
    this.under.push({a,g,way:[g.door,g.house,g.deep],k:0,aboard:true})
    a.spot=g.door
    crowd.spots.forward(places)
  }
  // One of those who sit at this gate gets up for the line.
  call(g){
    const {spots}=this.crowd,end=spots.room(g.group,0)
    if(!end)return
    for(const seat of g.seats)for(const place of seat.places)if(held(place)&&place.who.act===MOOD.WAITING){
      const a=place.who
      interrupt(a)
      spots.take(a,end)
      return
    }
  }
  // Everybody on their way through a gate, from one point to the next.
  lead(){
    const {under,crowd}=this
    for(let i=under.length-1;i>=0;i--){
      const o=under[i],{a,g,way}=o,to=way[o.k]
      if((a.p.x-g.door.x)*g.out>.2&&!this.has(g)){
        under.splice(i,1)
        a.spot=null
        a.airborne=true
        continue
      }
      if(a.dead||a.panic>0||a.injury||a.spot!==to){
        under.splice(i,1)
        continue
      }
      if((a.p.x-to.x)**2+(a.p.z-to.z)**2>CLOSE*CLOSE)continue
      if(++o.k<way.length){
        a.spot=way[o.k]
        continue
      }
      under.splice(i,1)
      a.spot=null
      if(o.aboard)this.stow(g,a)
      else{
        a.from=null
        a.dest=g.group.node
      }
    }
  }
  stow(g,a){
    const {crowd}=this,index=crowd.people.indexOf(a)
    if(index<0)return
    if(g.aboard.length<ABOARD){
      crowd.sleep.stow(index)
      g.aboard.push(a)
    }else crowd.remove(index)
  }
}
