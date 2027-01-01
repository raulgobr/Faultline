import {vec,UP,TAU,PITCH,EDGE,seeded,seededChoice,clamp} from './common.js'
import {NATURE,onLand} from './world.js'
import {TILE,TileGrid,LiveGrid,tile,tileKey,cell,sidewalks} from './crowd-grid.js'
import {Person,adopt,crewHeight,ARMED} from './crowd-person.js'
import {slideBody} from './crowd-impact.js'
import {Falls,NEAR} from './falls.js'
import {watch} from './fall-rest.js'
import {Remains,older,FADES,GONE} from './remains.js'
import {Blood} from './blood.js'
import {suffer,leave} from './wounded.js'
import {FallPose} from './crowd-model.js'
import {personContact} from './person-contact.js'
import {recoverContact} from './outcomes.js'
import {Occupants} from './occupants.js'
import {Sightlines} from './occlusion.js'
import {pavement,fillSidewalks,quayLoops,overlaps,playerPath} from './crowd-routing.js'
import {shoreWalks} from './crowd-shores.js'
import {quartersOf} from './crowd-folk.js'
import {Sleep} from './crowd-sleep.js'
import {captureWalk,propel,turnTo,stepOn,coast,underWay} from './crowd-motion.js'
import {hike} from './footing-walk.js'
import {refreshBins,refreshLoose,avoid,constrain} from './crowd-avoid.js'
import {RoadView} from './crowd-traffic.js'
import {updatePiles,buried,skirtPile,streetLevel} from './crowd-piles.js'
import {route,evacuate,safeArrival} from './crowd-walk.js'
import {canRecycle,support,shelter} from './crowd-indoor.js'
import {deckBelow} from './crowd-halls.js'
import {inCountry} from './crowd-streets.js'
import {Spots,stand} from './crowd-spots.js'
import {trails} from './crowd-trails.js'
import {Gates} from './crowd-gates.js'
import {alarm,warn,event,schedule,escape,takeCover,uncover} from './crowd-escape.js'
import {deploy,nozzle,firefight,respond} from './crowd-crews.js'
import {MOOD,traitOf,readMood,hesitate,trip,rise,limp,forget} from './crowd-mood.js'
import {Danger} from './crowd-danger.js'
import {SmokeSight} from './smoke-sight.js'
import {Exodus} from './crowd-exodus.js'
import {RING,nearMiss,insideBlast} from './crowd-blast.js'
import {tenantRay} from './tenant-hit.js'
import {inView} from './spawn-sight.js'
import {refuelling} from './petrol.js'
import {gravity} from './gravity.js'
import {blame} from './score.js'

const sq=(x,z)=>x*x+z*z
const wish=vec(),heading=vec(),above=vec(),down=vec(0,-1,0)
const blastOrigin=vec(),towardBlast=vec(),impulse=vec(),running=vec()
const NONE=[]
// Blows at arm's length knock people over, but not off the ground.
const CLOSE={katana:true,axe:true,chainsaw:true}
// Feet, outstretched limbs and a partial step may cross into the next tile.
const LIMBS=1.25
// Metres from the player at each detail level. People decide on every tick up
// to half of `near`, every second one up to `near` and every third one up to
// `far`. Nobody beyond `drawn` is displayed, so nothing is interpolated there.
const reach=[{near:30,far:67,drawn:80},{near:47,far:95,drawn:113},{near:62,far:118,drawn:158}]
// Metres from a vehicle in a hurry at which nobody misses a moment.
const RUSH=120

// Everyone on foot: who they are, where they are and what they do next.
// The Crowd class adds outfits and draws them.
export class CrowdSim{
  constructor(arena,{wardrobe}){
    this.arena=arena
    this.wardrobe=wardrobe
    this.rng=seeded(572993)
    this.northRoute=seeded(81357)
    this.shoreRoute=seeded(40961)
    this.time=0
    this.dt=1/60
    this.tick=0
    this.clock={now:0}
    this.id=0
    this.nextMinor=0
    this.eye=vec()
    this.path={}
    this.yielding=false
    this.heat={left:0,right:0,top:0,bottom:0,any:false}
    this.people=[]
    this.armed=new Set()
    this.falls=new Falls(this)
    this.remains=new Remains(this)
    this.blood=new Blood(this)
    // Who lies on the ground alive, see wounded.js.
    this.wounded=[]
    this.lastCry=0
    this.hitBins=new LiveGrid()
    this.scan=0
    this.queue=[]
    this.rush=[]
    this.occupants=new Occupants(arena.city.towers,wardrobe,arena.score)
    this.indoors=0
    this.evacuation=new WeakMap()
    this.windows=new WeakMap()
    this.deployed=new WeakSet()
    this.disembarking=new Map()
    this.witness=new Sightlines()
    this.obstacles=[]
    this.looseObstacles=false
    this.bins=new TileGrid()
    this.road=new RoadView()
    this.piles=new TileGrid()
    this.pileCount=0
    this.pileBounds=[]
    this.refresh=0
    this.nearestPanic=0
    this.spectacle=null
    this.fallen=[]
    this.danger=new Danger(this)
    const {blocks,nodes}=sidewalks(arena.city.towers,arena.city.expanded)
    this.blocks=blocks
    this.nodes=nodes
    this.populate(arena.city.expanded)
    this.districts=shoreWalks(arena.city,{blocks,nodes})
    trails(arena.city,{nodes},this.districts)
    this.quarters=quartersOf(nodes,this.districts)
    this.decks=this.districts.flatMap(d=>d.decks??[])
    this.spots=new Spots(this)
    this.gates=new Gates(this)
    for(const a of this.people)underWay(a)
    this.smoke=new SmokeSight(this)
    this.exodus=new Exodus(this)
    this.sleep=new Sleep(this)
    this.maxPeople=this.people.length+160
    this.evacuationLimit=this.maxPeople-32
  }
  // Keep old routes reproducible even as new blocks are added.
  populate(expanded){
    for(const north of expanded?[false,true]:[false]){
      const rng=north?seeded(7093):this.rng
      const paths=north?quayLoops(this.nodes):null
      let quay=0
      for(const block of this.blocks.values()){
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
    refuelling(this)
  }
  nearest(p){
    const block=this.blocks.get(cell(p.x,p.z))
    const choices=block?.corners||this.nodes
    return openNode(choices,p)||block&&openNode(this.nodes,p)||choices[0]
  }
  // A driver brings along the record they had in the car.
  add(p,role='civilian',unit=null,rng=this.rng,record=null,trade=null){
    const a=record?adopt(record,this.clock):new Person(this.clock)
    a.p=p
    a.role=a.occupation=role
    a.unit=unit
    a.style=this.wardrobe(role,rng,trade)
    a.dest=this.nearest(p)
    a.phase=TAU*rng()
    a.pace=1.13+.56*rng()
    a.lane=(rng()-.5)*1.13
    a.cooldown=.38+rng()
    a.id=this.id++
    a.trait=traitOf(a.id)
    this.people.push(a)
    if(ARMED[role])this.armed.add(a)
    this.index(a)
    return a
  }
  occupied(p,r,ignore=null,pits=false){
    if(this.buried(p,pits)||!onLand(p.x,p.z,1)&&!inCountry(p.x,p.z))return true
    const block=this.blocks.get(cell(p.x,p.z))
    if(block)for(const tower of block.towers){
      if(tower===ignore||!tower.rows.length)continue
      if(Math.abs(p.x-tower.x)<tower.w*.5+r&&Math.abs(p.z-tower.z)<tower.d*.5+r)return true
    }
    const items=this.bins.get(tile(p.x,p.z))
    // A wreck lies in the bins as an outline of its own. The piece is the car.
    if(items)for(const item of items)if((item.piece||item)!==ignore&&overlaps(item,p.x,p.z,r))return true
    if(this.parkedOver(p,r,ignore))return true
    const x0=Math.floor((p.x-r)/TILE),x1=Math.floor((p.x+r)/TILE)
    const z0=Math.floor((p.z-r)/TILE),z1=Math.floor((p.z+r)/TILE)
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
      const bin=this.hitBins.get(tileKey(x,z))
      if(bin)for(const a of bin){
        if(!a.dead&&Math.abs(a.p.y-p.y)<1.9&&sq(a.p.x-p.x,a.p.z-p.z)<(r+.34)**2)return true
      }
    }
    return false
  }
  parkedOver(p,r,ignore=null){
    const {road}=this,slots=road.around(p)
    if(slots)for(const i of slots){
      const car=road.noticed(i,p)&&road.cars[i]
      if(car&&car!==ignore&&overlaps(car,p.x,p.z,r))return true
    }
    return false
  }
  exitBlocked(p,r,ignore,pits){
    if(this.occupied(p,r,ignore,pits))return true
    // The local bins handle ordinary walkers and parked objects. A quick
    // vertical probe also catches fresh debris before the next bin update.
    const hit=this.arena.physics?.ray?.(above.copy(p).addScaledVector(UP,1.74),down,1.68,ignore,true)
    return !!hit&&(hit.obj?.kind!=='ground'||hit.p.y>p.y+.17)
  }
  // Weapons, traffic and neighbours all find people through this live grid.
  index(a){
    const {x,z}=a.p
    const x0=Math.floor((x-LIMBS)/TILE),x1=Math.floor((x+LIMBS)/TILE)
    const z0=Math.floor((z-LIMBS)/TILE),z1=Math.floor((z+LIMBS)/TILE)
    const lo=tileKey(x0,z0),hi=tileKey(x1,z1)
    this.hitBins.place(a)
    if(a.lo===lo&&a.hi===hi)return
    this.unindex(a)
    a.lo=lo
    a.hi=hi
    for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
      const key=tileKey(i,j)
      this.hitBins.enter(key,a)
      a.cells.push(key)
    }
  }
  unindex(a){
    if(!a.cells)return
    for(const key of a.cells)this.hitBins.leave(key,a)
    a.cells.length=0
  }
  remove(index){
    const a=this.people[index]
    if(a.injury)this.arena.score?.recovered?.(a)
    if(a.resident?.status==='active')
      this.occupants.status(a.resident,a.resident.detached?'displaced':'sheltered')
    if(a.indoor&&!a.dead)this.indoors--
    forget(this,a)
    this.unindex(a)
    this.armed.delete(a)
    this.falls.release(a)
    leave(this,a)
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
      const bin=this.hitBins.get(tileKey(x,z))
      if(bin)for(const a of bin){
        if(a.scan===scan||a.dead)continue
        a.scan=scan
        const hit=personContact(a,origin,dir,limit,this.dt,this.arena.craters)
        if(hit){person=a;limit=hit.dist;bodyPart=hit.bodyPart}
      }
      if(tx<tz){enter=tx;tx+=dx;x+=sx}
      else{enter=tz;tz+=dz;z+=sz}
    }
    // Residents of open storeys only become people when something hits them.
    const other=tenantRay(this,origin,dir,person?limit-.5:limit)
    if(other){person=other.tenant.pose;limit=other.dist;bodyPart=other.bodyPart}
    return person?{person,tenant:other?.tenant??null,bodyPart,p:origin.clone().addScaledVector(dir,limit),dist:limit}:null
  }
  // A visitor may take the person it was given out of the grid. Walk each
  // bin backwards, since the last entry fills the gap that this leaves.
  nearby(p,radius,visit){
    const x0=Math.floor((p.x-radius)/TILE),x1=Math.floor((p.x+radius)/TILE)
    const z0=Math.floor((p.z-radius)/TILE),z1=Math.floor((p.z+radius)/TILE)
    const scan=++this.scan
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
      const bin=this.hitBins.get(tileKey(x,z))
      if(bin)for(let i=bin.length-1;i>=0;i--){
        const a=bin[i]
        if(!a||a.scan===scan||a.dead)continue
        a.scan=scan
        visit(a)
      }
    }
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
  kill(a,direction,power=3,impact=null){
    if(!a||a.dead)return false
    const near=a.p.distanceToSquared(this.eye)<NEAR**2
    // Whoever was already lying there wounded keeps the body they have.
    let falling=!!a.ragdoll
    running.copy(a.v)
    if(!falling&&(impact||near)){
      // The pose of the last picture is where the fall begins. Far away, and
      // when too many go down at once, a scripted fall takes over from it.
      a.fallPose=new FallPose(a)
      this.capturePose(a,a.fallPose)
      falling=near&&this.falls.start(a,a.fallPose,running)
    }
    a.reactionPose=null
    a.dead=true
    // Only the living take up a place in a house.
    if(a.indoor)this.indoors--
    a.due=0
    forget(this,a)
    leave(this,a)
    if(a.resident)this.occupants.status(a.resident,'dead')
    this.arena.score?.casualty?.(a)
    this.unindex(a)
    this.armed.delete(a)
    a.unit=a.fire=a.jet=null
    a.aiming=false
    a.deathAge=a.deathGroundAge=0
    a.panic=a.wait=a.speed=0
    a.transient=undefined
    this.throw(a,direction,power,CLOSE[impact?.weapon]===true)
    if(falling)this.falls.react(a,direction,power,impact)
    this.arena.emit?.('casualty',a.p.clone(),1)
    return true
  }
  throw(a,direction,power,close){
    impulse.copy(direction||a.face).normalize()
    a.fallDir=impulse.clone().setY(0)
    if(a.fallDir.lengthSq()<.001)a.fallDir.copy(a.face).setY(0)
    if(a.fallDir.lengthSq()<.001)a.fallDir.set(0,0,1)
    a.fallDir.normalize()
    const kick=close?clamp(power*.47,0,2.4):clamp(power,0,19)
    a.v.x=a.v.x*.67+impulse.x*kick
    a.v.z=a.v.z*.67+impulse.z*kick
    a.v.y+=impulse.y*kick*.69+Math.max(0,kick-3)*.42
    if(close&&!a.airborne)a.v.y=0
    a.airborne=!(close&&!a.airborne)&&(a.p.y>pavement(a.p.x,a.p.z,this.arena.craters)+.05||a.v.y>.52)
    if(!a.airborne)a.v.y=0
  }
  impact(p,radius,strength=8,source=null,firstResidentID=null){
    let count=0
    // Residents exposed by this very blast are only tested for a direct hit.
    const reach=firstResidentID===null?radius*RING:radius
    this.sleep.rouse(p,reach)
    this.nearby(p,reach,a=>{
      if(firstResidentID!==null&&(a.id<firstResidentID||!a.resident))return
      // A surface impact exposes the near side of a wall. End the probe
      // just before the point of contact to avoid hitting that surface.
      blastOrigin.copy(a.p).addScaledVector(UP,crewHeight(a))
      towardBlast.subVectors(p,blastOrigin)
      const d2=towardBlast.lengthSq()
      if(d2>=reach*reach)return
      const dist=Math.sqrt(d2)
      if(dist>.06&&this.arena.physics?.ray?.(blastOrigin,towardBlast.normalize(),dist-.04,source,true))return
      if(dist>=radius)nearMiss(this,a,p,towardBlast.negate(),(dist-radius)/(reach-radius))
      else if(this.kill(a,towardBlast.negate(),strength*(1-.64*dist/radius),{weapon:'blast',variant:null,bodyPart:null,point:null}))count++
    })
    if(firstResidentID===null)count+=insideBlast(this,p,radius,strength,source)
    return count
  }

  alarm(a,source,relay=true){alarm(this,a,source,relay)}
  warn(a,source,delay,indirect){warn(this,a,source,delay,indirect)}
  event(kind,p,size,dir,obj){event(this,kind,p,size,dir,obj)}
  trip(a,seconds){return trip(this,a,seconds)}
  limp(a,amount,seconds){limp(this,a,amount,seconds)}
  schedule(tower,p,delay,entry){return schedule(this,tower,p,delay,entry)}
  escape(job){return escape(this,job)}
  takeCover(b,f,bay,resident,since){return takeCover(this,b,f,bay,resident,since)}
  uncover(b,broken){uncover(this,b,broken)}
  canRecycle(a){return canRecycle(a)}
  support(a){return support(this,a)}
  shelter(a,dt){shelter(this,a,dt)}
  deploy(){deploy(this)}
  firefight(a,dt){firefight(this,a,dt,wish)}
  route(a){route(this,a)}
  buried(p,pits){return buried(this,p,pits)}
  updatePiles(){updatePiles(this)}
  refreshBins(){refreshBins(this)}
  avoid(a,wish,canStop){avoid(this,a,wish,canStop)}
  streetLevel(a){return streetLevel(this,a)}
  constrain(a){constrain(this,a)}
  safeArrival(a){safeArrival(this,a)}

  // Fires cluster around a ruin. One box around all of them spares everyone
  // elsewhere in the city from checking each flame.
  locateHeat(){
    const {heat}=this,fires=this.arena.fx?.fires
    heat.any=!!fires?.length
    if(!heat.any)return
    heat.left=heat.top=Infinity
    heat.right=heat.bottom=-Infinity
    for(const {p,r} of fires){
      heat.left=Math.min(heat.left,p.x-r-3.1)
      heat.right=Math.max(heat.right,p.x+r+3.1)
      heat.top=Math.min(heat.top,p.z-r-3.1)
      heat.bottom=Math.max(heat.bottom,p.z+r+3.1)
    }
  }
  nearFire(p){
    const h=this.heat
    return h.any&&p.x>h.left&&p.x<h.right&&p.z>h.top&&p.z<h.bottom
  }
  land(a){
    const p=a.p,roof=a.landing?.roof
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
    const y=Math.max(this.streetLevel(a),deckBelow(this,p))
    if(p.y>y)return
    p.y=y
    a.airborne=false
    a.landing=null
    if(a.v.y< -13.5){
      // Who loses the ground under their feet in a disaster is a victim of that.
      const {arena}=this
      blame(arena,arena.disasters?.upsets,()=>this.kill(a,a.v,0))
      return
    }
    a.recover=clamp(-a.v.y*.055,.27,1.26)
    a.v.multiplyScalar(.31).setY(0)
    a.dest=this.nearest(p)
  }
  move(a,dt,eye){
    const p=a.p
    if(a.recover>0)a.recover=Math.max(0,a.recover-dt)
    if(a.injury?.severity===3){suffer(this,a,dt);return}
    if(a.injury){
      recoverContact(this,a,dt)
      if(!a.injury||a.injury.duration-a.injury.remaining>=.2)a.reactionPose=null
    }
    a.cooldown-=dt
    a.wait-=dt
    if(a.panic>0&&!a.act)a.panic=Math.max(0,a.panic-dt)
    if(a.indoor&&!a.soldier){
      this.shelter(a,dt)
      if(a.indoor)return
    }
    if(a.airborne){
      a.v.y-=gravity*dt
      p.addScaledVector(a.v,dt)
      this.land(a)
      coast(a,dt)
      return
    }
    if(a.down>0)rise(this,a,dt)
    if(a.stay&&!a.injury&&a.down<=0&&stand(this,a,dt))return
    if(a.seated)a.seated=Math.max(0,a.seated-dt*3)
    if(a.injury?.pause>0||a.down>0)wish.set(0,0,0)
    else if(a.role==='civilian')evacuate(this,a,dt,wish)
    else respond(this,a,eye,dt,wish)
    if(this.pileCount){
      const bin=this.piles.get(tile(p.x,p.z))
      if(bin)skirtPile(a,wish,bin)
    }
    if(a.recover>.21)wish.multiplyScalar(.09)
    else if(a.injury)wish.multiplyScalar(a.injury.down?.38:.66)
    if(p.z<NATURE.bottom)hike(p,wish,a.id&1)
    propel(a,wish,dt)
    p.x+=a.v.x*dt
    p.y+=a.v.y*dt
    p.z+=a.v.z*dt
    this.constrain(a)
    p.y=this.support(a)
    if(a.evacuating)this.safeArrival(a)
    a.speed=Math.sqrt(a.v.x*a.v.x+a.v.z*a.v.z)
    if(a.aiming)heading.copy(a.aim).setY(0)
    else if(a.act&&(a.act!==MOOD.SHELTERING||a.spotLook))heading.subVectors(a.look,p).setY(0)
    else heading.copy(a.v)
    turnTo(a,heading,dt)
    stepOn(a,dt)
    if(a.aiming)nozzle(a)
  }
  settle(a,dt){
    a.deathAge=older(a.deathAge,dt)
    if(a.deathAge>=.24)a.fallPose=null
    // Fade pixel coverage, never bone lengths.
    a.coverage=clamp((GONE-a.deathAge)/(GONE-FADES),0,1)
    if(!a.airborne)a.deathGroundAge+=dt
    if(a.ragdoll){
      if(!a.settled)this.falls.step(a,dt)
      return
    }
    if(a.settled){
      if(!a.indoor||a.p.y<=this.support(a)+.04)return
      a.settled=false
      a.airborne=true
    }
    const {p,v}=a
    if(a.airborne){
      v.y-=gravity*dt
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
  // Residents wait behind their door until it is their turn to come out.
  release(){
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
  }
  // Ticks until the next decision. The display interpolates in between, so a
  // distant stride stays smooth. Crews, injured and falling people always
  // resolve on the fixed clock, including their line-of-sight rays.
  span(a,d){
    if(a.role!=='civilian'||a.airborne||a.indoor||a.injury||d<bands.near)return 1
    let period=d<bands.middle?2:d<bands.far||a.panic>0?3:6
    if(period===6&&d>bands.drawn&&this.undisturbed(a))period=12
    const span=period-(a.id+this.tick)%period
    return a.heardAt>0?Math.min(span,this.ticksUntil(a.heardAt)):span
  }
  // Far beyond the last one who is drawn, on a quiet pavement, and with no
  // vehicle of the emergency services or landing craft anywhere near.
  undisturbed(a){
    if(a.crossing||a.dodge||a.heardAt>0)return false
    const {rush}=this,{x,z}=a.p
    for(let i=0;i<rush.length;i++)if(sq(rush[i].p.x-x,rush[i].p.z-z)<RUSH*RUSH)return false
    return true
  }
  // Who may come along quickly in the next moment.
  hurry({response,landings}){
    const {rush}=this
    rush.length=0
    if(response)for(const u of response.units)if(!u.stopped&&u.hp>0)rush.push(u)
    if(landings)for(const o of landings)rush.push(o)
  }
  ticksUntil(time){
    return Math.max(1,Math.ceil((time-this.time)/this.dt-1e-6))
  }
  step(dt,eye,player){
    this.dt=dt
    this.time+=dt
    this.clock.now+=dt
    this.tick++
    this.eye.copy(eye)
    this.yielding=playerPath(this.path,eye,player,this.arena.craters)
    this.updatePiles()
    this.locateHeat()
    this.danger.step(dt)
    this.smoke.step()
    this.exodus.step()
    this.spots.step(eye)
    this.gates.step(eye)
    const detail=this.arena.detail??2
    if((this.refresh-=dt)<=0){
      this.refresh=detail===0?.146:.1
      refreshLoose(this)
    }
    this.road.update(this.arena.cars||NONE)
    this.hurry(this.arena)
    if(this.queue.length)this.release()
    this.deploy()
    this.sleep.step(eye)
    this.advance(dt,eye,reach[detail])
  }
  advance(dt,eye,{near,far,drawn}){
    bands.near=(near*.5)**2
    bands.middle=near**2
    bands.far=far**2
    bands.drawn=(drawn+20)**2
    const {people,tick,time}=this,seen=(drawn+8)**2
    let frightened=0,source
    watch(this.falls,tick)
    this.remains.step(tick)
    for(let i=people.length-1;i>=0;i--){
      const a=people[i]
      if(a.due>tick)continue
      if(a.dead){
        this.settle(a,dt)
        if(a.deathAge>=GONE)this.remove(i)
        continue
      }
      if(a.heardAt>0&&a.heardAt<=time){
        this.alarm(a,a.threat,!a.indirect)
        hesitate(this,a)
        source=a
        frightened++
      }
      const d=a.p.distanceToSquared(eye)
      if(a.transient<time&&d>48**2&&this.canRecycle(a)){
        if(d>seen||!inView(this.arena,a.p,a.p.y+1)){
          this.remove(i)
          continue
        }
        a.transient=time+1.5+a.trait
      }
      const span=this.span(a,d)
      a.due=tick+span
      if(!a.airborne){
        if(d<seen)captureWalk(a,span*dt)
        else if(a.motion)a.motion.span=0
      }
      this.move(a,a.pending,eye)
      a.mood=readMood(a,time)
      if(!a.dead)this.index(a)
      a.pending=0
    }
    if(frightened&&time>=this.nearestPanic){
      this.nearestPanic=time+1.6
      this.arena.emit?.('panic',source.p.clone(),frightened)
    }
  }
}
const bands={near:0,middle:0,far:0,drawn:0}

const FLOORS=1e6
function openNode(nodes,p){
  let best=null,d=Infinity
  for(const n of nodes){
    if(n.open?.length===0)continue
    // A corner on another floor is not close by.
    const dist=sq(n.p.x-p.x,n.p.z-p.z)+(Math.abs(n.p.y-p.y)>2?FLOORS:0)
    if(dist<d){best=n;d=dist}
  }
  return best
}
