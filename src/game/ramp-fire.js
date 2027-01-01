import {MAT as M,UP,clamp,quat,vec} from './common.js'
import {gravity} from './gravity.js'
import {layWay} from './ramp-path.js'
import {FLOOR} from './ramp-plan.js'

// The fire brigade of the airport. Three six-wheeled tenders stand in front of their
// station; the cannon on the roof throws foam from seventy metres. They race to every
// aeroplane that has come down and to every fire inside the fence, wait for nobody, and
// drive home when it is out. The same cannon works for the player at the wheel.
//   sites   {p,size,until}: where something has happened
//   calls   whose siren is heard, see audio-scape.js
//   jets    [{nozzle,jet}] as drawJet of effects-water.js wants them
const HOME=[[-103.2,611],[-96.8,611],[-89.6,611]]
const FIELD={x0:-960,x1:960,z0:606,z1:1400}
const SEEN=420,CALLED=1500          // metres to the station or to a site at which they exist
const FAST=23,REACH=68              // m/s, metres of the cannon
const BEAT=.09                      // seconds between two doses of foam
const DOSE=.45                      // strength that each takes from a fire
export const FOAM=36                // m/s at the muzzle
const SPENT=5                       // seconds without a flame until they believe it is out
const MUZZLE=vec(0,.14,-2.9),HINGE=vec(0,3.62,-1.7)
const PATCHES=96,LASTS=95           // foam on the ground: how many heaps, seconds
const wanted=vec(),nozzle=vec(),end=vec(),drift=vec(),turned=quat(),size=vec(),p=vec()
const inside=({x,z})=>x>FIELD.x0&&x<FIELD.x1&&z>FIELD.z0&&z<FIELD.z1

// The roads behind the tails at the piers, from x to x. Nobody drives between two parked
// aeroplanes: from these roads the cannon reaches all of them.
const ROADS=[[334,480,384],[480,610,586],[610,740,634],[740,890,845],[890,1000,957]]
const NOSES=705.5                   // the road in front of the noses of the freighters
const FRONT=925                     // and the one between the piers and the taxiway
const LIGHT=.3                      // tonnes that a tender pushes aside
// The way from the station to a place `near` metres short of `to`, seen from where one
// comes. `slot` -1, 0 or 1: they stand around it. South of the piers everything is open.
export function routeTo(from,to,near=26,slot=0){
  const list=[[from.x,from.z]],aside=near?slot*15:0
  if(from.z<640)list.push([from.x,625])
  if(to.x<-300&&to.z>NOSES+REACH-10&&to.z<FRONT-5){
    // Out of reach from the road in front of the noses: along the lane of the freighters,
    // or by the road south of the fuel farm.
    if(to.z<858)list.push([-100,700],[-290,826],[to.x+30+slot*12,826])
    else list.push([-100,700],[-320,FRONT],[to.x+aside,FRONT])
    return list
  }
  if(to.z<900&&to.x<350){
    list.push([clamp(to.x,from.x-60,from.x+60),692])
    // Further west the road ends at a hangar.
    if(to.x<-300&&to.z>NOSES+4){list.push([Math.max(to.x+aside,-742),NOSES]);return list}
    // Along behind the tails at the old terminal, not across its stands.
    if(to.x>0&&to.z<690)list.push([to.x,692])
  }else{
    list.push([-100,700],[clamp(to.x,-320,120),FRONT])
    // What is parked in front of the piers is fought from that road, side by side.
    if(to.z>=880&&to.z<918&&to.x>334&&to.x<970){list.push([to.x+aside,FRONT]);return list}
    const road=to.z<900?ROADS.find(([a,b])=>to.x>=a&&to.x<b)?.[2]:null
    if(road){
      // The first one drives on as far as he has to, the next ones stop behind him.
      list.push([road,FRONT],[road,clamp(to.z+(near?[15,-15,0][slot+1]:0),704,898)])
      return list
    }
  }
  const [ax,az]=list.at(-1),angle=Math.atan2(ax-to.x,az-to.z)+slot*.62
  list.push([to.x+Math.sin(angle)*near,to.z+Math.cos(angle)*near])
  return list
}
// Nobody turns on the spot: from where he looks, a bend leads over to the first leg.
// `side` 1 turns to the right, -1 to the left, 0 to whichever is shorter.
export function bendInto(points,yaw,side=0){
  const [[x,z],[tx,tz]]=points,fx=-Math.sin(yaw),fz=-Math.cos(yaw),dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz)||1,ahead=(dx*fx+dz*fz)/d
  if(ahead>.5)return points
  const s=side||(dz*fx-dx*fz>=0?1:-1),a=[x+fx*8,z+fz*8,7]
  return ahead>-.4?[points[0],a,...points.slice(1)]:[points[0],a,[a[0]-fz*s*15,a[1]+fx*s*15,7],...points.slice(1)]
}

export class Brigade{
  constructor(ramp){
    Object.assign(this,{ramp,arena:ramp.arena,trucks:[],sites:[],jets:[],patches:[],calls:[],heap:0})
  }
  get fires(){return this.arena.fx?.fires??[]}
  // ---- who is there ----
  // They exist while the player can see the station, or as long as there is work.
  ready(wanted){
    if(wanted===this.trucks.length>0)return
    if(wanted)for(const [x,z] of HOME)this.trucks.push({unit:this.ramp.fleet.add('crashtender',{x,z},Math.PI,{top:9,urgent:true,loose:true,aim:{yaw:0,pitch:.06}}),home:{x,z},state:'home',calm:0,dose:0,jet:null,nozzle:vec()})
    else{
      for(const t of this.trucks)this.ramp.fleet.drop(t.unit)
      this.trucks.length=this.jets.length=this.calls.length=0
    }
  }
  call(at,size=8){
    if(!at||!inside(at))return
    const known=this.sites.find(s=>Math.hypot(s.p.x-at.x,s.p.z-at.z)<46)
    if(known){known.until=this.arena.time+60;known.size=Math.max(known.size,size);return}
    this.sites.push({p:vec(at.x,at.y,at.z),size,until:this.arena.time+60})
  }
  // The nearest flame around a place, or null.
  flame(at,reach){
    let best=null,least=reach*reach
    for(const f of this.fires){
      if(f.life<=0||!inside(f.p)||f.p.y>FLOOR+16)continue
      const d=(f.p.x-at.x)**2+(f.p.z-at.z)**2
      if(d<least){least=d;best=f}
    }
    return best
  }

  // ---- once in a while ----
  watch(eye){
    const {arena,sites}=this,{time}=arena
    // Whatever burns on the field is a call, whoever has lit it.
    for(const f of this.fires)if(f.life>3&&f.r>1&&inside(f.p)&&f.p.y<FLOOR+12)this.call(f.p,f.r*3)
    for(let i=sites.length-1;i>=0;i--)if(time>sites[i].until&&!this.flame(sites[i].p,60))sites.splice(i,1)
    const near=Math.hypot(eye.x+100,eye.z-608)<SEEN,work=sites.length>0&&!this.ramp.grounded
    this.ready(near||work&&sites.some(s=>Math.hypot(eye.x-s.p.x,eye.z-s.p.z)<CALLED)||this.trucks.some(t=>t.state!=='home'&&!t.unit.gone))
    for(const [i,t] of this.trucks.entries())if(!t.unit.gone)this.order(t,i)
  }
  order(t,i){
    const {unit}=t,{fleet}=this.ramp,{sites}=this
    if(t.state==='home'||t.state==='back'){
      if(t.state==='back'&&fleet.idle(unit))t.state='home'
      if(!sites.length)return
      // The worst first, and never all three to the smallest.
      const site=sites.reduce((a,b)=>b.size>a.size?b:a)
      if(i>0&&site.size<5&&this.trucks.some(o=>o!==t&&o.site===site))return
      t.site=site
      this.drive(t,routeTo(unit.car.p,site.p,clamp(15+site.size*.9,18,38),[0,1,-1][i]),'out')
    }else if(t.state==='out'&&fleet.idle(unit))t.state='fight'
    else if(t.state==='fight'){
      const quiet=this.calls.indexOf(t.voice)
      if(quiet>=0)this.calls.splice(quiet,1)
      const f=this.flame(unit.car.p,REACH)
      if(f){t.calm=0;return}
      const far=this.flame(t.site.p,90)
      t.calm+=.5
      if(far&&t.calm>1&&this.free(unit.car,wanted.set(...this.closer(unit.car.p,far.p))))this.drive(t,[[unit.car.p.x,unit.car.p.z],[wanted.x,wanted.z]],'out')
      else if(t.calm>SPENT){
        // It is out, for the others as well.
        if(sites.includes(t.site))sites.splice(sites.indexOf(t.site),1)
        t.site=null
        // Once around in front of the station, and in backwards.
        const {home}=t,{x,z}=unit.car.p,way=routeTo(home,{x,z},0).reverse()
        this.drive(t,[...way.slice(0,-2),[home.x+14,650],[home.x+14,621,7],[home.x,621,7],[home.x,home.z+27]],'back')
        const box=layWay([[home.x,home.z],[home.x,home.z+27]])
        fleet.send(unit,{way:box,from:box.long,to:0,top:2.4})
      }
    }
  }
  closer(a,b){
    const d=Math.hypot(a.x-b.x,a.z-b.z),k=30/d
    return [b.x+(a.x-b.x)*k,a.y,b.z+(a.z-b.z)*k]
  }
  // Nobody drives straight on through aeroplanes and containers.
  free(car,to){
    drift.subVectors(to,car.p).setY(0)
    const d=drift.length()
    drift.normalize()
    for(const side of [-1.7,0,1.7]){
      const hit=this.arena.physics.ray(nozzle.set(car.p.x+drift.z*side,FLOOR+1.3,car.p.z-drift.x*side),drift,d+5,car)
      if(hit&&!(hit.obj?.mass<LIGHT))return false
    }
    return true
  }
  drive(t,points,state){
    const {unit}=t,{fleet}=this.ramp,{x,z}=unit.car.p,yaw=unit.yaw??Math.PI,road=z<900&&ROADS.find(([,,at])=>Math.abs(at-x)<3)
    // Between the piers away from the aircraft, in front of them towards the taxiway.
    const side=road?(road[2]<(road[0]+road[1])/2?-1:1)*(Math.cos(yaw)>0?1:-1):x>300&&Math.abs(z-FRONT)<8?(Math.sin(yaw)<0?1:-1):0
    const way=layWay(bendInto(points,yaw,side),state==='back'?10:17)
    unit.moves.length=0
    unit.way=null
    t.state=state
    t.calm=0
    unit.siren=state==='out'
    const voice=t.voice??={kind:'engine',hp:1,p:unit.car.p,v:vec()}
    if(unit.siren!==this.calls.includes(voice))unit.siren?this.calls.push(voice):this.calls.splice(this.calls.indexOf(voice),1)
    unit.hold=this.trucks.indexOf(t)*1.5
    fleet.send(unit,{way,from:0,to:way.long,top:state==='back'?12:FAST})
  }

  // ---- every step ----
  step(dt){
    const {jets}=this
    jets.length=0
    for(const t of this.trucks){
      if(t.unit.gone)continue
      t.unit.flash=this.arena.time*9|0
      const {unit}=t,f=t.state==='fight'||t.state==='out'&&unit.v<6?this.flame(unit.car.p,REACH):null
      if(!f){unit.aim.yaw*=Math.exp(-dt*1.4);unit.aim.pitch+=(.06-unit.aim.pitch)*dt*1.4;t.jet=null;continue}
      const on=this.aim(unit.car,unit.aim,f.p,f.r,dt)
      if(!on){t.jet=null;continue}
      if((t.dose-=dt)<=0){
        t.dose=BEAT
        this.spray(t,unit.car,unit.aim,wanted.copy(f.p).addScaledVector(UP,f.r*.5),f.r)
      }
      if(t.jet)jets.push(t)
    }
    if(this.player)jets.push(this.player)
  }
  // Turns the cannon to a place. True as soon as it points there.
  aim(car,aim,at,r,dt){
    nozzle.copy(HINGE).setY(HINGE.y-car.s.y*.5).applyQuaternion(car.q).add(car.p)
    const dx=at.x-nozzle.x,dz=at.z-nozzle.z,d=Math.hypot(dx,dz),flight=clamp(d/FOAM,.15,2)
    const heading=2*Math.atan2(car.q.y,car.q.w),yaw=Math.atan2(-dx,-dz)-heading,pitch=Math.atan2(at.y-nozzle.y+.5*gravity*flight*flight,d)
    const left=Math.atan2(Math.sin(yaw-aim.yaw),Math.cos(yaw-aim.yaw))
    aim.yaw+=clamp(left,-1.5*dt,1.5*dt)
    aim.pitch+=clamp(clamp(pitch,-.2,.75)-aim.pitch,-.9*dt,.9*dt)
    return Math.abs(left)<.06+r/Math.max(8,d)*.5
  }
  // One dose: the jet up to `at`, or to whatever is in its way.
  spray(t,car,aim,at,r){
    const {arena}=this,{fx}=arena,rng=Math.random
    turned.setFromAxisAngle(UP,aim.yaw).premultiply(car.q)
    drift.copy(MUZZLE)
    const c=Math.cos(aim.pitch),s=Math.sin(aim.pitch)
    t.nozzle.set(0,drift.y*c-drift.z*s,drift.z*c+drift.y*s).applyQuaternion(turned).add(nozzle.copy(HINGE).setY(HINGE.y-car.s.y*.5).applyQuaternion(car.q).add(car.p))
    end.copy(at)
    end.x+=(rng()-.5)*r*.9
    end.z+=(rng()-.5)*r*.9
    const d=Math.hypot(end.x-t.nozzle.x,end.z-t.nozzle.z),flight=clamp(d/FOAM,.1,2)
    t.jet??={end:vec(),rise:0,foam:true}
    t.jet.end.copy(end)
    t.jet.rise=.5*gravity*flight*flight
    this.douse(end,Math.max(3.2,r*.8))
    if(t.nozzle.distanceToSquared(arena.viewer??t.nozzle)<380*380)fx?.mist?.(t.nozzle,end,t.jet.rise)
    if((t.heap=(t.heap??0)+1)%3===0)this.lay(end,1.3+rng()*1.5)
  }
  douse(at,r){
    for(const f of this.fires)if(f.p.distanceToSquared(at)<(r+f.r*.7)**2){
      f.life-=DOSE
      if(f.obj?.flames>0)f.obj.flames=Math.max(0,f.obj.flames-DOSE*.2)
    }
    this.arena.wildfire?.douse?.(at,r)
    this.arena.fuelfarm?.douse(at,r)
  }
  // Foam stays on the ground for a while.
  lay(at,r){
    const {patches,arena}=this,y=arena.streetHeight(at),a=patches[this.heap]??={p:vec(),r:0,born:0,turn:0}
    a.p.set(at.x,Math.min(at.y,y+2.4),at.z)
    if(at.y-y<2.6)a.p.y=y
    a.r=r
    a.turn=r*9
    a.born=arena.time
    this.heap=(this.heap+1)%PATCHES
  }
  // The player holds the fire button in a tender.
  cannon(car,at,fire,dt){
    const unit=car.unit??(car.unit={car,kind:car.kind,aim:{yaw:0,pitch:.06}}),aim=unit.aim??={yaw:0,pitch:.06}
    const t=this.hand??={nozzle:vec(),jet:null,dose:0}
    wanted.subVectors(at,car.p)
    const far=wanted.length()
    if(far>REACH+6)wanted.multiplyScalar((REACH+6)/far)
    wanted.add(car.p)
    const on=this.aim(car,aim,wanted,3,dt)
    this.player=null
    if(!fire||!on){t.jet=null;return}
    if((t.dose-=dt)<=0){t.dose=BEAT;this.spray(t,car,aim,wanted,2.4)}
    if(t.jet)this.player=t
  }
  letGo(){this.player=null;if(this.hand)this.hand.jet=null}

  draw(scene){
    const {eye,moving}=scene,{time}=this.arena
    for(const a of this.patches){
      const age=time-a.born
      if(age>LASTS||!a.r)continue
      const dx=a.p.x-eye.x,dy=a.p.y-eye.y,dz=a.p.z-eye.z
      if(dx*dx+dz*dz>260*260||!scene.visible(dx,dy,dz,a.r))continue
      const grow=Math.min(1,.35+age*1.1),left=Math.min(1,(LASTS-age)/22),w=a.r*2*grow*(.5+.5*left)
      turned.setFromAxisAngle(UP,a.turn)
      moving.add('ball',p.set(a.p.x,a.p.y+.02,a.p.z),size.set(w,(.24+a.r*.16)*left,w*.86),turned,0xf4f7f5,M.PLAIN)
    }
  }
}
