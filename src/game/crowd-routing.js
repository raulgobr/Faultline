import {vec,quat,ID,clamp,PITCH,seeded} from './common.js'
import {signalPhase} from './traffic.js'
import {NORTH,northGrid} from './world.js'
import {inCountry,onShores,shoreCurb} from './crowd-streets.js'
import {heightAt} from './terrain.js'
import {above} from './terrain-contact.js'

const sq=(x,z)=>x*x+z*z
export function curbDistance(x,z){
  if(onShores(x,z))return shoreCurb(x,z)
  if(z>northGrid.bottom*PITCH+7.5&&z<NORTH.bottom&&x>NORTH.left&&x<NORTH.right){
    return Math.abs(x-PITCH)-7.5
  }
  return Math.min(Math.abs(x-PITCH*Math.round(x/PITCH)),Math.abs(z-PITCH*Math.round(z/PITCH)))-7.1
}
export function pavement(x,z,field){
  if(field?.list?.length){
    const y=field.heightAt(x,z)
    if(y!=null)return y
  }
  if(inCountry(x,z))return heightAt(x,z)
  if(curbDistance(x,z)<=0)return .02
  return Math.max(.22,field?.floors&&onShores(x,z)?field.floors.at(x,z):0)
}

// Does the way from one corner to the next lead across a street? On the island
// every pavement goes around a block, and only crossings leave it.
export const crosses=(from,to)=>from.over?from.over.includes(to):from.block!==to.block

// The quay continues through several street grid lines with no road
// underneath. Each boardwalk meets a real crosswalk beside Bridge Avenue.
export function quayLoops(nodes){
  const paths=[]
  const join=(a,b)=>{a.links.push(b);b.links.push(a)}
  const street=northGrid.bottom*PITCH,curb=10.74
  for(const sign of [-1,1]){
    const edge=PITCH+sign*curb,end=sign<0?NORTH.left+5:NORTH.right-5
    const corner=nodes.find(a=>Math.abs(a.p.x-edge)<.01&&Math.abs(a.p.z-street+curb)<.01)
    if(!corner)continue
    const x=corner.p.x
    const block={north:true,quay:true,corners:[],towers:[]}
    const add=(x,z)=>{
      const n={p:vec(x,.22,z),sx:undefined,sz:undefined,block,links:[],over:null,rest:null}
      block.corners.push(n)
      nodes.push(n)
      return n
    }
    const gate=add(x,street+curb)
    join(corner,gate)
    const path=[]
    for(const z of [NORTH.bottom-11.65,NORTH.bottom-4.1]){
      for(let i=0;i<=6;i++){
        const frac=(z<NORTH.bottom-8?i:6-i)/6
        path.push(add(x+(end-x)*frac,z))
      }
    }
    join(gate,path[0])
    for(let i=0;i<path.length;i++){
      const a=path[i],b=path[(i+1)%path.length]
      join(a,b)
      if(a.p.z===b.p.z)paths.push([a,b])
    }
  }
  return paths
}

// Sample once per simulation tick. Flight, a roof or a concealed player
// should never part a crowd on the sidewalk below.
export function playerPath(path,eye,player,field){
  if(!player?.grounded||player.flying||player.vanished||!player.velocity||
    Math.abs(eye.y-1.67-pavement(eye.x,eye.z,field))>.46)return false
  const {x,z}=player.velocity
  const speed=Math.hypot(x,z)
  path.x=eye.x;path.z=eye.z
  path.y=eye.y-1.67
  path.speed=speed
  path.fx=speed?x/speed:0
  path.fz=speed?z/speed:0
  path.range=1.25+(speed+5.8)*.68
  return true
}

const aside=vec()
// Returns true for somebody who has to jump aside.
export function yieldToPlayer(crowd,path,a,wish){
  const dx=a.p.x-path.x,dz=a.p.z-path.z
  if(Math.abs(dx)>path.range||Math.abs(dz)>path.range||Math.abs(a.p.y-path.y)>1.65)return
  let {speed,fx,fz}=path
  if(speed<.35){
    // A walker approaching a stationary player can still pass on one side.
    const pace=Math.hypot(wish.x,wish.z)
    if(pace<.1)return
    fx=-wish.x/pace;fz=-wish.z/pace
    speed=0
  }
  const along=dx*fx+dz*fz,side=dx*fz-dz*fx
  const closing=speed-a.v.x*fx-a.v.z*fz
  if(along<-.36||along>Math.max(1.05,closing*.68)||Math.abs(side)>1.95)return
  const t=clamp(along/Math.max(.15,closing),0,.68)
  const cross=wish.x*fz-wish.z*fx
  const predicted=side+cross*t
  if(Math.abs(predicted)>1.04&&Math.abs(side)>.84&&predicted*side>0)return
  // Keep the side already chosen as the gap opens. Check both shoulders
  // on a direct approach so a sidestep doesn't lead into the road.
  let sign=Math.abs(side)>.12?Math.sign(side):Math.abs(predicted)>.24?Math.sign(predicted):a.lane>0?1:-1
  if(Math.abs(side)<.22){
    for(let i=0;i<2;i++,sign=-sign){
      aside.set(a.p.x+fz*sign,a.p.y,a.p.z-fx*sign)
      if((above(a.p)<.2||pavement(aside.x,aside.z)>.2)&&!crowd.occupied(aside,.31))break
      if(i===1){wish.multiplyScalar(.22);return true}
    }
  }
  const steer=clamp((1.09-side*sign)/Math.max(.19,t-.12),0,3.8)
  const change=sign*Math.max(0,steer-cross*sign)
  wish.x+=fz*change
  wish.z-=fx*change
  return true
}

// Turn an approach into a tangent before reaching the rim. A pedestrian
// already caught inside climbs out on foot instead of being teleported.
export function skirtCrater(person,wish,cut){
  const x=person.p.x-cut.x,z=person.p.z-cut.z
  const radius=cut.rx
  const d=Math.hypot(x,z),gap=d-radius
  if(gap>3.5)return
  const speed=Math.hypot(wish.x,wish.z)
  let nx,nz
  if(d>.15){nx=x/d;nz=z/d}
  else if(speed>.1){nx=wish.x/speed;nz=wish.z/speed}
  else {nx=person.face.x;nz=person.face.z}
  const normal=wish.x*nx+wish.z*nz
  if(gap<-.35){
    const walk=Math.max(1.05,Math.min(speed,2.4))
    wish.x=nx*walk+wish.x*.2
    wish.z=nz*walk+wish.z*.2
    return
  }
  if(normal>=0||speed<.02)return
  const side=wish.z*nx-wish.x*nz
  const sign=Math.abs(side)>.08?Math.sign(side):person.lane>0?1:-1
  const f=clamp((3.5-gap)/2.78,0,1)
  const tangent=(sign*speed-side)*f
  const push=(Math.max(0,normal,.4-gap)-normal)*f
  wish.x+=nx*push-nz*tangent
  wish.z+=nz*push+nx*tangent
}

// Keep the original walkers, including their outfits and routes. Populate
// all four sides of each block on an independent stream, leaving room
// between people and the long benches and shelters beside the curb.
const edges=[[0,2],[1,3],[0,1],[2,3]]
export function fillSidewalks(crowd,north=false){
  const rng=seeded(north?92093:281447)
  for(const block of crowd.blocks.values()){
    if(block.shore||!!block.north!==north)continue
    const corners=block.corners
    const shift=rng()*4|0
    for(let i=0;i<4;i++){
      const [u,v]=edges[(i+shift)%4]
      for(let j=0;j<block.walkers;j++){
        const reverse=rng()<.5
        const from=corners[reverse?v:u],dest=corners[reverse?u:v]
        const pos=vec()
        for(let attempt=0;attempt<14;attempt++){
          const t=attempt?.06+rng()*.88:(j+.26+.48*rng())/block.walkers
          pos.lerpVectors(corners[u].p,corners[v].p,t)
          if(!crowd.occupied(pos,1.14))break
        }
        const a=crowd.add(pos,'civilian',null,rng)
        a.from=from
        a.dest=dest
        a.face.subVectors(dest.p,pos).normalize()
      }
    }
  }
}

// Only run the look-ahead at junctions. Visit an intersection once and
// retain its first hop, including paths that initially face the disturbance.
const queue=[]
let visit=0
// Below a falling building, distance counts from the line it falls along.
// Every corner on the way that smoke can be seen from adds to the cost, so
// people turn off at the first corner instead of running on in full view.
const IN_VIEW=22
export function escapeTurn(start,threat,previous,strip=null,smoke=null,back=8){
  start.mark=++visit
  start.depth=start.seen=0
  queue.length=0
  queue.push(start)
  let best=-Infinity, choice, fallback
  for(let i=0;i<queue.length&&i<56;i++){
    const node=queue[i]
    if(node.depth>=5)continue
    for(const next of node.open||node.links){
      if(next.mark===visit)continue
      next.mark=visit
      next.depth=node.depth+1
      next.first=node===start?next:node.first
      next.seen=node.seen+(smoke?smoke.exposure(next):0)
      queue.push(next)
      const options=(next.open||next.links).length
      fallback??=next.first
      // Score a narrow corridor by where it leads, not by an intermediate
      // bend which may turn out to face another heap next block.
      if(options===2&&next.depth<5)continue
      const dist=strip?strip.clearOf(next.p):Math.sqrt(sq(next.p.x-threat.x,next.p.z-threat.z))
      const score=dist-3*next.depth+(options<2?-48:2*options)-(next.first===previous?back:0)-IN_VIEW*next.seen
      if(score>best){best=score;choice=next.first}
    }
  }
  queue.length=0
  return choice||fallback
}

// Where somebody without a route runs first: the nearest corner or one that
// it leads to, on the side away from the danger. `not` could not be reached.
export function refuge(near,p,source,not=null){
  let best=near,most=-Infinity
  const consider=n=>{
    const worth=.5*Math.sqrt(sq(n.p.x-source.x,n.p.z-source.z))-Math.sqrt(sq(n.p.x-p.x,n.p.z-p.z))
    if(n!==not&&worth>most){most=worth;best=n}
  }
  consider(near)
  for(const n of near.open||near.links)consider(n)
  return best
}

// Emergency vehicles brake for everyone on foot. Without a gap in the stream
// of walkers they would never get past a busy crosswalk, so nobody steps out
// in front of one, and whoever is on the road already hurries.
const SIREN=45,HURRY=3.6
function sirenComing(units,from,to,along,across){
  const mid=(from[along]+to[along])*.5,line=from[across]
  for(const {route,stopped,hp,p,q} of units){
    if(!route||stopped||hp<=0||route.waiting>6||Math.abs(p[along]-mid)>7.5)continue
    const ahead=(line-p[across])*(across==='x'?-2*q.y*q.w:2*q.y*q.y-1)
    if(ahead>-3&&ahead<SIREN)return true
  }
  return false
}
// Only start across when all conflicting lanes are red and there is time
// left to clear the opposite curb. A committed walker keeps moving even
// if traffic delays the crossing until the next phase.
export function approachCrossing(a,time,wish,speed,units=null){
  const from=a.from.p, to=a.dest.p
  const x=from.x!==to.x, along=x?'x':'z', across=x?'z':'x'
  const sign=Math.sign(to[along]-from[along])
  const progress=(a.p[along]-(from[along]+to[along])*.5)*sign
  if(progress>7.48)return speed
  const line=from[across]
  const curb=line-Math.round(line/PITCH)*PITCH
  const center=line-Math.sign(curb)*1.69+a.lane
  wish[across]=(center-a.p[across])*2.4
  const siren=!!units?.length&&sirenComing(units,from,to,along,across)
  const pace=Math.max(speed,siren?HURRY:1.73)
  if(!a.crossing){
    const phase=signalPhase(time,x?0:1,from.x,from.z)
    // At a busy curb, the queue can push the second row a full metre
    // behind the first. Use its own time to the far side for the check.
    if(progress> -7.24||!siren&&(a.panic||progress>=-9.85&&phase>=9.8&&phase+(7.6-progress)/pace<21.48)){
      a.crossing=true
    }else{
      const room=-7.94-progress
      wish[along]=sign*Math.max(0,room)
      a.signalWait=room<.63
      if(a.signalWait)return Math.min(speed,Math.sqrt(Math.max(0,room)*4)+Math.abs(wish[across])*.6)
      return speed
    }
  }
  return pace
}

const center=vec(), turn=quat(), axes=[vec(),vec(),vec()]
const unit=[vec(1,0,0),vec(0,1,0),vec(0,0,1)]
// Project each settled hull onto its dominant horizontal axis. A fallen
// mast is a long, narrow obstacle even if its own body origin is far away.
export function insertFallen(item,insert,pool,used){
  // One box covers a car or a tank. Only aircraft have a boom sticking out.
  const solid=item.vehicle||item.wrecked,hulls=solid&&item.kind!=='helicopter'?null:item.hulls
  for(let i=0;i<(hulls?.length||1);i++){
    const h=hulls?.[i], s=h?.s||item.s
    turn.copy(item.q||ID)
    center.copy(item.p)
    if(h){
      center.add(axes[0].copy(h.p).applyQuaternion(turn))
      turn.multiply(h.q||ID)
    }
    let vertical=0, best=0, ax=1, az=0
    for(let j=0;j<3;j++){
      const d=axes[j].copy(unit[j]).applyQuaternion(turn).multiplyScalar(s.getComponent(j)*.5)
      vertical+=Math.abs(d.y)
      const span=sq(d.x,d.z)
      if(span>best){best=span;ax=d.x;az=d.z}
    }
    // A solid slab on a crater floor can be below street level. Its actual
    // vertical span is checked against the pedestrian in the local bin.
    if(best<.025||(item.rubble?vertical<.135:center.y-vertical>1.55||center.y+vertical<.08))continue
    const inv=1/Math.sqrt(best)
    ax*=inv
    az*=inv
    let length=0,width=0
    for(const d of axes){
      length+=Math.abs(d.x*ax+d.z*az)
      width+=Math.abs(d.z*ax-d.x*az)
    }
    const entry=pool[used++]??={p:vec(),obstacle:true}
    entry.p.copy(center)
    entry.lo=center.y-vertical
    entry.hi=center.y+vertical
    entry.piece=item.rubble||solid?item:null
    entry.ax=ax
    entry.az=az
    entry.length=length+.39
    entry.width=width+.39
    insert(center,entry.length+entry.width+2,entry)
  }
  return used
}

// Do not steer or constrain against a stale footprint between grid updates.
export function blocksWalker(entry,p,arena){
  const obj=entry.piece
  return !obj||entry.hi>p.y+.24&&entry.lo<p.y+1.66&&obj!==arena.held&&
    arena.active?.has(obj)&&(obj.resting||obj.speedBefore<.45)
}

// How far somebody stands inside the outline, which has a shoulder's width of
// margin around the solid.
export function fallenDepth({p:c,ax,az,width,length},p){
  const x=p.x-c.x,z=p.z-c.z
  return Math.min(length-Math.abs(x*ax+z*az),width-Math.abs(z*ax-x*az))
}

// Steering handles approach. Keep the final few centimetres of a stride
// outside the obstacle even when a far-away walker updates only at 10 Hz.
export function clearFallen(entry,a){
  const {ax,az,width,length}=entry,{p,v}=a
  const x=p.x-entry.p.x,z=p.z-entry.p.z
  const end=x*ax+z*az,side=z*ax-x*az
  const along=length-.065-Math.abs(end),across=width-.065-Math.abs(side)
  if(along<=0||across<=0)return
  const sign=Math.sign(along<across?end:side)||1
  const nx=(along<across?ax:-az)*sign,nz=(along<across?az:ax)*sign
  const move=Math.min(.18,along,across)
  p.x+=move*nx
  p.z+=move*nz
  const inward=Math.min(0,nx*v.x+nz*v.z)
  v.x-=nx*inward
  v.z-=nz*inward
}

export function avoidFallen(entry,p,wish){
  const {ax,az,width,length}=entry
  const x=p.x-entry.p.x,z=p.z-entry.p.z
  const along=x*ax+z*az, across=z*ax-x*az
  const gap=Math.abs(across)-width,end=Math.abs(along)-length
  if(entry.piece){
    // Approach the nearest face of the solid box. Round the corners by
    // following the normal from the nearest point to the walker. Keep the
    // chosen turn through a head-on encounter instead of braking in place.
    if(Math.max(gap,end)>1.2)return
    const u=Math.sign(along)*Math.max(0,end+.39)
    const v=Math.sign(across)*Math.max(0,gap+.39)
    const dist=Math.hypot(u,v)
    if(dist<1e-5)return
    const nx=(u*ax-v*az)/dist,nz=(u*az+v*ax)/dist
    const inward=-(nx*wish.x+nz*wish.z)
    if(inward<=0)return
    const bend=inward*clamp((1.42-dist)/.84,0,1)
    const tangent=nx*wish.z-nz*wish.x
    const side=Math.sign(x*wish.z-z*wish.x)||Math.sign(tangent)||1
    wish.x+=nx*bend-nz*side*bend
    wish.z+=nz*bend+nx*side*bend
    return
  }
  if(end>.51||gap>1.75)return
  const side=Math.sign(across)||1
  const normal=wish.z*ax-wish.x*az, parallel=wish.x*ax+wish.z*az
  if(end>.02){
    // At the end cap let them round the corner before resuming the
    // original heading. This also handles a head-on approach to a shaft.
    if(gap<.43&&parallel*along<0){
      const brake=-parallel*clamp((.51-end)*2.5,0,1)
      const edge=Math.abs(normal)<.32?side*Math.abs(brake):0
      wish.x+=ax*brake-az*edge
      wish.z+=az*brake+ax*edge
    }
    return
  }
  if(gap<0||normal*side<0){
    const steer=clamp((1.75-gap)/1.55,0,1)
    const direction=Math.sign(along)||Math.sign(parallel)||1
    const tangent=(direction*Math.hypot(normal,parallel)-parallel)*steer
    const push=-normal*steer+side*Math.max(0,.19-gap)*6
    wish.x+=ax*tangent-az*push
    wish.z+=az*tangent+ax*push
  }
}

export function overlaps(item,x,z,radius){
  const dx=x-item.p.x,dz=z-item.p.z
  if(item.obstacle){
    return Math.abs(dx*item.ax+dz*item.az)<item.length+radius&&
      Math.abs(dz*item.ax-dx*item.az)<item.width+radius
  }
  if(!item.s||item.active&&!item.vehicle&&!item.military)return false
  const q=item.q||ID,c=1-2*q.y*q.y,s=2*q.w*q.y
  return Math.abs(dx*c-dz*s)<item.s.x*.5+radius&&Math.abs(dx*s+dz*c)<item.s.z*.5+radius
}
