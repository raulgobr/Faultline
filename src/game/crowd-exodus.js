import {clamp,vec} from './common.js'
import {MOOD,begin} from './crowd-mood.js'
import {emptyLobby} from './crowd-escape.js'
import {Roads} from './crowd-roads.js'
import {RESERVOIR} from './terrain.js'

// A whole district on the run. What a part of the town has to get away from is a
// zone here: a reactor that melts, the wave below a broken dam, a wood on fire, the
// path of a falling plane. For each zone every corner of the pavements knows the way
// out, so people take the streets to the nearest safe side instead of turning at
// every corner, and nobody strolls back in. Without a zone nothing here costs time.
//
// `reach` is how far they run from it, `slow` within how many seconds the last of
// them has understood, `after` for how many seconds it goes on after the last word.
const KINDS={
  meltdown:{reach:900,slow:5,after:3,homes:true},
  // Nobody runs from this one any more, but nobody goes there either.
  closed:{reach:300,quiet:true,after:3},
  wave:{reach:170,slow:1.2,after:45},
  woods:{reach:240,slow:7,after:9},
  plane:{reach:75,slow:.6,after:5},
  // Out through the doors to the forecourt, for as long as the terminal is being emptied.
  hall:{reach:33,slow:7,after:75},
  // Over the edge of a district that has just fallen. Later nobody strolls in there.
  fallen:{slow:8,after:80,homes:true},
  deserted:{quiet:true,after:3}
}
export const STAYS=10     // one in so many does not leave a fallen district
const AROUND=260          // metres from the player to the edge of a deserted one that counts
const TURNS=22            // everybody looks round once in this many ticks
const REFRESH=.25         // seconds between two looks at the causes
const KEEP=3.5            // seconds of panic left after the last look
const MOVED=30            // a zone that has moved this far needs new ways
const STAY=[7,16]         // seconds that people look back once they are safe
const DOORS=1.1,HOMES=150 // seconds between two houses that empty, and how near to the player
// Through the large terminal: one pier, the hall, the other pier.
const HALL=[480,880,480,663,404,663,816,663,740,663,740,880]
// Down the valley from the dam to the channel.
const {dam}=RESERVOIR
const VALLEY=[dam.x,dam.z,dam.x+7,dam.z+115,dam.x-43,dam.z+230,dam.x-65,dam.z+290,dam.x-70,-560]

// Metres from a place to a line of points, or to a single one.
export function gap(line,x,z){
  let least=Infinity
  for(let i=0;i===0||i<line.length-2;i+=2){
    const ax=line[i],az=line[i+1],bx=line[i+2]??ax,bz=line[i+3]??az,dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz
    const t=l2?clamp(((x-ax)*dx+(z-az)*dz)/l2,0,1):0
    least=Math.min(least,Math.hypot(x-ax-dx*t,z-az-dz*t))
  }
  return least
}
// Metres from a place to the nearest edge of a box, less than nothing outside.
const depth=({left,right,top,bottom},x,z)=>Math.min(x-left,right-x,z-top,bottom-z)
class Zone{
  constructor(){
    this.kind=''
    this.rule=null
    this.box=null        // of a whole district, which one leaves by the nearest edge
    this.line=[]
    this.p=vec()
    this.reach=this.until=0
    this.table=null
  }
  gap(x,z){return this.box?this.reach-depth(this.box,x,z):gap(this.line,x,z)}
}

export class Exodus{
  constructor(crowd){
    this.crowd=crowd
    this.zones=[]
    this.roads=null
    this.next=this.cursor=this.doors=0
  }
  // Keeps a zone going, or opens one. `line` is a point or a line: x, z, x, z …
  keep(kind,line,y=6,reach=KINDS[kind].reach,box=null){
    const {crowd,zones}=this,rule=KINDS[kind]
    let zone=null
    for(const z of zones)if(z.kind===kind&&z.box===box&&(kind!=='plane'||gap(z.line,line[0],line[1])<200))zone=z
    const fresh=!zone
    if(fresh)zones.push(zone=new Zone())
    zone.until=crowd.time+rule.after
    if(!fresh&&zone.reach===reach&&zone.line.length===line.length&&line.every((v,i)=>Math.abs(v-zone.line[i])<MOVED))return zone
    zone.kind=kind
    zone.rule=rule
    zone.box=box
    zone.line=[...line]
    zone.reach=reach
    zone.p.set(line.at(-2),y,line.at(-1))
    if(rule.quiet)return zone
    this.roads??=new Roads(crowd.nodes)
    zone.table=this.roads.ways((x,z)=>zone.gap(x,z),reach,zone.table)
    return zone
  }
  district(kind,box){
    const {left,right,top,bottom}=box
    return this.keep(kind,[(left+right)/2,(top+bottom)/2],8,Math.min(right-left,bottom-top)/2,box)
  }
  // The zone that somebody at this place has to leave first, or null.
  over(x,z,margin=0){
    let worst=null,most=Infinity
    for(const zone of this.zones){
      if(zone.rule===KINDS.deserted)continue
      const share=(zone.gap(x,z)-margin)/zone.reach
      if(share<1&&share<most){most=share;worst=zone}
    }
    return worst
  }

  step(){
    const {crowd,zones}=this,{time,arena}=crowd
    if(time>=this.next){
      this.next=time+REFRESH
      // In the first step, which nobody sees, and not when the first district falls.
      if(arena.districts)this.roads??=new Roads(crowd.nodes)
      this.causes(arena)
      for(let i=zones.length-1;i>=0;i--)if(zones[i].until<time)zones.splice(i,1)
    }
    if(!zones.length)return
    const {people}=crowd
    for(let i=Math.ceil(people.length/TURNS);i>0;i--){
      if(this.cursor>=people.length)this.cursor=0
      this.look(people[this.cursor++],time)
    }
    if(time>=this.doors){
      this.doors=time+DOORS
      this.homes()
    }
  }
  causes({reactor,wildfire,airtraffic,reservoir,districts}){
    if(reactor){
      const {state,p}=reactor
      if(state==='alarm'||state==='critical'||state==='blast')this.keep('meltdown',[p.x,p.z],12)
      else if(state==='after')this.keep('closed',[p.x,p.z],2)
    }
    const plumes=wildfire?.burning?wildfire.plumes?.list:null
    if(plumes?.length)this.fire(plumes)
    if(airtraffic)for(const plane of airtraffic.planes)if(plane.state==='falling')this.fall(plane)
    if(reservoir?.state==='running')this.wave()
    const {eye}=this.crowd
    if(districts?.down)for(const {down,box} of districts.list)if(down&&depth(box,eye.x,eye.z)>-AROUND)this.district('deserted',box)
  }
  // The column that is nearest to the player, and with it all the others close by.
  fire(plumes){
    const {eye}=this.crowd
    let best=null,least=900**2
    for(const b of plumes){
      const d=(b.p.x-eye.x)**2+(b.p.z-eye.z)**2
      if(d<least){least=d;best=b}
    }
    if(!best)return
    const line=[]
    for(const b of plumes)if(line.length<12&&Math.hypot(b.p.x-best.p.x,b.p.z-best.p.z)<260)line.push(b.p.x,b.p.z)
    this.keep('woods',line,40)
  }
  // Out of the way of a plane: the line along which it comes down, and beyond.
  fall({p,q,speed}){
    const h=Math.max(0,p.y),run=Math.max(40,speed||60)*Math.sqrt(h/5)+90
    const x=-2*(q.x*q.z+q.w*q.y),z=2*(q.x*q.x+q.y*q.y)-1,l=Math.hypot(x,z)||1
    this.keep('plane',[p.x,p.z,p.x+x/l*run,p.z+z/l*run],20)
  }
  wave(){this.keep('wave',VALLEY,8)}
  event(kind,p,obj){
    if(!p)return
    if(kind==='damBreak')this.wave()
    else if(kind==='terminalAlarm'&&obj&&obj===this.crowd.arena.city.concourse)this.keep('hall',HALL,8)
    else if(kind==='planeCrash')this.keep('plane',[p.x,p.z],10)
    else if(kind==='reactorAlarm'||kind==='reactorCritical')this.keep('meltdown',[p.x,p.z],12)
  }

  look(a,time){
    if(a.role!=='civilian'||a.dead||a.indoor||a.airborne||a.down>0||a.injury||a.heardAt>0)return
    const zone=this.over(a.p.x,a.p.z)
    if(!zone||zone.rule.quiet){
      if(a.flight)this.arrived(a)
      return
    }
    if(zone.box&&a.id%STAYS===0)return
    if(a.panic>0){
      a.panic=Math.max(a.panic,KEEP)
      if(!a.flight){a.flight=1;this.face(a)}
      return
    }
    // Who is nearer hears of it first, and some take longer to believe it.
    const {slow}=zone.rule
    this.crowd.warn(a,zone.p,.2+slow*(.25*zone.gap(a.p.x,a.p.z)/zone.reach+.75*a.trait*a.trait),false)
  }
  // Out of it: they stop, turn round and look at what they have run from.
  arrived(a){
    a.flight=0
    if(a.crossing||a.exit||a.act||a.strip||!a.from)return
    a.panic=0
    const zone=this.over(a.p.x,a.p.z,120)
    if(zone)begin(a,a.trait<.3?MOOD.FILMING:a.trait<.4?MOOD.POINTING:MOOD.WATCHING,STAY[0]+(STAY[1]-STAY[0])*a.trait,zone.p)
  }
  // Somebody has just begun to run: the way out may lead back to the last corner.
  face(a){
    if(!this.zones.length||a.crossing||a.exit||a.strip||!a.dest)return
    const zone=this.over(a.p.x,a.p.z)
    if(!zone||zone.rule.quiet)return
    a.flight=1
    const {cost}=zone.table,worth=n=>cost[n.at]+Math.hypot(n.p.x-a.p.x,n.p.z-a.p.z)
    if(a.from&&worth(a.from)<worth(a.dest))[a.from,a.dest]=[a.dest,a.from]
  }
  // Where a runner goes on from the corner that they have reached, or null if no zone
  // tells them. Always closer to the way out, and not all of them by the same street.
  way(a){
    if(!this.zones.length||a.strip)return null
    const {from}=a,zone=this.over(from.p.x,from.p.z)
    if(!zone||zone.rule.quiet)return null
    const {cost}=zone.table,here=cost[from.at]
    let best=null,least=Infinity
    for(const n of from.open||from.links){
      const c=cost[n.at]
      if(c>=here)continue
      const worth=c+Math.hypot(n.p.x-from.p.x,n.p.z-from.p.z)+22*((a.id*.37+n.at*.61)%1)
      if(worth<least){least=worth;best=n}
    }
    return best
  }
  // What it costs somebody at ease to stroll on towards one of the zones.
  toll(from,to){
    let sum=0
    for(const zone of this.zones){
      const there=zone.gap(to.p.x,to.p.z)
      if(there<zone.reach+40&&there<zone.gap(from.p.x,from.p.z))sum+=6
    }
    return sum
  }
  // The houses around the player empty too, one after the other.
  homes(){
    const {crowd}=this,{eye,arena,time}=crowd
    if(crowd.people.length>crowd.evacuationLimit-30)return
    let best=null,least=HOMES
    for(const zone of this.zones)if(zone.rule.homes)for(const b of arena.city.towers){
      if(!b.rows.length||time<(crowd.evacuation.get(b)??0))continue
      const d=Math.hypot(b.x-eye.x,b.z-eye.z)
      if(d<least&&zone.gap(b.x,b.z)<zone.reach){least=d;best=b}
    }
    if(best)emptyLobby(crowd,best,this.over(best.x,best.z)?.p??eye,least)
  }
}
