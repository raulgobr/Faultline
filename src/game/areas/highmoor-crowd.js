import {clamp,vec} from '../common.js'
import {MOOD,goTo} from '../crowd-mood.js'
import {HIGHMOOR} from '../world.js'

// When the bell tolls everybody who is out in Highmoor comes to the square, looks at
// the smoke, films it and points. Whoever is too close to a fire runs from it first,
// see crowd-exodus.js, and joins the others afterwards.
const SQUARE={x:100,z:-1414,rx:21,rz:17}    // the open part of the square
const CALLED=150,THERE=40                   // metres from which they come, and from which they pick a place
const LOOKS=10                              // people who are asked at a time
const ROOM=34                               // places on the square
const STAY=[16,34]                          // seconds that somebody stands there
const TRIES=4
const spot=vec()

export class Gathering{
  constructor(arena){
    this.arena=arena
    this.cursor=0
    this.waiting=new Map()                   // who stands there, and until when
  }
  get count(){return this.waiting.size}
  // Ten people are asked five times a second as long as the bell tolls.
  call(fire){
    const {crowd,time}=this.arena
    if(!crowd?.people.length)return
    for(const [a,until] of this.waiting)if(time>until||a.dead||a.panic>0)this.waiting.delete(a)
    for(let i=0;i<LOOKS;i++){
      if(++this.cursor>=crowd.people.length)this.cursor=0
      this.ask(crowd,crowd.people[this.cursor],fire,time)
    }
  }
  ask(crowd,a,fire,time){
    if(a.role!=='civilian'||a.dead||a.panic>0||a.act||a.spot||a.exit||a.strip||a.crossing||a.indoor||a.airborne||a.down>0||a.injury||a.show||!a.from||!a.dest)return
    const {p}=a
    if(p.x<HIGHMOOR.left||p.x>HIGHMOOR.right||p.z<HIGHMOOR.top||p.z>HIGHMOOR.bottom)return
    const d=away(p)
    if(d>CALLED)return
    if(d<THERE){
      const place=this.waiting.size<ROOM&&this.place(crowd,a)
      if(!place)return
      const stay=STAY[0]+(STAY[1]-STAY[0])*a.trait
      this.waiting.set(a,time+stay+d)
      goTo(a,place,a.trait<.3?MOOD.FILMING:a.trait<.45?MOOD.POINTING:MOOD.WATCHING,stay,fire.clone())
    }else if(away(a.from.p)<away(a.dest.p)-2)[a.from,a.dest]=[a.dest,a.from]
  }
  // A free place, in rows that face the fire.
  place(crowd,a){
    for(let i=0;i<TRIES;i++){
      const u=(a.trait*(7+i*5)+i*.31)%1,v=(a.trait*(13+i*3)+i*.17)%1
      spot.set(SQUARE.x+(u*2-1)*SQUARE.rx,a.p.y,SQUARE.z+(v*2-1)*SQUARE.rz)
      if(!crowd.occupied(spot,.45))return spot.clone()
    }
    return null
  }
}
const away=p=>Math.hypot(p.x-clamp(p.x,SQUARE.x-SQUARE.rx,SQUARE.x+SQUARE.rx),p.z-clamp(p.z,SQUARE.z-SQUARE.rz,SQUARE.z+SQUARE.rz))
