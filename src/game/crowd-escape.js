import {vec,H} from './common.js'
import {cell,curbWalk} from './crowd-grid.js'
import {pavementBeyond} from './crowd-streets.js'
import {entrances} from './floor-plan.js'
import {crewHeight} from './crowd-person.js'
import {exposedRooms} from './interior.js'
import {outerSide,planExit,canWaitForDoor} from './evacuation.js'
import {interrupt,letGo,trip,startle} from './crowd-mood.js'
import {inView} from './spawn-sight.js'
import {refuge} from './crowd-routing.js'
import {underWay} from './crowd-motion.js'
import {hearIndoors} from './tenant-hit.js'

const danger={blast:55,collapse:71,impact:38,shatter:31,crumple:13,well:44,fire:22,shoot:23,
  auto:24,shotgun:27,pierce:24,enemyShot:21,rifle:24,cannon:38,tankShot:38,meteor:48,arrival:12,casualty:19,sawStart:14,bladeHit:8,
  creak:40,crushFront:58,facadeBurst:26,petrolBurn:46,petrolBlast:95,
  planeCrash:130,damBreak:150,treeFall:16,cableSnap:45,avalanche:110,quarryBlast:60,
  gasBurst:42,transformerBlow:24,steelGroan:34,steelBreak:20,trainDerail:46,chargeBlow:30,floorCave:30}
const empties={blast:true,collapse:true,shatter:true,impact:true,fire:true}
const sq=(x,z)=>x*x+z*z
const ahead=vec(),behind=vec()

export function alarm(crowd,a,source,relay=true){
  if(!a.panic && a.from&&!a.crossing){
    ahead.subVectors(a.dest.p,a.p)
    if(ahead.dot(behind.subVectors(source,a.p))>0)[a.dest,a.from]=[a.from,a.dest]
  }else if(!a.from&&!a.indoor)a.dest=refuge(crowd.nearest(a.p),a.p,source)
  if(a.partner&&a.down<=0)letGo(a)
  interrupt(a)
  a.threat.copy(source)
  crowd.exodus.face(a)
  a.panic=Math.max(a.panic,6+crowd.rng()*7)
  a.heardAt=0
  a.due=0
  a.warnUntil=relay?crowd.time+1.6:0
}

export function warn(crowd,a,source,delay,indirect){
  const when=crowd.time+delay
  if(a.heardAt&&a.heardAt<=when)return
  a.threat.copy(source)
  a.heardAt=when
  a.indirect=indirect
  a.due=Math.min(a.due,crowd.tick+crowd.ticksUntil(when))
}

// A pressure wave pushes over whoever stands just outside its lethal radius.
function shove(crowd,a,d2,wave){
  if(d2<wave*wave&&a.trait*17%1>Math.sqrt(d2)/wave)trip(crowd,a,1.3+a.trait*1.6)
}

function hear(crowd,p,limit,wave=0){
  let checked=false
  crowd.nearby(p,limit,a=>{
    // Workers behind the shelter of the quarry have heard the siren: they stay.
    // Whoever works on an apron runs like anybody else, see ramp-crew.js.
    if(a.role!=='civilian'&&a.role!=='ramp'||a.covered>crowd.time)return
    const d2=sq(a.p.x-p.x,a.p.z-p.z)+(a.p.y-p.y)**2*.23
    if(d2>=limit*limit)return
    if(a.panic){
      if(d2<a.p.distanceToSquared(a.threat))a.threat.copy(p)
      if(d2<45**2)startle(crowd,a)
      a.panic=Math.max(a.panic,4)
      if(a.act&&d2<30**2)interrupt(a)
      shove(crowd,a,d2,wave)
      return
    }
    if(a.heardAt&&a.heardAt<crowd.time+.17)return
    // Reuse a single visibility mask for the whole event. The delay
    // behind cover allows both sound and nearby witnesses to reach them.
    if(!checked){
      checked=true
      crowd.witness.update(crowd.arena.city.towers,p)
    }
    const hidden=crowd.witness.hidden(a.p.x-p.x,a.p.y+1.44-p.y,a.p.z-p.z,.18,.26,.18)
    if(!hidden)shove(crowd,a,d2,wave)
    const lag=.067+crowd.rng()*.135+Math.sqrt(d2)/330+(hidden?.52:0)
    crowd.warn(a,p,lag,false)
  })
}

// The door of a building on a shore from which it is closest to a street, with
// nothing in the way. Sides as in floor-plan.js: +z, +x, -z, -x.
const SIDES=[['z',1],['x',1],['z',-1],['x',-1]],BLOCKED=200,NO_STREET=400
function streetSide(b,solids){
  let best=SIDES[0],least=Infinity
  for(const {side,p,dir} of entrances(b)){
    const way=SIDES[side],line=pavementBeyond(b,...way),away=line===null?NO_STREET:Math.abs(line-b[way[0]])
    const x=p.x+dir.x*1.4,z=p.z+dir.z*1.4,far=line===null?4:away-(way[0]==='x'?b.w:b.d)*.5-1.4
    const cost=away+(solids.blocked(x,z,x+dir.x*far,z+dir.z*far,.4)?BLOCKED:0)
    if(cost<least){least=cost;best=way}
  }
  return best
}
// Where they go first after the door: the sidewalk in front of it, or a few
// steps into the yard of a large lot, and on to the closest corner from there.
function doorstep(block,b,p,place,side){
  if(!block?.shore)return (block?.[place]??b[place])+side*curbWalk
  return pavementBeyond(b,place,side)??p[place]+side*3
}

// Send a few residents to the street, at most every 14 seconds per building.
export function emptyLobby(crowd,tower,p,distance){
  if(crowd.time<(crowd.evacuation.get(tower)??0))return
  crowd.evacuation.set(tower,crowd.time+14)
  const n=Math.floor(3+crowd.rng()*(distance<100?5:3))
  const block=crowd.blocks.get(cell(tower.x,tower.z))
  // The narrow addresses along the waterfront share a party wall.
  // Route evacuees to an exterior door on their own side of the block.
  let place=tower.x!==block?.x?'x':tower.z!==block?.z?'z':crowd.rng()<.5?'x':'z'
  let side=Math.sign(tower[place]-block?.[place])||Math.sign(tower[place]-p[place])||1
  if(block?.shore)[place,side]=streetSide(tower,block.solids)
  for(let i=0;i<n;i++)crowd.schedule(tower,p,.28+i*.38+crowd.rng()*.31,{place,side})
}

function openings(tower,block,p){
  const holes=[]
  for(const row of tower.rows){
    if(!row.f||!row.scar)continue
    for(const t of row.tiles){
      if(!t.wall||t.alive||t.p.distanceToSquared(p)>=225)continue
      const axis=t.i===0||t.i===tower.nx-1?'x':'z'
      // A party wall is an exit only above the neighboring roof.
      if(!block?.shore&&(t.p[axis]-tower[axis])*(tower[axis]-block?.[axis])<0&&
        !block?.towers.some(b=>b!==tower&&b.rows.length&&b.top<t.p.y-H*.5))continue
      holes.push(t)
    }
  }
  return holes
}
function leapOut(crowd,tower,p){
  if(crowd.time<(crowd.windows.get(tower)??0))return
  const holes=openings(tower,crowd.blocks.get(cell(tower.x,tower.z)),p)
  if(!holes.length)return
  crowd.windows.set(tower,crowd.time+7.5)
  holes.sort((a,b)=>a.p.y-b.p.y)
  for(let i=0;i<Math.min(2,holes.length);i++)
    crowd.schedule(tower,p,.11+i*.32+crowd.rng()*.22,{hole:holes[i]})
}

export function event(crowd,kind,p,size=1,dir=null,obj=null){
  crowd.exodus.event(kind,p,obj)
  if(kind==='collapse'&&p)crowd.spectacle={p:p.clone(),until:crowd.time+5}
  // Where a crane comes down, dozens of members break in the same moment.
  const light=kind==='impact'&&size<5,minor=light||kind==='steelBreak'
  const radius=light?14:danger[kind]
  if(!radius||!p)return
  if(minor){
    if(crowd.time<crowd.nextMinor)return
    crowd.nextMinor=crowd.time+.12
  }
  crowd.sleep.rouse(p,radius+Math.min(18,size))
  crowd.army?.hear(kind,p)
  if(!minor)hearIndoors(crowd,kind,p,size)
  crowd.danger.event(kind,p,size,dir,obj)
  if(kind==='blast')crowd.smoke.blast(p,size)
  hear(crowd,p,radius+Math.min(18,size),kind==='blast'?size*1.7:0)
  if(minor||!empties[kind])return
  const range=kind==='collapse'?35:kind==='shatter'?6:14+size*.72
  for(const tower of crowd.arena.city.towers){
    if(!tower.rows.length)continue
    const distance=sq(Math.max(0,Math.abs(p.x-tower.x)-tower.w*.5),Math.max(0,Math.abs(p.z-tower.z)-tower.d*.5))
    if(distance>=range*range)continue
    crowd.occupants.alarm(tower,crowd.time)
    emptyLobby(crowd,tower,p,distance)
    if(kind==='shatter')leapOut(crowd,tower,p)
  }
}

export function schedule(crowd,tower,p,delay,entry){
  if(crowd.queue.length+crowd.people.length>=crowd.evacuationLimit){
    // Recycle distant evacuees before a fresh blast fills the same budget.
    // Ordinary walkers and responders keep their routes throughout the run.
    const i=crowd.people.findIndex(a=>a.transient&&a.transient<crowd.time+39&&
      crowd.canRecycle(a)&&a.p.distanceToSquared(crowd.eye)>123**2&&a.p.distanceToSquared(p)>97**2&&
      !inView(crowd.arena,a.p,a.p.y+1))
    if(i<0)return
    crowd.remove(i)
  }
  const job={at:crowd.time+delay,source:p.clone(),tower,offset:(crowd.rng()-.5)*1.1,floor:0,...entry}
  if(job.hole){
    const {place,side}=outerSide(tower,job.hole)
    job.place=place
    job.side=side
    job.floor=Math.floor((job.hole.p.y-tower.base)/H)
    job.velocity=vec(0,1.84+crowd.rng(),0)
    job.velocity[place]=side*(2.05+crowd.rng()*1.34)
    job.velocity[place==='x'?'z':'x']=crowd.rng()*2-1
    // An unsafe opening stays available to uncover(), which routes its
    // residents toward cover inside the surviving floor instead.
    if(!planExit(crowd,job))return
  }
  if(!crowd.occupants.reserve(job,crowd.time))return
  crowd.queue.push(job)
  return job
}

// Returns true when this resident goes back to waiting behind a blocked door.
function turnBack(crowd,job,exit,blocked){
  const {hole,tower:b,resident}=job
  if(blocked&&(job.retries??0)<8&&canWaitForDoor(job)){
    job.retries=(job.retries??0)+1
    job.retryAt=crowd.time+.25*job.retries
    crowd.occupants.status(resident,'waiting')
    crowd.queue.push(job)
    return true
  }
  resident.trip=null
  if(blocked){
    const missing=resident.detached||job.row!==b.rows[job.floor]
    crowd.occupants.status(resident,missing?'displaced':'sheltered')
  }
  // Traffic or falling debris can spoil a viable landing between
  // the initial hit and takeoff. Keep this person inside if possible.
  if(!exit&&hole&&job.row===b.rows[job.floor]&&
    b.rows[job.floor-1]?.tiles[hole.i*b.nz+hole.j]?.alive&&
    crowd.indoors<16&&crowd.people.length<crowd.evacuationLimit){
    crowd.takeCover(b,job.floor,job.room,resident,crowd.occupants.house(b).alarm)
  }
  return false
}

export function escape(crowd,job){
  if(job.cancelled)return
  const {hole,source,tower:b}=job
  const exit=planExit(crowd,job)
  const blocked=!exit||crowd.people.length>=crowd.maxPeople
  if(job.resident&&turnBack(crowd,job,exit,blocked)||blocked)return
  const {p,place,side}=exit
  const a=crowd.add(p)
  a.evacuating=b
  if(job.resident){
    a.resident=job.resident
    crowd.occupants.status(a.resident,'active')
  }
  if(job.style)a.style=job.style
  crowd.alarm(a,source)
  a.face.set(0,0,0)
  a.face[place]=side
  a.exit=p.clone()
  a.exitAxis=place
  const block=crowd.blocks.get(cell(b.x,b.z))
  a.exit[place]=doorstep(block,b,p,place,side)
  if(crowd.buried(a.exit))a.exit=null
  // They come out of the door at a run.
  underWay(a,2.4)
  a.transient=crowd.time+32+crowd.rng()*20
  if(hole){
    a.airborne=true
    a.landing=exit.land
    a.v.copy(job.velocity)
    a.exit=null
  }
  return a
}

export function takeCover(crowd,b,f,bay,resident,alarm){
  const pose=crowd.occupants.locate(resident,bay,crowd.time,alarm,f)
  if(pose.visibility<.56)return false
  if(resident.trip)resident.trip.cancelled=true
  resident.trip=null
  crowd.occupants.status(resident,'active')
  const a=crowd.add(pose.p.clone())
  a.resident=resident
  a.evacuating=b
  a.style=pose.style
  a.phase=pose.phase
  a.face.copy(pose.face)
  a.indoor=b
  crowd.indoors++
  crowd.alarm(a,bay.p)
  a.cover=vec(b.x+Math.sin(resident.seed)*1.6,b.base+H*f,b.z+Math.cos(resident.seed)*1.6)
  a.transient=crowd.time+10+resident.seed
  return true
}

const before=(a,b)=>a.priority<b.priority||a.priority===b.priority&&
  (a.d2<b.d2||a.d2===b.d2&&a.resident.seed<b.resident.seed)

// Keep only a few candidates, independent of the order tiles fractured.
// Direct exposure comes first, then unsupported bays and nearby rooms.
function rankExposed(crowd,b,block,broken,limit){
  const blast=crowd.arena.openingImpact
  const origin=blast?.p??vec()
  if(!blast){
    for(const tile of broken)origin.add(tile.p)
    origin.multiplyScalar(1/broken.length)
  }
  const picks=[]
  for(const t of exposedRooms(b,broken)){
    const f=Math.floor((t.p.y-b.base)/H)
    if(!block.levels[f]||crowd.time-block.alarm>f*.14+5.25)continue
    const unsupported=f>0&&!b.rows[f-1]?.tiles[t.i*b.nz+t.j]?.alive
    for(const bay of block.levels[f]){
      if(bay.tile!==t)continue
      for(const resident of bay.people){
        if(resident.away||resident.trip?.hole)continue
        const pose=crowd.occupants.locate(resident,bay,crowd.time,block.alarm,f)
        if(pose.visibility<.56)continue
        const d2=sq(pose.p.x-origin.x,pose.p.z-origin.z)+(pose.p.y+crewHeight(resident)-origin.y)**2
        const pick={f,bay,resident,d2,priority:blast&&d2<blast.radius**2?0:unsupported?1:2}
        let i=0
        while(i<picks.length&&!before(pick,picks[i]))i++
        if(i>=limit||picks.some(p=>p.resident===resident))continue
        picks.splice(i,0,pick)
        if(picks.length>limit)picks.pop()
      }
    }
  }
  return picks
}

// Transfer people on a newly exposed floor to the existing simulation.
// They share the street crowd's hit grid, evacuation and physics budgets.
export function uncover(crowd,b,broken){
  const block=crowd.occupants.house(b)
  if(!block)return
  crowd.occupants.alarm(b,crowd.time)
  const limit=Math.min(5,16-crowd.indoors,crowd.evacuationLimit-crowd.people.length-crowd.queue.length)
  if(!broken.length)return
  if(limit>0)for(const {f,bay,resident} of rankExposed(crowd,b,block,broken,limit)){
    crowd.takeCover(b,f,bay,resident,block.alarm)
  }
  crowd.occupants.lostSupports(block,broken,crowd.time)
}
