import {vec} from './common.js'
import {interrupt} from './crowd-mood.js'
import {eyeLevel} from './soldier-pose.js'
import {clearView} from './soldier-boxes.js'
import {Post} from './soldier-cover.js'
import {newWay} from './soldier-way.js'
import {burnCanvas,standUp} from './army-truck.js'
import {blame} from './score.js'
import {DUTY} from './soldier-duty.js'
import {sightRange} from './visibility.js'

// The army of five stars. Every truck brings one squad: two teams of four, and
// each team two pairs. One team fires while the other one moves. This module
// keeps the lists, the sight of everybody and the losses. What a single soldier
// does is in soldier-duty.js, where he hides in soldier-cover.js.
export const SQUAD=8,MOST=24
// Sight lines per step, for all soldiers together: how many may just look
// round, and how many there are with those for posts and first shots.
const LOOKS=3,RAYS=8
const GLANCE=.2,SIGHT=140,REVIEW=.25
const THROWN=3,NEAR=95,PATIENCE=3
// What lands this close to them keeps their heads down for a while.
const CLOSE_BY={blast:16,impact:6,pierce:6,bladeHit:5},DOWN=2.3

export class Soldier{
  constructor(squad,index){
    this.squad=squad
    this.index=index
    this.team=index%4>>1
    this.pair=index>>1
    this.duty=DUTY.JUMP
    this.post=new Post()
    this.shunned=null
    // Where he walks now: the next point of a planned way, or a street corner.
    this.goal=vec()
    this.way=newWay()
    this.steps=this.step=0
    this.node=this.last=null
    // How fast he may still be when he gets to the goal.
    this.onward=0
    // Metres to the enemy that he wants next.
    this.range=45
    this.thinkAt=this.since=this.until=this.restUntil=0
    this.gap=1e9
    this.stall=this.blind=0
    this.sees=false
    this.seenAt=-1e9
    this.lookAt=index*.027
    this.pressedUntil=0
    this.magazine=30
    this.burst=this.rounds=this.bursts=0
    this.pressed=this.seenHere=this.behind=false
    this.nextRound=this.burstAt=this.reloadUntil=0
    // The time of this step, and when he took aim last.
    this.now=this.raisedAt=0
    this.recoil=0
    this.friend=null
    // The building that he is in, and the last door that he went through.
    this.inside=this.door=null
  }
}

class Squad{
  constructor(unit,time){
    this.unit=unit
    // Since when, and from where on, the truck hardly gets any further.
    this.rolling=time
    this.fromX=Infinity
    this.fromZ=0
    this.men=[]
    this.aboard=SQUAD
    // The team that moves now, and since when.
    this.turn=0
    this.turnAt=0
    this.lost=this.spent=false
    // When one of them last saw the enemy.
    this.seenAt=-Infinity
    this.idle=0
    this.sweep=[0,1,2,3].map(()=>({node:null,last:null,until:0}))
    // The street door that they cover while the enemy is in this building.
    this.tower=this.door=null
  }
}

export class Army{
  constructor(crowd){
    this.crowd=crowd
    this.squads=[]
    this.men=[]
    this.burning=[]
    // Where they believe the enemy is.
    this.threat=vec()
    this.hunting=false
    this.next=this.turn=this.sought=0
    this.rays=RAYS
    this.firing=0
  }
  // Squads that hold out without a truck count as one that is still here.
  get orphans(){
    let n=0
    for(const {men,unit} of this.squads)if(men.length>2&&(unit.hp<=0||unit.offDuty))n++
    return n
  }
  // Soldiers on their feet and on the way.
  get strength(){
    let n=0
    for(const squad of this.squads)n+=squad.men.length+squad.aboard
    return n
  }
  muster(unit){
    const squad=unit.squad=new Squad(unit,this.crowd.time)
    this.squads.push(squad)
    return squad
  }
  enlist(a,squad){
    a.soldier=new Soldier(squad,SQUAD-squad.aboard--)
    squad.men.push(a)
    this.men.push(a)
    return a.soldier
  }
  step(){
    const {crowd}=this,{response}=crowd.arena,{time}=crowd
    this.rays=RAYS
    this.firing=0
    for(let i=0;i<this.men.length;i++){
      const {soldier}=this.men[i]
      if(soldier&&(soldier.duty===DUTY.PEEK||soldier.burst>0))this.firing++
    }
    this.threat.copy(response.lastKnown)
    const hunting=!!(response.hidden||response.searching)
    // Every search starts at the last place where he was seen.
    if(hunting&&!this.hunting)for(const {sweep} of this.squads)for(const o of sweep)o.node=o.last=null
    this.hunting=hunting
    if(time>=this.next){
      this.next=time+REVIEW
      this.review(response,time)
    }
    if(this.men.length)this.look(response)
    for(let i=this.burning.length-1;i>=0;i--){
      const {unit,since}=this.burning[i]
      if(!unit.body||!burnCanvas(unit,time-since))this.burning.splice(i,1)
    }
  }
  hear(kind,p){
    const reach=CLOSE_BY[kind]
    if(reach)for(const a of this.men)
      if(a.soldier&&a.p.distanceToSquared(p)<reach*reach)a.soldier.pressedUntil=this.crowd.time+DOWN
  }
  // Everyone has his eyes open, a few per step in turn.
  look(response){
    const {men,crowd}=this,{time}=crowd,{eye}=response.player,blind=!!response.hidden,reach=sightRange(crowd.arena,eye,SIGHT)
    let left=LOOKS
    for(let k=men.length;k>0&&left>0;k--){
      const a=men[this.turn=(this.turn+1)%men.length],s=a.soldier
      if(!s||a.dead||time<s.lookAt)continue
      s.lookAt=time+GLANCE
      s.sees=false
      if(blind||a.airborne||a.p.distanceToSquared(eye)>reach*reach)continue
      left--
      this.rays--
      s.sees=clearView(crowd,a.p.x,a.p.y+eyeLevel(a),a.p.z,eye)
      if(s.sees)s.seenAt=s.squad.seenAt=time
    }
  }
  review(response,time){
    const {crowd}=this
    let fallen=false
    for(let i=this.squads.length-1;i>=0;i--){
      const squad=this.squads[i],{unit,men}=squad
      if(unit.hp<=0&&!squad.lost){
        squad.lost=true
        this.burning.push({unit,since:time})
        if(squad.aboard)this.abandon(squad)
      }
      for(let k=men.length-1;k>=0;k--)if(men[k].dead||men[k].soldier?.squad!==squad){
        this.shock(men[k])
        men.splice(k,1)
        fallen=true
      }
      // The driver takes an empty truck home, and the next one can come.
      squad.spent=!squad.aboard&&men.length<=2
      const gone=unit.hp>0&&!response.units.includes(unit)
      if(gone)squad.aboard=0
      this.alternate(squad,time)
      squad.idle=this.wanted(squad,response,gone)?0:squad.idle+REVIEW
      if(squad.idle>PATIENCE)while(men.length)this.dismiss(men.pop()),fallen=true
      if(!men.length&&!squad.aboard)this.squads.splice(i,1)
    }
    if(fallen)this.men=this.men.filter(a=>!a.dead&&a.soldier)
  }
  wanted(squad,response,gone){
    if(response.level<5)return false
    if(!gone&&squad.unit.hp>0||!squad.men.length)return true
    const {p}=squad.men[0]
    return Math.hypot(p.x-this.threat.x,p.z-this.threat.z)<NEAR
  }
  // The teams change over once the runners are behind cover, or after a while.
  alternate(squad,time){
    const age=time-squad.turnAt
    if(age<2.6)return
    if(age<7)for(const a of squad.men)
      if(a.soldier.team===squad.turn&&a.soldier.duty===DUTY.RUN)return
    squad.turn^=1
    squad.turnAt=time
  }
  // Whoever sees a comrade fall keeps his head down for a moment.
  shock(a){
    const until=this.crowd.time+2.2
    for(const b of this.men)if(b!==a&&b.soldier&&b.p.distanceToSquared(a.p)<64)b.soldier.pressedUntil=until
    if(a.soldier){
      a.soldier=null
      a.crouch=a.prone=a.lean=0
    }
  }
  // Orders to withdraw. They walk off and are gone once nobody looks.
  dismiss(a){
    const {crowd}=this
    if(a.act||a.partner)interrupt(a)
    a.partner=null
    a.soldier=null
    a.crouch=a.prone=a.lean=0
    if(a.dead)return
    // Whoever is still in a building goes on like the people who live there.
    if(a.indoor)a.cover=vec(a.indoor.x,a.indoor.top,a.indoor.z)
    crowd.retreat(a,this.threat)
    a.panic=0
  }
  // The truck is gone with people in it. Some are thrown clear, and the others
  // are counted where they sat. The bill goes to whoever hit the truck.
  abandon(squad){
    const {crowd}=this,{arena}=crowd,{unit}=squad,wreck=arena.response.wrecks?.find(w=>w.u===unit)
    const count=squad.aboard,away=vec()
    squad.aboard=0
    standUp(unit,true)
    blame(arena,wreck?.unpaid,()=>{
      for(let i=0;i<count;i++){
        if(i>=THROWN){
          arena.score?.casualty?.({role:'truck',occupation:'truck'})
          continue
        }
        const side=i-1
        away.set(side*1.5,.7,1.4).applyQuaternion(unit.q)
        const a=crowd.add(vec(side*1.5,.5,2.4+i*.5).applyQuaternion(unit.q).add(unit.p),'truck',unit)
        a.face.copy(away).setY(0).normalize()
        crowd.kill(a,away,5+3*crowd.rng())
      }
    })
  }
}
