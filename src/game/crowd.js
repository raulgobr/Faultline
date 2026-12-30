import {vec,UP,FORWARD,TAU,PITCH,EDGE,H,seeded,seededChoice,clamp} from './common.js'
import {CENTRAL,NORTH,mainGrid,northGrid,limitToLand,onLand,localGrid} from './world.js'
import {CrowdRig,FallPose} from './crowd-model.js'
import {ImpactBody,slideBody} from './crowd-impact.js'
import {personContact} from './person-contact.js'
import {recoverContact} from './outcomes.js'
import {Occupants} from './occupants.js'
import {exposedRooms} from './interior.js'
import {Sightlines} from './occlusion.js'
import {fireReachable} from './fire-access.js'
import {floorPlan,shelterPath,outerSide,planExit,canWaitForDoor} from './evacuation.js'
import {pavement,fillSidewalks,quayLoops,approachCrossing,escapeTurn,insertFallen,avoidFallen,
  blocksWalker,clearFallen,overlaps,playerPath,yieldToPlayer,skirtCrater} from './crowd-routing.js'
import {captureWalk,displayWalk} from './crowd-motion.js'
import {avoidFire} from './fire-avoidance.js'

const SKIN=[0x8c5841,0xc18965,0xe3ab86,0xf1c6a5,0xa66b4d,0x68422f]
const HAIR=[0x302a2b,0x533933,0x211c1a,0x795b43,0xac8c58,0x867c6f]
const COATS=[0x354968,0x273b4b,0xcdcbc4,0x94372c,0x46584b,0x201e24,0x92816d,0xbc843e,0x748e9f,0x57524c]
const PANTS=[0x283143,0x504d49,0x2d2929,0x63554a,0x485a73,0x1f2226]
const UNIFORM={engine:0x493d32,patrol:0x20324c,apc:0x687052}
const danger={blast:55,collapse:71,impact:38,shatter:31,crumple:13,well:44,fire:22,shoot:23,
  auto:24,pierce:24,enemyShot:21,cannon:38,meteor:48,arrival:12,casualty:19,sawStart:14,bladeHit:8}
const walk=PITCH*.5-10.74
const cell=(x,z)=>Math.floor(x/PITCH)*64+Math.floor(z/PITCH)
const sq=(x,z)=>x*x+z*z
const ids=[-1,1]
const desired=vec(), delta=vec(), forward=vec(), right=vec(), up=vec(), shift=vec(), temp=vec()
const above=vec(), down=vec(0,-1,0)
const blastOrigin=vec(), towardBlast=vec(), impulse=vec()
const hitPose=new CrowdRig()
const TILE=12, tile=(x,z)=>Math.floor(x/TILE)*128+Math.floor(z/TILE)
function cutsPath(b,x,z,rx=0,rz=0){
  const dx=Math.abs(x-b.x)-rx,dz=Math.abs(z-b.z)-rz
  if(b.crater)return sq(Math.max(0,dx),Math.max(0,dz))<b.rx*b.rx
  return dx<b.rx&&dz<b.rz
}
const vehicleClearance=2.1
export function hostileCrew(a,response){
  return !a.dead&&(a.role==='patrol'||a.role==='apc')&&response?.level>0&&a.unit?.hp>0&&
    response.units.includes(a.unit)
}
export const crewHeight=a=>(a.style?.size||1)*1.02-Math.min(.28,a.recover||0)

const layers=[
  {full:8,medium:17,far:80,nearTick:30,farTick:67},
  {full:15,medium:31,far:113,nearTick:47,farTick:95},
  {full:24,medium:48,far:158,nearTick:62,farTick:118}
]

function wardrobe(role,rng){
  const pick=list=>seededChoice(rng,list)
  const suit=rng()<.24, uniform=UNIFORM[role], pants=uniform||pick(PANTS)
  return {skin:pick(SKIN),hair:pick(HAIR),pants,coat:uniform||(suit?pants:pick(COATS)),
    shoe:uniform||rng()<.81?0x242326:0xb6b4ae,long:rng()<.3,short:!suit&&rng()<.29,
    guard:rng()<.41,suit,bag:!suit&&rng()<.27?pick(PANTS):0,
    size:.926+rng()*.161,width:uniform?.415:.356+rng()*.081}
}

// Corners on each raised sidewalk form a ring. Short inter-block links are
// crosswalks. A panicked pedestrian can reverse and change routes at corners.
function sidewalks(towers,expanded){
  const blocks=new Map(), nodes=[]
  for(const g of expanded?[mainGrid,northGrid]:[mainGrid])
  for(let i=g.left;i<g.right;i++)for(let j=g.top;j<g.bottom;j++){
    const block={x:(i+.5)*PITCH,z:(j+.5)*PITCH,corners:[],towers:[],north:g===northGrid}
    for(const sx of ids)for(const sz of ids){
      const p=vec(block.x+sx*walk,.22,block.z+sz*walk)
      const n={p,sx,sz,block,links:[]}
      block.corners.push(n)
      nodes.push(n)
    }
    blocks.set(cell(block.x,block.z),block)
  }
  for(const tower of towers){
    const block=blocks.get(cell(tower.x,tower.z))
    if(block)block.towers.push(tower)
  }
  for(const n of nodes){
    const {block,sx,sz}=n
    const peers=block.corners
    n.links.push(peers.find(k=>k.sx===-sx&&k.sz===sz),peers.find(k=>k.sx===sx&&k.sz===-sz))
    const acrossX=blocks.get(cell(block.x+sx*PITCH,block.z))
    const acrossZ=blocks.get(cell(block.x,block.z+sz*PITCH))
    if(acrossX)n.links.push(acrossX.corners.find(k=>k.sx===-sx&&k.sz===sz))
    if(acrossZ)n.links.push(acrossZ.corners.find(k=>k.sx===sx&&k.sz===-sz))
  }
  return {blocks,nodes}
}

function pushOutside(a,x,z,rx,rz){
  const {p,v}=a
  const dx=p.x-x,dz=p.z-z
  const ox=rx-Math.abs(dx),oz=rz-Math.abs(dz)
  if(ox<=0||oz<=0)return
  const along=ox<oz?'x':'z'
  p[along]+=Math.min(ox,oz)*(Math.sign(ox<oz?dx:dz)||1)
  const side=along==='x'?'z':'x'
  if(!a.airborne&&!a.dead&&Math.abs(v[side])<.47){
    const sign=Math.sign(ox<oz?dz:dx)||1
    v[side]=sign*Math.max(Math.abs(v[along])*.74,Math.abs(v[side]))
  }
  v[along]=0
}

export class Crowd{
  constructor(arena){
    this.arena=arena
    this.rng=seeded(572993)
    this.northRoute=seeded(81357)
    this.time=0
    this.dt=1/60
    this.tick=0
    this.id=0
    this.nextMinor=0
    this.eye=vec()
    this.path={}
    this.people=[]
    this.armed=new Set()
    this.strikes=new Set()
    this.hitBins=new Map()
    this.scan=0
    this.queue=[]
    this.rig=new CrowdRig()
    this.parts=this.rig.parts
    this.shown=[]
    this.occupants=new Occupants(arena.city.towers,wardrobe,arena.score)
    this.indoors=0
    this.jets=[]
    this.evacuation=new WeakMap()
    this.windows=new WeakMap()
    this.deployed=new WeakSet()
    this.disembarking=new Map()
    this.witness=new Sightlines()
    this.obstacles=[]
    this.bins=new Map()
    this.piles=new Map()
    this.pileCount=0
    this.pileBounds=[]
    this.refresh=0
    this.nearestPanic=0
    const {blocks,nodes}=sidewalks(arena.city.towers,arena.city.expanded)
    this.blocks=blocks
    this.nodes=nodes
    // Keep old routes reproducible even as new blocks are added.
    for(const north of arena.city.expanded?[false,true]:[false]){
      const rng=north?seeded(7093):this.rng
      const paths=north?quayLoops(nodes):null
      let quay=0
      for(const block of blocks.values()){
        if(block.north!==north)continue
        const n=north?2:2+Math.floor(rng()*2)
        block.walkers=n
        for(let j=0;j<n;j++){
          let from=seededChoice(rng,block.corners)
          let dest=from.links[rng()<.5?0:1]
          if(!j&&paths?.[quay])[from,dest]=paths[quay++]
          const pos=from.p.clone().lerp(dest.p,from.block.quay?.2+rng()*.6:.04+rng()*.92)
          const a=this.add(pos,'civilian',null,rng)
          a.from=from
          a.dest=dest
          a.face.subVectors(dest.p,pos).normalize()
        }
      }
      this.refreshBins()
      fillSidewalks(this,north)
    }
    this.maxPeople=this.people.length+160
    this.evacuationLimit=this.maxPeople-32
  }
  nearest(p){
    const block=this.blocks.get(cell(p.x,p.z))
    const choices=block?.corners||this.nodes
    let best,d=Infinity
    for(const n of choices){
      if(n.open?.length===0)continue
      const dist=sq(n.p.x-p.x,n.p.z-p.z)
      if(dist<d){best=n;d=dist}
    }
    if(!best&&block)for(const n of this.nodes){
      if(n.open?.length===0)continue
      const dist=sq(n.p.x-p.x,n.p.z-p.z)
      if(dist<d){best=n;d=dist}
    }
    return best||choices[0]
  }
  add(p,role='civilian',unit=null,rng=this.rng,person={}){
    Object.assign(person,{p,role,occupation:role,unit,style:wardrobe(role,rng),dest:this.nearest(p),from:null,
      v:vec(),face:vec(0,0,1),threat:vec(),speed:0,phase:TAU*rng(),pace:1.13+.56*rng(),
      lane:(rng()-.5)*1.13,panic:0,recover:0,airborne:false,aiming:false,
      id:this.id++,pending:0,dead:false,cells:[],
      aim:vec(),nozzle:vec(),cooldown:.38+rng(),wait:0,stall:0})
    this.people.push(person)
    if(role==='patrol'||role==='apc')this.armed.add(person)
    this.index(person)
    return person
  }
  occupied(p,r,ignore=null){
    if(this.buried(p)||!onLand(p.x,p.z,1))return true
    const block=this.blocks.get(cell(p.x,p.z))
    for(const tower of block?.towers||[]){
      if(tower===ignore||!tower.rows.length)continue
      if(Math.abs(p.x-tower.x)<tower.w*.5+r&&Math.abs(p.z-tower.z)<tower.d*.5+r)return true
    }
    const items=this.bins.get(tile(p.x,p.z))
    if(items)for(const item of items){
      if(!item.role&&item!==ignore&&overlaps(item,p.x,p.z,r))return true
    }
    let occupied=false
    this.nearby(p,r,a=>{
      if(Math.abs(a.p.y-p.y)<1.9&&sq(a.p.x-p.x,a.p.z-p.z)<(r+.34)**2)occupied=true
    })
    return occupied
  }
  exitBlocked(p,r,ignore){
    if(this.occupied(p,r,ignore))return true
    // The local bins handle ordinary walkers and parked objects. A quick
    // vertical probe also catches fresh debris before the next bin update.
    const hit=this.arena.physics?.ray?.(above.copy(p).addScaledVector(UP,1.74),down,1.68,ignore,true)
    return !!hit&&(hit.obj?.kind!=='ground'||hit.p.y>p.y+.17)
  }
  // The avoidance grid intentionally lags. Weapon queries use a separate
  // live grid padded for outstretched limbs, moving feet and a partial step.
  index(a){
    const {x,z}=a.p
    const x0=Math.floor((x-1.25)/TILE),x1=Math.floor((x+1.25)/TILE)
    const z0=Math.floor((z-1.25)/TILE),z1=Math.floor((z+1.25)/TILE)
    const lo=x0*128+z0, hi=x1*128+z1
    if(a.lo===lo&&a.hi===hi)return
    this.unindex(a)
    a.lo=lo
    a.hi=hi
    for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
      const key=i*128+j
      let bin=this.hitBins.get(key)
      if(!bin)this.hitBins.set(key,bin=new Set())
      bin.add(a)
      a.cells.push(key)
    }
  }
  unindex(a){
    if(!a.cells)return
    for(const key of a.cells){
      const bin=this.hitBins.get(key)
      bin.delete(a)
      if(!bin.size)this.hitBins.delete(key)
    }
    a.cells.length=0
  }
  remove(index){
    const a=this.people[index]
    if(a.injury)this.arena.score?.recovered?.(a)
    if(a.resident?.status==='active')
      this.occupants.status(a.resident,a.resident.detached?'displaced':'sheltered')
    if(a.indoor)this.indoors--
    this.unindex(a)
    this.armed.delete(a)
    this.strikes.delete(a)
    this.people.splice(index,1)
  }
  // Walk only the cells crossed by the projectile, in order. Even a long
  // cutter beam stops at the nearest person or solid world intersection.
  personRay(origin,dir,limit){
    if(!Number.isFinite(limit))limit=EDGE*4
    let x=Math.floor(origin.x/TILE),z=Math.floor(origin.z/TILE)
    const sx=Math.sign(dir.x),sz=Math.sign(dir.z)
    const dx=sx?TILE/Math.abs(dir.x):Infinity,dz=sz?TILE/Math.abs(dir.z):Infinity
    let tx=sx?((x+(sx>0?1:0))*TILE-origin.x)/dir.x:Infinity
    let tz=sz?((z+(sz>0?1:0))*TILE-origin.z)/dir.z:Infinity
    const scan=++this.scan
    let person=null,bodyPart=null,enter=0
    while(enter<limit){
      const bin=this.hitBins.get(x*128+z)
      if(bin)for(const a of bin){
        if(a.scan===scan||a.dead)continue
        a.scan=scan
        const hit=personContact(a,origin,dir,limit,this.dt,this.arena.craters)
        if(hit){person=a;limit=hit.dist;bodyPart=hit.bodyPart}
      }
      if(tx<tz){enter=tx;tx+=dx;x+=sx}
      else{enter=tz;tz+=dz;z+=sz}
    }
    return person?{person,bodyPart,p:origin.clone().addScaledVector(dir,limit),dist:limit}:null
  }
  retreat(a,source){
    this.armed.delete(a)
    a.role='civilian'
    a.aiming=false
    a.jet=null
    a.unit=null
    a.transient=this.time+10
    a.dest=this.nearest(a.p)
    this.alarm(a,source)
  }
  captureReaction(a){
    const sample=new FallPose(a)
    hitPose.begin()
    hitPose.draw(a,0,displayWalk(a,{alpha:1},this.dt,0,this.arena.craters),sample)
    a.reactionPose=sample
  }
  kill(a,direction,power=3,impact=null){
    if(!a||a.dead)return false
    const melee=impact&&(impact.weapon==='katana'||impact.weapon==='axe'||impact.weapon==='chainsaw')
    if(melee&&!a.airborne&&this.strikes.size<8){
      // Copy the current limb positions before removing aim, panic and gait.
      // A separate pool leaves the last displayed frame untouched.
      const body=new ImpactBody(a)
      hitPose.begin()
      hitPose.draw(a,0,displayWalk(a,{alpha:1},this.dt,0,this.arena.craters),body)
      const towers=this.blocks.get(cell(a.p.x,a.p.z))?.towers
      body.launch(a,impulse.copy(direction||a.face).normalize(),power,impact,towers)
      a.impactBody=body
      this.strikes.add(a)
    }else if(impact||a.p.distanceToSquared(this.eye)<48**2){
      // Retain a short-lived starting pose without allocating another
      // articulated physics solver in a dense blast or a full strike pool.
      a.fallPose=new FallPose(a)
      hitPose.begin()
      hitPose.draw(a,0,displayWalk(a,{alpha:1},this.dt,0,this.arena.craters),a.fallPose)
    }
    a.reactionPose=null
    a.dead=true
    if(a.resident)this.occupants.status(a.resident,'dead')
    this.arena.score?.casualty?.(a)
    this.unindex(a)
    this.armed.delete(a)
    a.unit=a.fire=a.jet=null
    a.aiming=false
    a.deathAge=a.deathGroundAge=0
    a.panic=a.wait=a.speed=0
    a.transient=undefined
    impulse.copy(direction||a.face).normalize()
    a.fallDir=impulse.clone().setY(0)
    if(a.fallDir.lengthSq()<.001)a.fallDir.copy(a.face).setY(0)
    if(a.fallDir.lengthSq()<.001)a.fallDir.set(0,0,1)
    a.fallDir.normalize()
    const kick=melee?clamp(power*.47,0,2.4):clamp(power,0,19)
    a.v.x=a.v.x*.67+impulse.x*kick
    a.v.z=a.v.z*.67+impulse.z*kick
    a.v.y+=impulse.y*kick*.69+Math.max(0,kick-3)*.42
    if(melee&&!a.airborne)a.v.y=0
    a.airborne=!a.impactBody&&(a.p.y>pavement(a.p.x,a.p.z,this.arena.craters)+.05||a.v.y>.52)
    if(!a.airborne)a.v.y=0
    this.arena.emit?.('casualty',a.p.clone(),1)
    return true
  }
  nearby(p,radius,visit){
    const x0=Math.floor((p.x-radius)/TILE),x1=Math.floor((p.x+radius)/TILE)
    const z0=Math.floor((p.z-radius)/TILE),z1=Math.floor((p.z+radius)/TILE)
    const scan=++this.scan
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
      const bin=this.hitBins.get(x*128+z)
      if(!bin)continue
      for(const a of bin){
        if(a.scan===scan||a.dead)continue
        a.scan=scan
        visit(a)
      }
    }
  }
  impact(p,radius,strength=8,source=null,firstResidentID=null){
    let count=0
    this.nearby(p,radius,a=>{
      if(firstResidentID!==null&&(a.id<firstResidentID||!a.resident))return
      // A surface impact exposes the near side of a wall. End the probe
      // just before the point of contact to avoid hitting that surface.
      blastOrigin.copy(a.p).addScaledVector(UP,crewHeight(a))
      towardBlast.subVectors(p,blastOrigin)
      const d2=towardBlast.lengthSq()
      if(d2>=radius*radius)return
      const dist=Math.sqrt(d2)
      if(dist>.06&&this.arena.physics?.ray?.(blastOrigin,towardBlast.normalize(),dist-.04,source,true))return
      if(this.kill(a,towardBlast.negate(),strength*(1-.64*dist/radius)))count++
    })
    return count
  }
  alarm(a,source,relay=true){
    if(!a.panic && a.from&&!a.crossing){
      const toward=delta.subVectors(a.dest.p,a.p)
      if(toward.dot(temp.subVectors(source,a.p))>0)[a.dest,a.from]=[a.from,a.dest]
    }
    a.threat.copy(source)
    a.panic=Math.max(a.panic,6+this.rng()*7)
    a.wait=0
    a.heardAt=0
    a.warnUntil=relay?this.time+1.6:0
  }
  warn(a,source,delay,indirect){
    const when=this.time+delay
    if(a.heardAt&&a.heardAt<=when)return
    a.threat.copy(source)
    a.heardAt=when
    a.indirect=indirect
  }
  event(kind,p,size=1){
    const minor=kind==='impact'&&size<5
    const radius=minor?14:danger[kind]
    if(!radius||!p)return
    if(minor){
      if(this.time<this.nextMinor)return
      this.nextMinor=this.time+.12
    }
    let checked=false
    const limit=radius+Math.min(18,size)
    this.nearby(p,limit,a=>{
      if(a.role!=='civilian')return
      const d2=sq(a.p.x-p.x,a.p.z-p.z)+(a.p.y-p.y)**2*.23
      if(d2>=limit*limit)return
      if(a.panic){
        if(d2<a.p.distanceToSquared(a.threat))a.threat.copy(p)
        a.panic=Math.max(a.panic,4)
        return
      }
      if(a.heardAt&&a.heardAt<this.time+.17)return
      // Reuse a single visibility mask for the whole event. The delay
      // behind cover allows both sound and nearby witnesses to reach them.
      if(!checked){
        checked=true
        this.witness.update(this.arena.city.towers,p)
      }
      const hidden=this.witness.hidden(a.p.x-p.x,a.p.y+1.44-p.y,a.p.z-p.z,.18,.26,.18)
      const lag=.067+this.rng()*.135+Math.sqrt(d2)/330+(hidden?.52:0)
      this.warn(a,p,lag,false)
    })
    if(minor||!['blast','collapse','shatter','impact','fire'].includes(kind))return
    const range=kind==='collapse'?35:kind==='shatter'?6:14+size*.72
    for(const tower of this.arena.city.towers){
      if(!tower.rows.length)continue
      const distance=sq(Math.max(0,Math.abs(p.x-tower.x)-tower.w*.5),Math.max(0,Math.abs(p.z-tower.z)-tower.d*.5))
      if(distance>=range*range)continue
      this.occupants.alarm(tower,this.time)
      if(this.time>=(this.evacuation.get(tower)??0)){
        this.evacuation.set(tower,this.time+14)
        const n=Math.floor(3+this.rng()*(distance<100?5:3))
        const block=this.blocks.get(cell(tower.x,tower.z))
        // The narrow addresses along the waterfront share a party wall.
        // Route evacuees to an exterior door on their own side of the block.
        const place=tower.x!==block?.x?'x':tower.z!==block?.z?'z':this.rng()<.5?'x':'z'
        const side=Math.sign(tower[place]-block?.[place])||Math.sign(tower[place]-p[place])||1
        for(let i=0;i<n;i++)this.schedule(tower,p,.28+i*.38+this.rng()*.31,{place,side})
      }
      if(kind==='shatter'&&this.time>=(this.windows.get(tower)??0)){
        const holes=[]
        for(const row of tower.rows){
          if(!row.f||!row.scar)continue
          for(const t of row.tiles){
            if(!t.wall||t.alive||t.p.distanceToSquared(p)>=225)continue
            const block=this.blocks.get(cell(tower.x,tower.z))
            const axis=t.i===0||t.i===tower.nx-1?'x':'z'
            // A party wall is an exit only above the neighboring roof.
            if((t.p[axis]-tower[axis])*(tower[axis]-block?.[axis])<0&&
              !block?.towers.some(b=>b!==tower&&b.rows.length&&b.top<t.p.y-H*.5))continue
            holes.push(t)
          }
        }
        if(!holes.length)continue
        this.windows.set(tower,this.time+7.5)
        holes.sort((a,b)=>a.p.y-b.p.y)
        for(let i=0;i<Math.min(2,holes.length);i++)this.schedule(tower,p,.11+i*.32+this.rng()*.22,{hole:holes[i]})
      }
    }
  }
  schedule(tower,p,delay,entry){
    if(this.queue.length+this.people.length>=this.evacuationLimit){
      // Recycle distant evacuees before a fresh blast fills the same budget.
      // Ordinary walkers and responders keep their routes throughout the run.
      const i=this.people.findIndex(a=>a.transient&&a.transient<this.time+39&&
        this.canRecycle(a)&&a.p.distanceToSquared(this.eye)>123**2&&a.p.distanceToSquared(p)>97**2)
      if(i<0)return
      this.remove(i)
    }
    const job={at:this.time+delay,source:p.clone(),tower,offset:(this.rng()-.5)*1.1,floor:0,...entry}
    if(job.hole){
      const {place,side}=outerSide(tower,job.hole)
      job.place=place
      job.side=side
      job.floor=Math.floor((job.hole.p.y-tower.base)/H)
      job.velocity=vec(0,1.84+this.rng(),0)
      job.velocity[place]=side*(2.05+this.rng()*1.34)
      job.velocity[place==='x'?'z':'x']=this.rng()*2-1
      // An unsafe opening stays available to uncover(), which routes its
      // residents toward cover inside the surviving floor instead.
      if(!planExit(this,job))return
    }
    if(!this.occupants.reserve(job,this.time))return
    this.queue.push(job)
    return job
  }
  escape(job){
    if(job.cancelled)return
    const {hole,source,tower:b}=job
    const exit=planExit(this,job)
    const blocked=!exit||this.people.length>=this.maxPeople
    if(job.resident){
      if(blocked&&(job.retries??0)<8&&canWaitForDoor(job)){
        job.retries=(job.retries??0)+1
        job.retryAt=this.time+.25*job.retries
        this.occupants.status(job.resident,'waiting')
        this.queue.push(job)
        return
      }
      job.resident.trip=null
      if(blocked){
        const missing=job.resident.detached||job.row!==b.rows[job.floor]
        this.occupants.status(job.resident,missing?'displaced':'sheltered')
      }
      // Traffic or falling debris can spoil a viable landing between
      // the initial hit and takeoff. Keep this person inside if possible.
      if(!exit&&hole&&job.row===b.rows[job.floor]&&
        b.rows[job.floor-1]?.tiles[hole.i*b.nz+hole.j]?.alive&&
        this.indoors<16&&this.people.length<this.evacuationLimit){
        this.takeCover(b,job.floor,job.room,job.resident,this.occupants.walls.get(b).alarm)
      }
    }
    if(blocked)return
    const {p,place,side}=exit
    const a=this.add(p)
    a.evacuating=b
    if(job.resident){
      a.resident=job.resident
      this.occupants.status(a.resident,'active')
    }
    if(job.style)a.style=job.style
    this.alarm(a,source)
    a.face.set(0,0,0)
    a.face[place]=side
    a.exit=p.clone()
    a.exitAxis=place
    const block=this.blocks.get(cell(b.x,b.z))
    a.exit[place]=(block?.[place]??b[place])+side*walk
    if(this.buried(a.exit))a.exit=null
    a.transient=this.time+32+this.rng()*20
    if(hole){
      a.airborne=true
      a.landing=exit.land
      a.v.copy(job.velocity)
      a.exit=null
    }
    return a
  }
  takeCover(b,f,bay,resident,alarm){
    const pose=this.occupants.locate(resident,bay,this.time,alarm,f)
    if(pose.visibility<.56)return false
    if(resident.trip)resident.trip.cancelled=true
    resident.trip=null
    this.occupants.status(resident,'active')
    const a=this.add(pose.p.clone())
    a.resident=resident
    a.evacuating=b
    a.style=pose.style
    a.phase=pose.phase
    a.face.copy(pose.face)
    a.indoor=b
    this.indoors++
    this.alarm(a,bay.p)
    a.cover=vec(b.x+Math.sin(resident.seed)*1.6,b.base+H*f,b.z+Math.cos(resident.seed)*1.6)
    a.transient=this.time+10+resident.seed
    return true
  }
  // Transfer people on a newly exposed floor to the existing simulation.
  // They share the street crowd's hit grid, evacuation and physics budgets.
  uncover(b,broken){
    const block=this.occupants.walls.get(b)
    if(!block)return
    this.occupants.alarm(b,this.time)
    const limit=Math.min(5,16-this.indoors,this.evacuationLimit-this.people.length-this.queue.length)
    if(!broken.length)return
    if(limit<=0)return this.occupants.lostSupports(block,broken,this.time)
    const blast=this.arena.openingImpact
    const origin=blast?.p??vec()
    if(!blast){
      for(const tile of broken)origin.add(tile.p)
      origin.multiplyScalar(1/broken.length)
    }
    // Keep only five candidates, independent of the order tiles fractured.
    // Direct exposure comes first, then unsupported bays and nearby rooms.
    const picks=[]
    for(const t of exposedRooms(b,broken)){
      const f=Math.floor((t.p.y-b.base)/H)
      if(!block.levels[f]||this.time-block.alarm>f*.14+5.25)continue
      const unsupported=f>0&&!b.rows[f-1]?.tiles[t.i*b.nz+t.j]?.alive
      for(const bay of block.levels[f]){
        if(bay.tile!==t)continue
        for(const resident of bay.people){
          if(resident.away||resident.trip?.hole)continue
          const pose=this.occupants.locate(resident,bay,this.time,block.alarm,f)
          if(pose.visibility<.56)continue
          const d2=sq(pose.p.x-origin.x,pose.p.z-origin.z)+(pose.p.y+crewHeight(resident)-origin.y)**2
          const priority=blast&&d2<blast.radius**2?0:unsupported?1:2
          let i=0
          while(i<picks.length){
            const other=picks[i]
            if(priority<other.priority||priority===other.priority&&
              (d2<other.d2||d2===other.d2&&resident.seed<other.resident.seed))break
            i++
          }
          if(i>=limit||picks.some(p=>p.resident===resident))continue
          picks.splice(i,0,{f,bay,resident,d2,priority})
          if(picks.length>limit)picks.pop()
        }
      }
    }
    for(const {f,bay,resident} of picks)this.takeCover(b,f,bay,resident,block.alarm)
    this.occupants.lostSupports(block,broken,this.time)
  }
  canRecycle(a){
    if(a.airborne||a.landing||a.injury)return false
    // The supporting slab may have vanished on this very physics step,
    // before shelter() has had a chance to mark the fall as airborne.
    const b=a.indoor
    if(!b)return true
    const f=Math.round((a.p.y-b.base)/H)
    if(f<=0)return true
    const i=Math.floor((a.p.x-b.x+b.w*.5)/b.dx)
    const j=Math.floor((a.p.z-b.z+b.d*.5)/b.dz)
    return !!b.rows[f-1]?.tiles[i*b.nz+j]?.alive
  }
  support(a){
    const {indoor:b,p}=a
    if(!b)return this.streetLevel(a)
    const i=Math.floor((p.x-b.x+b.w*.5)/b.dx)
    const j=Math.floor((p.z-b.z+b.d*.5)/b.dz)
    if(i<0||j<0||i>=b.nx||j>=b.nz||!b.rows.length){
      a.indoor=null
      this.indoors--
      if(!a.dead)a.dest=this.nearest(p)
      return pavement(p.x,p.z,this.arena.craters)
    }
    const start=Math.min(b.rows.length,Math.floor((p.y+.18-b.base)/H))
    for(let k=start;k>0;k--)if(b.rows[k-1].tiles[i*b.nz+j].alive)return b.base+k*H
    return b.base
  }
  shelter(a,dt){
    const y=this.support(a)
    if(!a.indoor){
      // The last storey disappeared or this person cleared the footprint.
      // Hand off to move() before its street branch snaps feet to pavement.
      if(a.p.y>y+.05)a.airborne=true
      return
    }
    if(a.p.y>y+.05||a.airborne&&a.v.y<0){
      a.airborne=true
      a.v.y-=9.81*dt
      a.p.y=Math.max(y,a.p.y+a.v.y*dt)
      if(a.p.y>y)return
      if(a.v.y< -13.5){
        this.kill(a,a.v,0)
        // The slab stopped this fall. Without cancelling the downward
        // momentum, the next body step can tunnel through it.
        a.v.y=0
        a.airborne=false
        return
      }
      a.recover=.69
    }
    a.airborne=false
    a.p.y=y
    a.v.y=0
    const b=a.indoor
    const plan=floorPlan(b,Math.round((y-b.base)/H))
    if(a.plan!==plan){
      a.plan=plan
      a.path=plan?shelterPath(plan,a.p,a.cover):[]
      a.waypoint=0
      a.v.set(0,0,0)
    }
    let node=a.path[a.waypoint]
    while(node&&sq(node.x-a.p.x,node.z-a.p.z)<.105)node=a.path[++a.waypoint]
    if(!node){
      a.recover=.42
      desired.set(0,0,0)
    }else{
      desired.subVectors(node,a.p).setY(0)
      desired.setLength(a.recover>.29?.3:3.37)
      a.face.lerp(temp.copy(desired).normalize(),1-Math.exp(-11*dt)).normalize()
    }
    a.v.lerp(desired,1-Math.exp(-dt*8))
    a.p.addScaledVector(a.v,dt)
    a.speed=a.v.length()
    a.phase+=dt*TAU*a.speed/1.76
  }
  deploy(){
    const units=this.arena.response?.units||[]
    for(const unit of this.disembarking.keys())if(unit.hp<=0||!units.includes(unit))this.disembarking.delete(unit)
    for(const unit of units){
      if(!UNIFORM[unit.kind]||this.deployed.has(unit)||unit.hp<=0||!unit.stopped)continue
      let job=this.disembarking.get(unit)
      if(!job)this.disembarking.set(unit,job={next:0,i:0})
      if(this.time<job.next||this.people.length+this.queue.length>=this.maxPeople)continue
      job.next=this.time+.25
      const count=unit.kind==='apc'?3:2
      // Try the intended door first, then its twin and the other doors
      // on that vehicle. If both sides are blocked, wait for a clear exit.
      for(let attempt=0;attempt<6;attempt++){
        const side=(job.i+attempt)%2?1:-1
        const slot=(job.i+Math.floor(attempt/2))%3
        const local=vec(side*((unit.s?.x??2.3)*.5+.81),0,(slot-1)*1.32)
        if(unit.q)local.applyQuaternion(unit.q)
        const spot=local.add(unit.p)
        spot.y=pavement(spot.x,spot.z,this.arena.craters)
        if(this.exitBlocked(spot,.52,unit))continue
        const a=this.add(spot,unit.kind,unit)
        if(unit.kind==='patrol'||unit.kind==='engine')(unit.crew??=[]).push(a)
        a.offset=side
        a.station=a.dest.p.clone().lerp(spot,.5)
        if(this.buried(a.station))a.station.copy(a.dest.p)
        a.station.y=spot.y
        a.face.subVectors(a.station,spot).setY(0).normalize()
        job.next=this.time+.33+.12*this.rng()
        if(++job.i===count){
          this.deployed.add(unit)
          this.disembarking.delete(unit)
        }
        break
      }
    }
  }
  route(a){
    const previous=a.from
    a.from=a.dest
    a.signalWait=a.crossing=false
    if(a.panic){
      a.dest=escapeTurn(a.from,a.threat,previous)||this.nearest(a.p)
      return
    }
    let best=-Infinity, target
    const rng=a.from.block.north?this.northRoute:this.rng
    for(const next of a.from.open||a.from.links){
      const forward=delta.subVectors(next.p,a.from.p).normalize()
      let score=rng()*.83
      if(next.block!==a.from.block)score-=.23
      if(forward.dot(a.face)<-.87)score-=1.25
      if(score>best){best=score;target=next}
    }
    a.dest=target||this.nearest(a.p)
    if(rng()<.079)a.wait=.65+rng()*2.2
  }
  buried(p){
    if(!this.pileCount)return false
    return this.piles.get(tile(p.x,p.z))?.some(b=>cutsPath(b,p.x,p.z))
  }
  // Only test the local bins along a link. A late-game walk should not
  // depend on the number of streets that were destroyed across town.
  linkClear(a,b){
    const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5
    const rx=Math.abs(a.x-x)+.32,rz=Math.abs(a.z-z)+.32
    const x0=Math.floor((x-rx)/TILE),x1=Math.floor((x+rx)/TILE)
    const z0=Math.floor((z-rz)/TILE),z1=Math.floor((z+rz)/TILE)
    for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
      const bin=this.piles.get(i*128+j)
      if(bin)for(const h of bin)if(cutsPath(h,x,z,rx,rz))return false
    }
    return true
  }
  // Keep the original sidewalk graph. Rebuild the local steering grid
  // only when the footprint of a permanent pile or excavation changes.
  updatePiles(){
    const {ruins,ruinRevision,craters}=this.arena
    const cuts=craters?.list?.length||0
    const changed=this.craterRevision!==craters?.revision||this.cutCount!==cuts
    const total=ruins?.length||0
    if(!changed&&this.pileTotal===total&&this.pileRevision===ruinRevision)return
    this.craterRevision=craters?.revision
    this.cutCount=cuts
    this.pileTotal=total
    this.pileRevision=ruinRevision
    const ground=ruins?.filter(r=>!r.elevated)||[]
    const count=ground.length
    // Settling adds vertical steps without changing the walking routes.
    if(!changed&&count===this.pileBounds.length&&this.pileBounds.every((b,i)=>b.heap===ground[i]&&b.x===b.heap.p.x&&b.z===b.heap.p.z&&
      b.rx===b.heap.s.x*.5+.4&&b.rz===b.heap.s.z*.5+.4))return
    this.pileCount=count+cuts
    this.piles.clear()
    const bounds=this.pileBounds
    bounds.length=0
    const insert=b=>{
      const {rx,rz}=b
      const x0=Math.floor((b.x-rx-4)/TILE),x1=Math.floor((b.x+rx+4)/TILE)
      const z0=Math.floor((b.z-rz-4)/TILE),z1=Math.floor((b.z+rz+4)/TILE)
      for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
        const key=x*128+z
        let bin=this.piles.get(key)
        if(!bin)this.piles.set(key,bin=[])
        bin.push(b)
      }
    }
    for(const heap of ground){
      const {p,s}=heap
      const b={x:p.x,z:p.z,rx:s.x*.5+.4,rz:s.z*.5+.4,heap}
      bounds.push(b)
      insert(b)
    }
    if(cuts)for(const {x,z,radius} of craters.list){
      const r=radius+.44
      insert({x,z,rx:r,rz:r,crater:true})
    }
    // All sidewalk links are axis-aligned, so their extents are exact.
    for(const n of this.nodes){
      n.open=this.pileCount?n.links.filter(({p})=>this.linkClear(n.p,p)):null
    }
    if(!this.pileCount)return
    for(const a of this.people){
      if(changed&&cuts&&!a.indoor&&!a.airborne){
        const floor=a.onRubble?this.streetLevel(a):craters.heightAt(a.p.x,a.p.z)
        if(floor!=null){
          if(a.motion)a.motion.span=0
          if(a.p.y-floor>.34){
            a.airborne=true
            a.settled=false
            a.deathGroundAge=0
            a.v.y=Math.min(0,a.v.y)
          }else a.p.y=floor
        }
      }
      if(a.dead)continue
      if(a.role!=='civilian'){
        if(a.station&&this.buried(a.station))a.station.copy(this.nearest(a.p).p)
        continue
      }
      if(a.exit&&this.buried(a.exit))a.exit=null
      if(a.dest.open.length&&(!a.from||a.from.open.includes(a.dest)))continue
      a.dest=this.nearest(a.p)
      a.from=null
      a.crossing=a.signalWait=false
      a.wait=0
    }
  }
  skirtPile(a,wish,bin){
    for(const b of bin){
      if(b.crater){skirtCrater(a,wish,b);continue}
      const dx=a.p.x-b.x,dz=a.p.z-b.z
      const gx=Math.abs(dx)-b.rx,gz=Math.abs(dz)-b.rz
      const gap=Math.max(gx,gz)
      if(gap>3.5||Math.min(gx,gz)>0)continue
      const axis=gx>gz?'x':'z',side=axis==='x'?'z':'x'
      if(wish[axis]*(axis==='x'?dx:dz)>=0)continue
      // Blend into motion along the nearest face. Preserve an intentional
      // sideways turn, otherwise favor whichever corner is closer.
      const bend=clamp((3.5-gap)/3,0,1)
      const speed=wish.length()
      const sign=Math.abs(wish[side])>speed*.62?Math.sign(wish[side]):Math.sign(side==='x'?dx:dz)||1
      wish[axis]*=1-bend
      wish[side]+=(sign*speed-wish[side])*bend
    }
  }
  // Traffic and pedestrian neighbors share a coarse grid. Rebuild at 10 Hz,
  // then test the actual moving positions and velocities on each fixed tick.
  refreshBins(){
    for(const bin of this.bins.values())bin.length=bin.fixed||0
    const insert=(p,r,object)=>{
      if(p.y>4.5&&!object.obstacle)return
      const x0=Math.floor((p.x-r)/TILE),x1=Math.floor((p.x+r)/TILE)
      const z0=Math.floor((p.z-r)/TILE),z1=Math.floor((p.z+r)/TILE)
      for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
        const key=x*128+z
        let bin=this.bins.get(key)
        if(!bin)this.bins.set(key,bin=[])
        bin.push(object)
      }
    }
    if(!this.indexed){
      this.props=new Set(this.arena.city.props||[])
      for(const obj of this.props)if(!obj.active)insert(obj.p,3,obj)
      for(const bin of this.bins.values())bin.fixed=bin.length
      this.indexed=true
    }
    let used=0
    this.looseObstacles=false
    for(const obj of this.arena.active||this.props){
      if(!obj.active||obj===this.arena.held)continue
      if(obj.rubble&&obj.mass>=.08){
        if(!obj.resting&&!(obj.speedBefore<.45)&&!obj.body?.isSleeping?.())continue
        const after=insertFallen(obj,insert,this.obstacles,used)
        if(after>used)this.looseObstacles=true
        used=after
      }else if(this.props.has(obj)&&(obj.resting||obj.body?.isSleeping?.())){
        used=insertFallen(obj,insert,this.obstacles,used)
      }
    }
    this.obstacles.length=used
    for(const other of this.people)if(!other.dead)insert(other.p,2,other)
    for(const car of this.arena.cars||[])insert(car.p,11,car)
    for(const unit of this.arena.response?.units||[])insert(unit.p,8,unit)
    for(const unit of this.arena.response?.parked||[])insert(unit.p,8,unit)
  }
  avoid(a,wish,canStop){
    const p=a.p
    const bin=this.bins.get(tile(p.x,p.z))
    if(!bin)return
    for(const item of bin){
      if(a===item||item.dead)continue
      if(item.obstacle){
        if(blocksWalker(item,p,this.arena))avoidFallen(item,p,wish)
        continue
      }
      if(item.p.y>5||item.role&&Math.abs(item.p.y-p.y)>1.65)continue
      const dx=p.x-item.p.x,dz=p.z-item.p.z
      if(item.role || !item.vehicle&&!item.military&&!UNIFORM[item.kind]){
        if(item.active)continue
        if(item.warnUntil>this.time&&!a.panic&&a.role==='civilian'&&
          (!a.heardAt||a.heardAt>this.time+.25)&&sq(dx,dz)<3.8**2){
          this.warn(a,item.threat,.14+.09*this.rng(),true)
        }
        if(item.kind==='bench'||item.kind==='shelter'){
          const across=Math.abs(item.q.y)>.6&&Math.abs(item.q.y)<.8
          const lateral=across?dz:dx
          const along=across?dx:dz
          const margin=item.s.x*.5+.53-Math.abs(lateral)
          if(margin>0&&Math.abs(along)<item.s.z*.5+.71){
            const nudge=(Math.sign(lateral)||1)*margin*8
            if(across)wish.z+=nudge
            else wish.x+=nudge
          }
          continue
        }
        const wide=item.role?.79:.88
        if(Math.abs(dx)>=wide || Math.abs(dz)>=wide)continue
        const dist=Math.hypot(dx,dz)
        if(dist>wide || dist<.001)continue
        const weight=(wide-dist)*7/dist
        wish.x+=dx*weight
        wish.z+=dz*weight
        continue
      }
      const halfHeight=(item.s?.y||2)*.5
      if(item.p.y-halfHeight>p.y+1.86||item.p.y+halfHeight<p.y)continue
      const horizontal=item.axis===1||item.military&&item.q&&Math.abs(item.q.y)>.49&&Math.abs(item.q.y)<.86
      let speed=(item.velocity||0)*(item.sign||1)
      let fx=horizontal?1:0,fz=horizontal?0:1
      if(item.turn?.travel||item.military&&item.v&&item.q){
        const v=item.v
        speed=v?Math.hypot(v.x,v.z):0
        fx=speed>.01?v.x/speed:-2*item.q.y*item.q.w
        fz=speed>.01?v.z/speed:2*item.q.y*item.q.y-1
      }
      const along=fx*dx+fz*dz,cross=fz*dx-fx*dz
      const half=(item.s?.z||4)*.5
      const lateral=(item.s?.x||2)*.5+.45
      const approaching=along*speed>0&&Math.abs(along)<half+.98*Math.abs(speed)
      if(canStop&&approaching&&Math.abs(cross)<lateral+vehicleClearance&&Math.abs(cross)>lateral){
        if((fz*wish.x-fx*wish.z)*cross<0)wish.multiplyScalar(.06)
      }
      if(Math.abs(along)>half+.67&& !approaching)continue
      const reach=lateral+(approaching?.69:.29)
      if(Math.abs(cross)>reach)continue
      const push=(Math.sign(cross)||1)*(reach-Math.abs(cross))*7.5
      wish.x+=fz*push
      wish.z-=fx*push
    }
  }
  // The graph still routes around the whole pile. A person already within
  // its footprint rides the actual tread underfoot as the deposit grows.
  streetLevel(a){
    const p=a.p
    let level=pavement(p.x,p.z,this.arena.craters)
    a.onRubble=false
    if(!this.pileBounds.length)return level
    const bin=this.piles.get(tile(p.x,p.z))
    if(bin)for(const b of bin){
      if(b.crater||!cutsPath(b,p.x,p.z))continue
      for(const step of b.heap.steps||[]){
        if(Math.abs(p.x-step.p.x)>step.s.x*.5||Math.abs(p.z-step.p.z)>step.s.z*.5)break
        level=Math.max(level,step.p.y+step.s.y*.5)
        a.onRubble=true
      }
    }
    return level
  }
  constrain(a){
    const p=a.p
    limitToLand(p,localGrid(p.z)===northGrid?NORTH:CENTRAL,2)
    if(this.looseObstacles&&!a.dead){
      const bin=this.bins.get(tile(p.x,p.z))
      if(bin)for(const item of bin){
        if(item.piece&&item.obstacle&&blocksWalker(item,p,this.arena))clearFallen(item,a)
      }
    }
    if(this.pileBounds.length&&!a.dead){
      const bin=this.piles.get(tile(p.x,p.z))
      if(bin)for(const b of bin){
        if(b.crater||p.y>=b.heap.p.y+b.heap.s.y||!cutsPath(b,p.x,p.z))continue
        // A high face blocks travel at the nearest riser only. Never
        // eject a walker from the centre of a newly formed terrace.
        for(const step of b.heap.steps||[]){
          if(step.p.y+step.s.y*.5<=p.y+.42)continue
          const x=step.s.x*.5+.29-Math.abs(p.x-step.p.x)
          const z=step.s.z*.5+.29-Math.abs(p.z-step.p.z)
          if(Math.min(x,z)<.28)pushOutside(a,step.p.x,step.p.z,step.s.x*.5+.29,step.s.z*.5+.29)
          break
        }
      }
    }
    const block=this.blocks.get(cell(p.x,p.z))
    if(!block)return
    for(const b of block.towers){
      if(!b.rows.length || p.y>b.top || b===a.indoor)continue
      pushOutside(a,b.x,b.z,b.w*.5+.53,b.d*.5+.53)
    }
  }
  evacuate(a,dt){
    const p=a.p
    a.stall=a.wait<=0&&!a.signalWait&&a.speed<.24&&a.recover<=0?a.stall+dt:0
    if(a.stall>1.91){
      a.lane=-a.lane
      a.exit=null
      if(a.from)[a.from,a.dest]=[a.dest,a.from]
      else a.dest=this.nearest(p)
      a.stall=0
    }
    if(a.exit && sq(a.exit.x-p.x,a.exit.z-p.z)<.43)a.exit=null
    // A visible fire may have started on the planned stretch of sidewalk
    // since this person left the lobby. Continue along the same curb to
    // the nearer side of the flame instead of turning back into its centre.
    if(a.exit&&a.exitAxis&&a.heatSight&&!a.heatSight.hidden){
      const fire=a.heatSight.fire
      if(fire.life>0&&sq(a.exit.x-fire.p.x,a.exit.z-fire.p.z)<(fire.r+.45)**2){
        const side=a.exitAxis==='x'?'z':'x'
        const sign=Math.sign(p[side]-fire.p[side])||Math.sign(a.dest.p[side]-fire.p[side])||1
        a.exit[side]=fire.p[side]+sign*(fire.r+.45)
        a.detour=true
      }
    }
    if(!a.exit&&sq(a.dest.p.x-p.x,a.dest.p.z-p.z)<.96)this.route(a)
    const target=a.exit||a.dest.p
    desired.subVectors(target,p).setY(0)
    a.signalWait=false
    let speed=a.pace*(a.panic?3.63:1)
    if(!a.exit&&a.from&&a.dest.block!==a.from.block){
      speed=approachCrossing(a,this.time,desired,speed)
    }else if(!a.exit&&a.from){
      const offset=temp.subVectors(a.dest.p,a.from.p).normalize()
      desired.x+=offset.z*a.lane
      desired.z-=offset.x*a.lane
    }
    desired.setLength(a.wait>0?0:speed)
    if(a.panic&&!a.crossing){
      const away=temp.subVectors(p,a.threat).setY(0)
      if(away.lengthSq()<15**2)desired.addScaledVector(away.normalize(),speed*.75)
    }
    this.avoid(a,desired,!a.panic&&!a.crossing)
    if(this.arena.fx?.fires?.length)avoidFire(this,a,desired)
    else if(a.heatSight)a.heatSight=null
    desired.clampLength(0,speed*1.14)
    if(this.yielding)yieldToPlayer(this,this.path,a,desired)
  }
  safeArrival(a){
    if(a.exit&&!a.detour||a.recover>0||a.dead||a.indoor||a.airborne)return
    const {p,evacuating:b}=a
    // The pavement also extends underneath the buildings. Only credit
    // arrivals in the public sidewalk band, clear of the doorway and road.
    const curb=Math.min(Math.abs(p.x-PITCH*Math.round(p.x/PITCH)),Math.abs(p.z-PITCH*Math.round(p.z/PITCH)))
    if(curb<7.65||curb>12.1||this.buried(p)||
      Math.max(Math.abs(p.x-b.x)-b.w*.5,Math.abs(p.z-b.z)-b.d*.5)<1)return
    if(a.detour){
      // Rejoin a public route as soon as the sidewalk is reached. Stay
      // unconfirmed while still actively steering around the fire.
      if(a.exit){
        a.exit=null
        a.dest=this.nearest(p)
      }
      if(a.heatSight&&!a.heatSight.hidden)return
    }
    for(const f of this.arena.fx?.fires||[]){
      if(f.life<=0)continue
      if(p.distanceToSquared(f.p)<(1.3+f.r)**2)return
    }
    const bin=this.bins.get(tile(p.x,p.z))
    if(bin)for(const item of bin){
      if(!item.role&&Math.abs(item.p.y-p.y)<3&&overlaps(item,p.x,p.z,.47))return
    }
    a.evacuating=null
    if(a.resident)this.occupants.status(a.resident,'evacuated')
    this.arena.score?.evacuate?.(a)
  }
  nozzle(a){
    const scale=a.style.size, side=a.face
    a.nozzle.copy(a.p).addScaledVector(side,(.426+.132*Math.min(1,a.speed/4))*scale)
    a.nozzle.y+=1.29*scale+a.aim.y*.29
  }
  firefight(a,dt){
    const {fx,physics}=this.arena
    if(!fireReachable(a.fire,a.p)||!fx?.fires.includes(a.fire)){
      a.fire=null
      a.jet=null
      a.aiming=false
      let nearest=41**2
      for(const f of fx?.fires||[]){
        const d2=f.p.distanceToSquared(a.p)
        if(d2>=nearest||!fireReachable(f,a.p))continue
        nearest=d2
        a.fire=f
      }
    }
    if(!a.fire)return
    const p=a.fire.p
    const dist=p.distanceTo(a.p)
    a.aiming=true
    a.aim.subVectors(p,a.nozzle).normalize()
    desired.subVectors(p,a.p).setY(0)
    if(dist>23&&a.p.distanceToSquared(a.unit.p)<16*16)desired.setLength(3.7)
    else desired.set(0,0,0)
    this.nozzle(a)
    if(a.cooldown>0)return
    a.cooldown=.091
    const end=p.clone().addScaledVector(UP,a.fire.r*.59)
    end.x+=(this.rng()-.5)*a.fire.r*.59
    end.z+=(this.rng()-.5)*a.fire.r*.59
    const flight=clamp(dist/28,.11,1.84)
    const rise=4.905*flight*flight
    // Trace short segments of the same parabola used to draw the water.
    // A wall that blocks the nozzle catches the spray and protects the fire.
    const from=a.nozzle.clone()
    let obstruction
    for(let i=1;i<=5;i++){
      const t=i/5, to=temp.lerpVectors(a.nozzle,end,t)
      to.y+=rise*t*(1-t)
      const dir=delta.subVectors(to,from)
      const reach=dir.length()
      const hit=physics?.ray(from,dir.normalize(),reach,a.unit,true)
      if(hit){
        end.copy(hit.p)
        obstruction=hit
        break
      }
      from.copy(to)
    }
    const ratio=end.distanceTo(a.nozzle)/Math.max(1,dist)
    a.jet={end,rise:rise*ratio*ratio}
    const direct=obstruction?!!a.fire.obj&&obstruction.obj===a.fire.obj:end.distanceTo(p)<a.fire.r*1.23
    if(direct)a.fire.life-=.29
    fx.mist?.(a.nozzle,end,a.jet.rise)
  }
  respond(a,eye,dt){
    const unit=a.unit
    if(unit.hp<=0 || !this.arena.response?.units.includes(unit)){
      this.retreat(a,unit.p)
      desired.set(0,0,0)
      return
    }
    desired.subVectors(a.station,a.p).setY(0)
    const ready=desired.lengthSq()<1.6
    desired.setLength(ready?0:3.34)
    if(a.role==='engine')this.firefight(a,dt)
    else{
      this.nozzle(a)
      const distance=eye.distanceTo(a.nozzle)
      a.aiming=distance<116&&(this.arena.response?.canEngage?.(a.role,a.nozzle)??!this.arena.response?.hidden)
      a.aim.subVectors(eye,a.nozzle).normalize()
      if(a.aiming&&ready&&a.cooldown<=0&&distance>1){
        const physics=this.arena.physics
        const blocked=physics?.responseRay?physics.responseRay(a.nozzle,a.aim,distance-.46):
          physics?.ray(a.nozzle,a.aim,distance-.46,null,true)
        if(!blocked){
          const muzzle=a.nozzle.clone().addScaledVector(a.aim,.45)
          this.arena.response?.rifle?.(unit,muzzle,a.aim.clone(),a)
          a.cooldown=a.role==='patrol'?.74+this.rng()*.63:.43+this.rng()*.29
        }else a.cooldown=.32
      }
    }
    this.avoid(a,desired,false)
    desired.clampLength(0,4)
  }
  move(a,dt,eye){
    const p=a.p
    a.recover=Math.max(0,a.recover-dt)
    if(a.injury){
      recoverContact(this,a,dt)
      if(!a.injury||a.injury.duration-a.injury.remaining>=.2)a.reactionPose=null
    }
    a.cooldown-=dt
    a.wait-=dt
    a.panic=Math.max(0,a.panic-dt)
    if(a.indoor){
      this.shelter(a,dt)
      if(a.indoor)return
    }
    if(a.airborne){
      a.v.y-=9.81*dt
      p.addScaledVector(a.v,dt)
      const roof=a.landing?.roof
      if(roof?.rows.length&&p.y<=a.landing.floor&&a.v.y<0&&this.indoors<16&&
        Math.abs(p.x-roof.x)<roof.w*.5&&Math.abs(p.z-roof.z)<roof.d*.5){
        // A second impact may have removed the roof in flight. From the
        // original landing height, shelter follows the next intact slab.
        a.indoor=roof
        this.indoors++
        a.cover=vec(roof.x,roof.top,roof.z)
        p.y=a.landing.floor
        a.landing=null
        a.v.x=a.v.z=0
        this.shelter(a,0)
        return
      }
      this.constrain(a)
      const y=this.streetLevel(a)
      if(p.y<=y){
        p.y=y
        a.airborne=false
        a.landing=null
        if(a.v.y< -13.5){
          this.kill(a,a.v,0)
          return
        }
        a.recover=clamp(-a.v.y*.055,.27,1.26)
        a.v.multiplyScalar(.31).setY(0)
        a.dest=this.nearest(p)
      }
      return
    }
    if(a.injury?.pause>0)desired.set(0,0,0)
    else if(a.role==='civilian')this.evacuate(a,dt)
    else this.respond(a,eye,dt)
    if(this.pileCount){
      const bin=this.piles.get(tile(p.x,p.z))
      if(bin)this.skirtPile(a,desired,bin)
    }
    if(a.recover>.21)desired.multiplyScalar(.09)
    else if(a.injury)desired.multiplyScalar(a.injury.down?.38:.66)
    a.v.lerp(desired,1-Math.exp(-dt*9))
    p.addScaledVector(a.v,dt)
    this.constrain(a)
    p.y=this.streetLevel(a)
    if(a.evacuating)this.safeArrival(a)
    a.speed=Math.hypot(a.v.x,a.v.z)
    const face=a.aiming?temp.copy(a.aim).setY(0):temp.copy(a.v)
    if(face.lengthSq()>.012)a.face.lerp(face.normalize(),1-Math.exp(-dt*11)).normalize()
    a.phase+=dt*TAU*a.speed/(1.42+.235*Math.max(0,a.speed-1.6))
    if(a.aiming)this.nozzle(a)
  }
  settle(a,dt){
    a.deathAge+=dt
    if(a.deathAge>=.24)a.fallPose=null
    // Keep the 12-second hard cap. Fade pixel coverage, never bone lengths.
    a.coverage=clamp((12-a.deathAge)/.75,0,1)
    if(!a.airborne)a.deathGroundAge+=dt
    if(a.impactBody){
      const grounded=a.impactBody.advance(a,this,dt)
      if(a.settled||!grounded)this.strikes.delete(a)
      if(grounded)return
      // The supporting floor disappeared. The regular ballistic path
      // handles a fall through the new opening, including crater strikes.
      a.impactBody=null
      a.airborne=true
      a.settled=false
      a.deathGroundAge=0
    }
    if(a.settled){
      if(!a.indoor||a.p.y<=this.support(a)+.04)return
      a.settled=false
      a.airborne=true
    }
    const {p,v}=a
    if(a.airborne){
      v.y-=9.81*dt
      v.multiplyScalar(Math.exp(-.13*dt))
    }else{
      // Sliding friction dissipates horizontal momentum without reversal.
      const speed=Math.hypot(v.x,v.z)
      v.multiplyScalar(speed>6.8*dt?1-6.8*dt/speed:0)
    }
    slideBody(a,this.arena.physics,dt)
    this.constrain(a)
    const floor=this.support(a)
    if(p.y<=floor){
      if(a.airborne)v.multiplyScalar(.39)
      a.airborne=false
      p.y=floor
      v.y=0
      if(v.lengthSq()<.0025){
        v.set(0,0,0)
        a.settled=true
      }
    }else{
      a.airborne=true
      a.deathGroundAge=0
    }
  }
  step(dt,eye,player){
    this.dt=dt
    this.time+=dt
    this.tick++
    this.eye.copy(eye)
    this.yielding=playerPath(this.path,eye,player,this.arena.craters)
    this.updatePiles()
    const detail=this.arena.detail??2
    const {nearTick,farTick}=layers[detail]
    if((this.refresh-=dt)<=0){
      this.refresh=detail===0?.146:.1
      this.refreshBins()
    }
    for(let i=this.queue.length-1;i>=0;i--){
      const job=this.queue[i]
      if(!job.cancelled&&job.resident&&!job.resident.away&&job.leftAt<=this.time)
        this.occupants.status(job.resident,'transit')
      // A second shear can remove the lobby after the original room was
      // already detached. Release the stale trip on this step.
      if((job.retryAt??job.at)>this.time&&!job.cancelled&&job.tower.rows.length)continue
      this.queue.splice(i,1)
      this.escape(job)
    }
    this.deploy()
    let frightened=0,source
    for(let i=this.people.length-1;i>=0;i--){
      const a=this.people[i]
      if(a.dead){
        this.settle(a,dt)
        if(a.deathAge>=12)this.remove(i)
        continue
      }
      if(a.heardAt&&a.heardAt<=this.time){
        this.alarm(a,a.threat,!a.indirect)
        source=a
        frightened++
      }
      const d=a.p.distanceToSquared(eye)
      if(a.transient<this.time&&d>48**2&&this.canRecycle(a)){
        this.remove(i)
        continue
      }
      // Stagger off-camera simulation. Emergency crews and falling people
      // always resolve on the fixed clock, including their line-of-sight rays.
      a.pending+=dt
      if(a.role==='civilian'&&!a.airborne&&!a.indoor){
        const period=a.injury?1:d>farTick*farTick?6:d>nearTick*nearTick?2:1
        const phase=(a.id+this.tick)%period
        if(phase&&(!a.motion?.span||a.pending+1e-6<a.motion.span))continue
        captureWalk(a,(period-phase)*dt)
      }
      this.move(a,a.pending,eye)
      if(!a.dead)this.index(a)
      a.pending=0
    }
    if(frightened&&this.time>=this.nearestPanic){
      this.nearestPanic=this.time+1.6
      this.arena.emit?.('panic',source.p.clone(),frightened)
    }
  }
  build(view){
    const {rig}=this
    rig.begin()
    this.jets.length=this.shown.length=0
    const detail=Math.min(this.arena.detail??2,view.quality==='low'?0:view.quality==='medium'?1:2)
    const {full,medium,far}=layers[detail]
    const field=this.cutCount?this.arena.craters:null
    const vertical=Math.tan((view.fov||72)*Math.PI/360)
    const horizontal=vertical*(view.aspect||globalThis.innerWidth/globalThis.innerHeight||16/9)
    forward.copy(FORWARD).applyQuaternion(view.q)
    up.copy(UP).applyQuaternion(view.q)
    right.set(1,0,0).applyQuaternion(view.q)
    this.occupants.build(view,detail,this.time,forward,right,up,horizontal,vertical)
    for(const person of this.people){
      if(view.resetMotion&&person.motion)person.motion.span=0
      const d=shift.subVectors(person.p,view.eye).lengthSq()
      if(d>far*far)continue
      const depth=shift.dot(forward)
      if(!person.jet&&(depth< -1.7 || Math.abs(shift.dot(up))>depth*vertical+2.6 ||
        Math.abs(shift.dot(right))>depth*horizontal+2))continue
      if(d>144&&!person.jet&&this.occupants.sight.hidden(shift.x,shift.y+.87,shift.z,1.3,1.48,1.3))continue
      const lod=d<full*full?0:d<medium*medium?1:2
      rig.draw(person,lod,displayWalk(person,view,this.dt,lod,field))
      this.shown.push(person)
      if(person.jet){
        rig.hose(person)
        this.jets.push(person)
      }
    }
    return this.parts
  }
}
