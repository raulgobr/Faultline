import {vec,rot,clamp,seeded} from './common.js'
import {blame} from './score.js'
import {memory} from './crowd-bones.js'
import {localStyles} from './crowd-folk.js'
import {CABIN,HALF,STATIONS} from './cableway-line.js'
import {inView} from './spawn-sight.js'
import {summitAt,SUMMIT,TERRACE,WALK} from './cableway-summit.js'

// The people of the cable cars, drawn by the crowd like everybody else: those who stand
// in the cabins, and the guests on the terrace of the summit. They are not a part of the
// simulation of the streets. In a cabin they look out of the windows, make room for the
// player and duck when something happens. On the summit they run for the door of the inn.
const SEEN=52,CLOSE=16,MIDDLE=100       // metres, and squares of metres
const FLOOR=-CABIN.high/2+.13
const ROOM=.62                          // metres that they keep from the player
const DUCKS=3.2                         // seconds
const FLEE=4.1,STROLL=1.2,HEARS=70,KILLS=.62       // m/s, metres, share of the radius of a blast
const WALL_X=CABIN.wide/2-.36,WALL_Z=CABIN.long/2-.36
const spot=vec(),off=vec(),seen=[]

// Where they stand in a cabin: at its windows, or leaning on the bar in front of those
// without doors, with their backs to the view.
const PLACES=[[.55,1.93],[.93,-.55,1],[-.5,-1.93],[.93,1.2,1],[-.5,1.9],[.45,-1.93],[.93,.3,1],[-.02,-1.9],[-.9,1.35],[.03,1.95],[.93,-1.35,1],[-.9,-1.35],[.1,1],[.05,-.9]]
const LEANS=.52                         // of the way down to a seat
// Skis and cases stand in the rack or beside the door.
const standing=(style,seed)=>({p:vec(),face:vec(0,0,1),role:'civilian',airborne:false,recover:0,speed:0,panic:0,phase:seed,seated:0,tow:0,
  style,lap:0,phone:false,coverage:1,figure:memory()})
// Skiers and guests. Who works in the wood stays down there.
const TRAVELS={skier:true,guest:true}
function wardrobe(line){
  const {occupants}=line.arena.crowd??{}
  if(!occupants?.wardrobe)return null
  const all=localStyles(occupants.wardrobe,'highmoor')??occupants.styles,some=all.filter(a=>TRAVELS[a.trade])
  return some.length>9?some:all
}
function moveIn(line,cabin){
  const styles=wardrobe(line)
  if(!styles?.length)return null
  return PLACES.map(([x,z,leans],i)=>{
    const n=i+(cabin.side>0?0:14),style=styles[(n*13+5)%styles.length],out=Math.atan2(x*.6,z)+Math.sin(n*5.1)*.45,yaw=(leans?-Math.PI/2+Math.sin(n*3.3)*.3:out)+(cabin.side>0?0:Math.PI)
    return {x:x*cabin.side,z:z*cabin.side,yaw,seed:n,lod:0,leans:!!leans,
      pose:Object.assign(standing(leans&&style.bag?{...style,bag:0,outfit:undefined}:style,n),{phone:n%5===2,seated:leans?LEANS:0})}
  })
}
const shown=(list,o,eye,forward)=>{
  const {p}=o.pose,x=p.x-eye.x,y=p.y-eye.y,z=p.z-eye.z,d=x*x+y*y+z*z
  if(d>SEEN*SEEN||x*forward.x+y*forward.y+z*forward.z<-1.6)return
  o.lod=d<CLOSE?0:d<MIDDLE?1:2
  list.push(o)
}
function inCabin(line,cabin,view,forward,time,dt){
  const people=cabin.people??=moveIn(line,cabin)
  if(!people)return false
  const late=view.alpha==null||view.resetMotion?0:(1-view.alpha)/60,mine=line.ride.cabin===cabin?line.ride.at:null
  const sin=Math.sin(cabin.yaw),cos=Math.cos(cabin.yaw),ducks=cabin.scared>time?1:0,soon=Math.min(1,dt*7)
  for(let i=0;i<Math.min(cabin.aboard,people.length);i++){
    const o=people[i],{pose}=o
    let {x,z}=o
    if(mine&&!o.leans){
      // A step aside for whoever stands too near.
      const dx=x-mine.x,dz=z-mine.z,d=Math.hypot(dx,dz)
      if(d<ROOM){const k=(ROOM-d)/Math.max(.05,d);x=clamp(x+dx*k,-WALL_X,WALL_X);z=clamp(z+dz*k+(d<.05?.3:0),-WALL_Z,WALL_Z)}
      o.nowX=(o.nowX??x)+(x-(o.nowX??x))*soon;o.nowZ=(o.nowZ??z)+(z-(o.nowZ??z))*soon
      x=o.nowX;z=o.nowZ
    }
    pose.p.set(x,FLOOR,z).applyQuaternion(cabin.q).add(cabin.p).addScaledVector(cabin.velocity,-late)
    const turn=o.yaw+.25*Math.sin(time*.13+o.seed*2.1),s=Math.sin(turn),c=Math.cos(turn)
    pose.face.set(s*cos+c*sin,0,c*cos-s*sin)
    pose.gaze=.55*Math.sin(time*.31+o.seed)**3
    pose.nod=.06+.1*Math.sin(time*.17+o.seed*1.7)
    pose.figure.brace+=(ducks-pose.figure.brace)*soon
    shown(seen,o,view.eye,forward)
  }
  return true
}

// ---- out of the station in the valley. In service a few of them come down its stairs while
// nobody looks at the foot of them, in an alarm everybody does, and runs.
const STAIRS=8.4,GAP=.7,STAYS=60             // metres beside the middle, seconds between two, seconds
const fleeing=line=>line.halt==='alarm'||line.halt==='fire'
export function arrive(line,cabin){
  const {arena}=line
  cabin.leaving=cabin.at?0:fleeing(line)?cabin.aboard:Math.min(cabin.aboard,1+Math.floor(arena.random()*3))
  cabin.next=arena.time+1.6
  // Others get in for the way back, but not before the eyes of the player.
  if(!line.halt&&line.ride.cabin!==cabin&&!inView(arena,cabin.p,cabin.p.y,cabin))cabin.aboard=4+Math.floor(arena.random()*11)
}
export function alight(line,cabin){
  const {arena}=line,{crowd}=arena,{x,z,yaw}=STATIONS[0]
  if(arena.time<cabin.next||!crowd?.add||arena.score?.ended)return
  const flees=fleeing(line),side=cabin.leaving%2?1:-1
  const foot=vec(side*STAIRS,0,HALF+1.5).applyQuaternion(rot(0,yaw)).add(vec(x,0,z))
  cabin.next=arena.time+GAP
  foot.y=arena.streetHeight(foot)
  if(crowd.people.length>=(crowd.evacuationLimit??200)||!flees&&(!crowd.nearest||inView(arena,foot)))return
  const person=crowd.add(foot,'civilian',null,seeded(9001+Math.round(arena.time*7)),null,'skier')
  cabin.leaving--
  if(flees)cabin.aboard=Math.max(0,cabin.aboard-1)
  if(!person)return
  person.transient=(crowd.time??0)+STAYS
  if(flees)crowd.alarm?.(person,foot.clone().add(vec(0,0,-9)))
  else person.dest=crowd.nearest(foot)
}

// ---- the guests on the summit: x, z, yaw, sits. Those on the terrace run for the door of
// the inn when something strikes, those on the walkway duck where they are.
const TABLES=[[-6.9,-3.25,0,1],[-6.1,-3.25,0,1],[-6.4,-1.95,Math.PI,1],[2,-3.25,0,1],[2.8,-1.95,Math.PI,1],[-.9,.75,0,1],[-.2,2.05,Math.PI,1],[4.1,.85,0,1],
  [-7,4.3,0,0],[1,4.3,0,0],[3.2,4.4,.3,0],[3.9,4.5,-.5,0],[-4.8,4.5,.1,0],[7.6,-2.5,-1.2,0]]
const BALCONY=[[1.42,14.5,.95,0],[-.98,16.15,-.35,0],[-2.8,13.4,-1.6,0],[-1.2,8.2,-1.45,0]]
const PLACES_UP=[{frame:TERRACE,spots:TABLES,name:'Summit Terrace',holder:'foot',door:vec(1.1,0,-5.4)},{frame:WALK,spots:BALCONY,name:'Summit Skywalk',holder:'deck',door:null}]
const LASTS=90                          // seconds that nobody comes out again
export class Guests{
  constructor(line){
    this.line=line
    this.list=null
    this.fright=-1e3
  }
  gather(){
    const styles=wardrobe(this.line),{structures}=this.line.arena
    if(!styles?.length)return
    this.list=PLACES_UP.flatMap(({frame,spots,name,holder,door})=>{
      const floor=structures?.list.find(a=>a.name===name)?.ids.get(holder)??null
      return spots.map(([x,z,yaw,sits],i)=>{
        const n=i+(door?40:70),style=styles[(n*17+3)%styles.length],pose=standing(sits&&style.bag?{...style,bag:0,outfit:undefined}:style,n)
        pose.seated=sits
        pose.lap=sits&&i%3?1:0
        return {x,z,yaw,sits,frame,door,floor,pose,seed:n,lod:0,gone:false,wait:.15+(i*.37)%1.1,away:0,left:door?Math.hypot(door.x-x,door.z-z):0}
      })
    })
  }
  // Those who did not survive it.
  lose(lost,p){
    const {arena}=this.line,{score}=arena
    if(!lost||score?.ended)return
    blame(arena,!!arena.unpaid,()=>{
      arena.emit('casualty',p.clone(),1)
      for(;lost>0;lost--)score?.casualty?.({occupation:'civilian',dead:true,cause:'blast'})
    })
  }
  // Something has struck near them.
  hear(p,size){
    if(p.distanceTo(summitAt(TERRACE.x-9,0,TERRACE.z+9))>HEARS+size*2)return
    this.fright=this.line.arena.time
    if(!this.list)return
    let lost=0
    for(const o of this.list)if(!o.gone&&o.pose.p.distanceTo(p)<size*KILLS){o.gone=true;lost++}
    this.lose(lost,p)
  }
  show(view,forward,time,dt){
    if(!this.list)this.gather()
    if(!this.list)return
    const since=time-this.fright,scared=since<LASTS||this.line.halt==='alarm'
    let lost=0
    for(const o of this.list){
      if(o.gone)continue
      if(o.floor&&!o.floor.standing){o.gone=true;lost++;continue}
      const goes=scared&&since>o.wait
      if(o.door)this.run(o,goes,dt)
      else o.pose.figure.brace+=((goes&&since<12?1:0)-o.pose.figure.brace)*Math.min(1,dt*5)
      if(o.left&&o.away>=o.left)continue
      this.pose(o,scared,time,dt)
      shown(seen,o,view.eye,forward)
    }
    this.lose(lost,spot)
  }
  // Up from the table and off to the door, or back from there.
  run(o,goes,dt){
    const {pose}=o
    pose.panic=goes?4:0
    if(goes){
      pose.seated=Math.max(0,pose.seated-dt*3)
      o.away=Math.min(o.left,o.away+(pose.seated?0:FLEE)*dt)
    }else{
      o.away=Math.max(0,o.away-dt*STROLL)
      if(!o.away&&o.sits)pose.seated=Math.min(1,pose.seated+dt*2)
    }
  }
  pose(o,scared,time,dt){
    const {pose,frame,door}=o,k=o.left?o.away/o.left:0,moving=k>0,x=moving?o.x+(door.x-o.x)*k:o.x,z=moving?o.z+(door.z-o.z)*k:o.z
    const cos=Math.cos(frame.yaw),sin=Math.sin(frame.yaw)
    pose.speed=moving?scared?FLEE:STROLL:0
    if(moving)pose.phase+=(4+pose.speed*1.4)*dt
    pose.p.copy(summitAt(frame.x+x*cos+z*sin,frame.floor,frame.z-x*sin+z*cos))
    spot.copy(pose.p)
    const yaw=moving?Math.atan2(door.x-o.x,door.z-o.z)+(scared?0:Math.PI):o.yaw+.2*Math.sin(time*.11+o.seed),turn=yaw+frame.yaw+SUMMIT.yaw
    pose.face.set(Math.sin(turn),0,Math.cos(turn))
    pose.gaze=moving?0:.5*Math.sin(time*.27+o.seed)**3
    pose.nod=pose.seated?.12:.02
  }
}

// What the crowd draws on top of its own people: [{pose,lod}].
export function ridersInView(line,view,forward,dt){
  seen.length=0
  const {eye}=view,time=line.arena.time
  for(const c of line.cabins){
    c.drawn=false
    if(!c.hanging||!(c.aboard>0)||c.p.distanceToSquared(eye)>(SEEN+4)**2)continue
    c.drawn=inCabin(line,c,view,forward,time,dt)
  }
  if(eye.distanceToSquared(off.set(SUMMIT.x,SUMMIT.y,SUMMIT.z))<110*110)line.guests.show(view,forward,time,dt)
  return seen
}
export {DUCKS}
