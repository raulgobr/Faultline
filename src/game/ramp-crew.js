import {seeded,vec} from './common.js'
import {ATTITUDES as A} from './crowd-attitude.js'
import {HAUL,TOW} from './crowd-haul.js'
import {MOOD,begin,interrupt} from './crowd-mood.js'
import {FLOOR,figures,toWorld,world} from './ramp-plan.js'
import {RAMP} from './ramp-boxes.js'

// The people at one stand: they carry cases from the carts to the belt, couple the hose,
// look after the plane, speak with the cockpit and wave it in and out with lit wands. They
// are people of the crowd in a vest and ear defenders (the trade `apron` of
// crowd-trades.js). A gang says where each of them goes next. Frightened, they become
// people of the city again, and run.
const {WORKING,HELPING,TREATING,TALKING}=MOOD
const PACE=1.45,ARRIVED=.32,FRIGHT=60
const rng=seeded(90210)
// x, z in the frame of the stand, x, z and height of what they look at, what they do,
// what the hands do, for how many seconds, and what they carry on the way there.
const stop=(x,z,look,act,seconds,hands=0,haul=0)=>({x,z,look,act,seconds,hands,haul})

// Everybody's round while the plane stands there. The first place is where they begin.
export function roundsAt(type,jobs){
  const f=figures(type),{r,holds,gear,long,wing}=f,nose=-long*.5,rounds=[]
  if(type==='bizjet')return [[stop(r+2.8,nose+2.6,[0,1.6,nose+4],WORKING,14,A.READ),stop(-r-1.6,2,[-1,1.4,4],WORKING,9,A.CROSSED)]]
  const edge=x=>wing[0]+Math.tan(type==='regional'?.03:.45)*x
  // At every belt one stands at its foot, and one brings the cases from the cart.
  for(const [i,j] of jobs.filter(j=>j.kind==='beltloader').entries()){
    const [x,z]=j.spot,foot=x+RAMP.beltloader.size[2]*.5+.5,load=[x,1.2,z]
    // The cart stands on its own at the front hold, and hangs in the train at the rear one.
    const cart=(i?r+9.8:r+7.3)-1.3,cz=i?z+1.1:z+2.4
    rounds.push([stop(cart,cz,[cart+1.4,1,cz],HELPING,1.7),stop(foot+.1,z+.5,load,WORKING,1.1,A.PUSH,i?HAUL.CASE:HAUL.BRIEF)])
    rounds.push([stop(foot-1.2,z-1.45,[x-2,2.4,z],WORKING,11,A.HIPS),stop(x-1.9,z-1.5,[r,2.8,z],WORKING,7,A.REACH)])
  }
  // The one with the headset beside the nose wheel, then once around the plane.
  rounds.push([stop(-1.5,gear-1.5,[0,f.sill,nose+2],TALKING,16),stop(1.7,gear+.6,[.3,.6,gear],TREATING,5),stop(1.9,gear-2,[0,f.sill+1,nose],WORKING,12,A.CROSSED)])
  const [ex,ez]=f.engine
  rounds.push([stop(-ex,ez-2.6,[-ex,2,ez],WORKING,6,A.HIPS),stop(-f.mains[0]-1.5,f.mains[1]+.3,[-f.mains[0],.7,f.mains[1]],TREATING,5),stop(-r-1.3,long*.3,[0,3,long*.36],WORKING,6,A.READ),stop(-r-3.4,long*.42,[0,6,long*.45],WORKING,5,A.POINT),stop(-ex-3.6,ez+.4,[-ex,2,ez],WORKING,5,A.READ)])
  const fuel=jobs.find(j=>j.hose)
  if(fuel){
    const s=fuel.side,[x,z]=fuel.spot,under=Math.min(ex+3.4,Math.abs(x)-RAMP.fueller.size[2]*.5+1.9),w=edge(under)+1.7
    rounds.push([stop(s*(under+.25),w-.75,[s*under,wing[1]+.6,w],WORKING,9,A.REACH),stop(s*(under+1.9),z+2.2,[s*(under+4),1.4,z],WORKING,14,A.READ)])
  }
  const meals=jobs.find(j=>j.kind==='catering')
  if(meals)rounds.push([stop(meals.spot[0]-2.4,meals.spot[1]-1.9,[r,f.sill+1,meals.spot[1]],WORKING,12,A.CROSSED),stop(meals.spot[0]+3.4,meals.spot[1]-2,[meals.spot[0]+2,1.4,meals.spot[1]],WORKING,8,A.TYPE)])
  return rounds
}
// The one with the wands: in front of the nose, a little to its left.
export const marshalAt=type=>{const f=figures(type);return stop(-3.1,-f.long*.5-3.6,[0,f.sill,-f.long*.5+3],WORKING,1e9,A.MARSHAL)}

export class Gang{
  constructor(ramp,turn){
    Object.assign(this,{ramp,turn,apron:this,hp:1,p:vec(turn.stand.x,FLOOR,turn.stand.z),people:[],jobs:[],marshal:null,busy:false,type:null})
  }
  get crowd(){return this.ramp.arena.crowd}
  // Where one of its places is in the world.
  place(s){
    const {stand}=this.turn,p=toWorld(stand,s.x,s.z),l=toWorld(stand,s.look[0],s.look[2])
    return {...s,p:vec(p.x,FLOOR,p.z),at:vec(l.x,FLOOR+s.look[1],l.z)}
  }
  hire(round,begins=round[0],trade='apron'){
    const {crowd}=this
    if(!crowd||crowd.people.length>=crowd.maxPeople-6)return null
    const list=round.map(s=>this.place(s)),start=this.place(begins),a=crowd.add(start.p.clone(),'civilian',null,rng,null,trade)
    a.role='ramp'
    a.unit=this
    a.task={list,at:0,wait:0}
    a.tow=0
    this.people.push(a)
    return a
  }
  // Whoever is there takes up a round, the others come one after the other, see bear().
  muster(type,jobs){
    const rounds=roundsAt(type,jobs)
    this.type=type
    this.busy=true
    for(const a of this.people)if(a!==this.marshal&&a.unit===this&&rounds.length)this.give(a,rounds.shift())
    this.jobs=rounds
  }
  bear(){
    const round=this.jobs.shift()
    if(round)this.hire(round,round[Math.floor(rng()*round.length)])
  }
  wave(on){
    if(on===!!this.marshal)return
    if(on){
      const place=marshalAt(this.turn.type),free=this.people.find(a=>a.unit===this&&!a.dead&&!(a.panic>0))
      // Somebody who waits at the wall, or a new one.
      if(free)this.give(free,[place])
      this.marshal=free??this.hire([place])
      if(this.marshal)this.marshal.wands=true
    }else{
      this.marshal.wands=false
      this.marshal=null
    }
  }
  // They go back to the wall and wait there.
  rest(){
    this.busy=false
    this.jobs.length=0
    for(const [i,a] of this.people.entries())if(a!==this.marshal&&a.unit===this){
      const f=figures(this.type??'narrow'),z=-f.long*.5-2.6
      this.give(a,[stop(4.4+(i%5)*1.25,z-(i%2)*.9,[0,2,z+9],WORKING,1e9,[A.CROSSED,A.HIPS,A.READ,A.CROSSED,A.TYPE][i%5])])
    }
  }
  give(a,round){
    a.task={list:round.map(s=>this.place(s)),at:0,wait:0}
    a.tow=0
    if(a.act)interrupt(a)
  }
  // From the crowd, every step, for each of them.
  steer(a,dt,wish){
    const {crowd}=this,w=a.task,s=w?.list[w.at]
    wish.set(0,0,0)
    if(!s||a.panic>0&&!this.ramp.grounded){this.scatter(a);return}
    if(w.wait>0){
      w.wait-=dt
      if(w.wait>0)return
      if(a.act)interrupt(a)
      w.at=(w.at+1)%w.list.length
      const next=w.list[w.at]
      a.style.haul=next.haul
      a.style.tint=next.haul?[0x2b3442,0x6a3a3a,0x3d4a40,0x8a6a3a,0x22252a][a.id%5]:0
      a.tow=next.haul===HAUL.CASE?TOW.PULL:next.haul?TOW.CARRY:0
      return
    }
    const x=s.p.x-a.p.x,z=s.p.z-a.p.z,d=Math.hypot(x,z)
    if(d<ARRIVED||w.late>14){
      w.wait=s.seconds*(.8+.4*a.trait)
      w.late=0
      a.hands=s.hands
      a.tow=0
      begin(a,s.act,1,s.at)
      return
    }
    w.late=(w.late??0)+(a.speed<.25?dt:0)
    a.goal=s.p
    wish.set(x,0,z).setLength(Math.min(PACE,.35+1.6*d))
    crowd.avoid(a,wish,false)
    wish.clampLength(0,2.4)
  }
  scatter(a){
    const {crowd}=this
    a.task=null
    a.wands=false
    a.tow=0
    if(this.marshal===a)this.marshal=null
    crowd.retreat(a,a.threat)
  }
  // They have run away. A minute later others take up the work.
  scattered(time){
    if(this.jobs.length||!this.people.length||this.people.some(a=>a.unit===this&&!a.dead&&!(a.panic>0))){this.fled=0;return false}
    return time>(this.fled||=time)+FRIGHT
  }
  // Nobody is left behind when the player has gone.
  dismiss(){
    const {crowd}=this
    this.jobs.length=0
    if(crowd)for(const a of this.people)if(a.unit===this){
      const i=crowd.people.indexOf(a)
      if(i>=0)crowd.remove(i)
    }
    this.people.length=0
    this.marshal=null
  }
}
