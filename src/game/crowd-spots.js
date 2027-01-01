import {vec} from './common.js'
import {chance} from './crowd-attitude.js'
import {HAUL,armsFor} from './crowd-haul.js'
import {MOOD,begin,goTo,moveOn} from './crowd-mood.js'
import {stepOn,turnTo} from './crowd-motion.js'
import {FURNITURE,benchPlaces} from './crowd-furniture.js'
import {UNSET} from './crowd-person.js'
import {onDuty} from './crowd-folk.js'

// Places where people stay for a while: in line in front of a counter, on a seat, at a
// baggage belt. They are read from what the builders have put there, see
// crowd-furniture.js, and each group of them hangs on the corner of the walks from which
// one gets there. a.stay is the place that somebody has taken. Whoever stands or sits
// there costs next to nothing: they avoid nobody and look for no way.
const {WAITING}=MOOD
const NEAR=9.5,ENTRY=.27           // metres from the corner, half of a person who squeezes in
const ALIVE=115                    // metres: in lines closer than this things move on
const SHARE=.62                    // of the people of a district have a place at first
const JOINS=.42,TIRED=45,STALE=8
const LONG=1e9,SLIDE=1.1,SIT=1.7
const heading=vec()

// Does somebody hold this place, or are they on their way to it?
export const held=place=>{
  const a=place.who
  return a!==null&&a.stay===place&&!a.dead&&(a.spot!==null||a.act===WAITING)
}
const towards=(from,to,most)=>from<to?Math.min(to,from+most):Math.max(to,from-most)

export class Spots{
  constructor(crowd){
    this.crowd=crowd
    this.groups=[]
    this.near=[]
    this.turn=0
    this.next=0
    const {city}=crowd.arena
    for(const d of crowd.districts){
      d.first=[]
      if(!d.solids)continue
      for(const o of city.props)if(o.p.x>d.left-12&&o.p.x<d.right+12&&o.p.z>d.top-12&&o.p.z<d.bottom+12)this.furnish(d,o)
      this.choose(d)
    }
  }
  furnish(d,o){
    const known=o.parts.find(a=>FURNITURE[a.shape]),sets=known?FURNITURE[known.shape]():o.kind==='bench'?benchPlaces(o):null
    if(!sets)return
    const seed=Math.round(o.p.x*7+o.p.z*31)|0
    for(const [n,{open,groups}] of sets.entries())if(chance(seed+n*17)<open)
      for(const g of groups)this.group(d,o,g,seed+n*17)
  }
  // The same in the world, if there is a way to it.
  group(d,o,{places,...more},seed){
    const floor=o.p.y-o.s.y*.5,g={places:[],line:false,staff:false,gate:false,busy:false,serve:0,stay:null,share:1,...more,thing:o,home:o.p.clone(),node:null,deck:null,next:-LONG,shut:false}
    for(const at of places){
      const p=vec(at.x,0,at.z).applyQuaternion(o.q).add(o.p).setY(floor),look=vec(at.dx*6,0,at.dz*6).applyQuaternion(o.q).add(p).setY(floor+1.3)
      const front=at.sits&&!g.staff?vec(at.x+at.dx*.72,0,at.z+at.dz*.72).applyQuaternion(o.q).add(o.p).setY(floor):null
      g.places.push({p,look,front,sits:!!at.sits,who:null,group:g})
    }
    const last=g.places.at(-1),entry=last.front??last.p
    g.node=this.corner(d,entry,g.staff)
    if(!g.node)return
    g.deck=g.node.deck??null
    if(!g.staff)(g.node.spots??=[]).push(g)
    this.groups.push(g)
    const long=g.line?Math.round(g.places.length*g.share*(.3+.9*chance(seed+5))):0
    for(const [k,place] of g.places.entries())if(g.line?k<long:chance(seed+k*29)<g.share)d.first.push(place)
  }
  // The closest corner from which nothing is in the way. Staff only needs one to flee to.
  corner(d,p,staff){
    const solids=p.y>2?d.halls?.solids:d.solids
    if(!solids)return null
    const list=[]
    for(const n of d.nodes)if(Math.abs(n.p.y-p.y)<1&&n.links.length){
      const d2=(n.p.x-p.x)**2+(n.p.z-p.z)**2
      if(d2<NEAR*NEAR)list.push({n,d2})
    }
    list.sort((a,b)=>a.d2-b.d2)
    if(staff)return list[0]?.n??null
    return list.slice(0,6).find(({n})=>!solids.blocked(n.p.x,n.p.z,p.x,p.z,ENTRY))?.n??null
  }
  // Not more than a share of the people of the district. The lines are whole, and the
  // seats get the rest, evenly everywhere. The last one in the list is first.
  choose(d){
    const first=d.first.filter(({group:g})=>g.line||g.staff||g.busy),free=d.first.filter(place=>!first.includes(place))
    const keep=(d.folk.people*SHARE-first.length)/Math.max(1,free.length),rank=place=>chance(Math.round(place.p.x*53+place.p.z*97)|0)
    d.first=[...free.filter(place=>rank(place)<keep).sort((a,b)=>rank(a)-rank(b)),...first]
  }
  // Puts a new person at their place. A trolley does not go into a line.
  station(a,place){
    if(place.group.line&&a.style.haul===HAUL.CART){
      a.style={...a.style,haul:HAUL.CASE}
      a.tow=armsFor(a.style)
    }
    this.take(a,place)
    a.spot=null
    a.p.copy(place.p)
    a.v.set(0,0,0)
    a.speed=0
    a.face.subVectors(place.look,place.p).setY(0).normalize()
    begin(a,WAITING,a.spotFor,place.look)
    a.seated=place.sits?1:0
  }
  take(a,place){
    const {group}=place,{stay}=group,n=chance(a.id*37+this.turn)
    place.who=a
    a.stay=place
    a.from=a.dest=group.node
    a.lap=group.staff?0:1
    a.wait=0
    goTo(a,place.front??place.p,WAITING,stay?stay[0]+(stay[1]-stay[0])*n:LONG,place.look)
  }
  // Somebody comes past a corner with places and has time. Two who are out together
  // stay together.
  join(a,node){
    if(a.panic>0||a.limp>0||a.partner||a.friend||a.escort||a.strip||a.bored>this.crowd.time||a.role!=='civilian'||onDuty(a.style.trade,node.block.area))return false
    const n=a.id*131+(this.crowd.tick>>3),mate=a.mate?.stay?.group,g=mate&&node.spots.includes(mate)?mate:node.spots[chance(n+3)*node.spots.length|0]
    if(g!==mate&&chance(n)>JOINS||g.shut||g.gate||g.line&&a.style.haul===HAUL.CART)return false
    const place=this.room(g,n)
    if(!place)return false
    this.take(a,place)
    return true
  }
  // The end of the line, or any free place.
  room({places,line},n){
    if(line){
      let k=places.length
      while(k>0&&!held(places[k-1]))k--
      return places[k]??null
    }
    const from=chance(n+11)*places.length|0
    for(let i=0;i<places.length;i++){
      const place=places[(from+i)%places.length]
      if(!held(place))return place
    }
    return null
  }
  step(eye){
    const {crowd,near}=this
    if(!this.groups.length)return
    if(crowd.tick>=this.next){
      this.next=crowd.tick+60
      near.length=0
      for(const d of crowd.districts)d.halls?.mend(crowd.arena.structures)
      for(const g of this.groups)if(!g.shut&&(g.home.x-eye.x)**2+(g.home.z-eye.z)**2<ALIVE*ALIVE)near.push(g)
    }
    // Everybody has their turn twice in a second.
    this.turn=(this.turn+1)%30
    for(let i=this.turn;i<near.length;i+=30)this.look(near[i])
  }
  look(g){
    const {crowd}=this,{places,thing,home}=g
    if(thing.p.distanceToSquared(home)>.04||g.deck?.member&&g.deck.member.standing===false){
      this.shutDown(g)
      return
    }
    for(const place of places)if(place.who!==null&&!held(place)){
      if(place.who.stay===place)place.who.stay=null
      place.who=null
    }
    if(!g.line)return
    // Whoever is at home for the night has left the line to the others.
    for(const {who} of places)if(who?.lo===UNSET)moveOn(crowd,who)
    this.forward(places)
    const first=places[0].who
    if(!g.serve||!first||first.act!==WAITING)return
    // Nobody has been served for a while, or the player has just come near: whoever is in
    // front has some time left, or all the lines would move up at once.
    if(g.next<crowd.time-STALE)g.next=crowd.time+g.serve*chance(first.id*7+g.places.length)
    if(crowd.time<g.next)return
    g.next=crowd.time+g.serve*(.5+chance(first.id+crowd.tick))
    first.bored=crowd.time+TIRED
    first.wait=0
  }
  // One of the line at a time moves up.
  forward(places){
    for(let k=1;k<places.length;k++){
      const a=places[k].who
      if(!a||places[k-1].who||a.act!==WAITING)continue
      places[k].who=null
      a.act=0
      this.take(a,places[k-1])
      return
    }
  }
  // Whatever stood here has been knocked over.
  shutDown(g){
    g.shut=true
    for(const place of g.places){
      const a=place.who
      place.who=null
      if(a?.stay!==place)continue
      if(a.act)moveOn(this.crowd,a)
      else{a.stay=null;a.spot=null}
    }
  }
}

// Somebody at their place: they slide the last step onto the seat, sit down and get up.
// Returns false once they are on their way again.
export function stand(crowd,a,dt){
  const {stay,p}=a
  if(a.act!==WAITING)return false
  const leaves=a.wait<=0,x=stay.p.x-p.x,z=stay.p.z-p.z,d=Math.sqrt(x*x+z*z)
  a.seated=towards(a.seated,stay.sits&&!leaves?1:0,dt*SIT)
  if(leaves&&!a.seated){
    a.bored=Math.max(a.bored,crowd.time+TIRED)
    moveOn(crowd,a)
    return false
  }
  if(d>.004){
    const k=Math.min(1,dt*SLIDE/d)
    p.x+=x*k
    p.z+=z*k
  }
  p.y=stay.p.y
  a.v.set(0,0,0)
  a.speed=0
  turnTo(a,heading.subVectors(stay.look,p).setY(0),dt)
  stepOn(a,dt)
  return true
}
// The next of those who have a place from the start, or null.
export const vacancy=d=>{
  while(d.first?.length){
    const place=d.first.pop()
    if(!place.who)return place
  }
  return null
}
