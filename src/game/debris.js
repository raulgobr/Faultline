import {H,vec,ID,UP,MAT,clamp,toVec} from './common.js'
import {groundAt,onLand,WATER} from './world.js'
import {gravity,halfExtent} from './physics.js'
import {fracture,pointVelocity,fragments} from './structure.js'
import {debrisParts,wreckage} from './wreckage.js'
import {crushGroup} from './crush.js'
import {retireRubble} from './masonry.js'
import {shedRoof} from './roof-support.js'
import {deposit,catchRoof} from './ruins.js'
import {layDown} from './spoil.js'
import {abandon} from './front.js'
import {weigh} from './block.js'
import {remember} from './score.js'

// Loose masonry with its own rigid body. Everything here has already left a
// building. What is still attached to one belongs to collapse.js.
export const MAX_RUBBLE=195

// Keep the event audible to the crowd. The visible spray depends on the
// perimeter and the material actually exposed by the fracture.
export function breakMix(tiles,b){
  let outside=0
  for(const tile of tiles)if(tile.wall)outside++
  const cladding=b.residential?.28:b.style===2||b.style===4?.42:.92
  return {glazing:cladding*Math.sqrt(outside/Math.max(1,tiles.length)),brick:b.residential}
}

// Carry disconnected islands as local slabs in the existing rigid-body
// budget. The same sampler used by a major crash assigns their volume
// to a bounded number of pieces, preserving the holes in the parent.
export function dropIslands(arena,b,islands,chain,span=null){
  // Isolated single bays already enter the ordinary plate debris path.
  // Only multi-bay assemblies need dedicated section bodies.
  if(!islands.some(g=>g.length>1))return 0
  const source=span||{tower:b,center:vec(),p:vec(),q:ID,chain}
  const count=islands.reduce((n,group)=>n+group.length,0)
  const batches=islands.slice(0,4)
  // At most four load groups (12 dynamic slabs) per fracture.
  for(let i=4;i<islands.length;i++)batches[i%4].push(...islands[i])
  for(let i=0;i<batches.length;i++){
    const group={tiles:batches[i],roof:[]}
    for(const obj of crushGroup(source,group,i)){
      const v=span?pointVelocity(span,obj.p):vec()
      obj.crushed=true
      obj.spawned=arena.time
      obj.armAt=arena.time+.026
      const drop=Math.max(0,obj.p.y-arena.streetHeight(obj.p))
      obj.breakAt=arena.time+(v.y+Math.sqrt(v.y*v.y+2*gravity*drop))/gravity+.4
      arena.addRubble(obj,v,false)
      if(span)obj.body.setAngvel(span.axis.clone().multiplyScalar(span.spin),true)
    }
  }
  return count
}

// Pieces of one building land close together and within moments of each other.
// Their pressure fronts merge into one push, set by the mass that came down.
// Without this every chunk throws the same cars a little higher.
const wholeBlock=2500
export function thud(arena,at,reach,closing,mass){
  if(arena.time<(arena.thudAt??-1))return
  arena.thudAt=arena.time+.4
  arena.shock(at.clone(),reach,clamp(closing/34,.14,.5)*clamp(Math.cbrt(mass/wholeBlock),.4,1))
}

export function crash(arena,s,p,neighbor,normal=null,closing=null,carrier=0,sharedImpact=false){
  const idx = arena.falling.indexOf(s)
  if (idx<0) return
  arena.falling.splice(idx,1)
  // The bays it was crushing are let go and leave as rubble of their own.
  abandon(arena,s,true)
  if(s.stale)weigh(s)
  arena.physics.remove(s)
  const face = normal || p.clone().sub(s.p).normalize()
  const velocity = pointVelocity(s,p)
  const approach = Math.max(0,-velocity.dot(face))
  const speed = closing??(normal ? Math.max(0,approach,velocity.length()*.58) : 6)
  // Material crushed immediately at ground contact is no longer airborne.
  const pressed=Math.min(s.materialVolume*.24,s.s.x*s.s.z*.14)
  const pile=neighbor?.kind==='ruin'?neighbor:null
  const airborne=normal&&(p.y<groundAt(p.x,p.z)+.62||pile)&&pressed>=1&&deposit(arena,p,pressed,s.tower,pile,s.chain)
    ?1-pressed/s.materialVolume:1
  if(pile)neighbor=pile.elevated?pile.support.building:null
  const reach = clamp(6+speed*.7+Math.sqrt(s.layers.length)*1.6,10,27)
  // Two moving spans share a single pressure front at their common
  // contact. Each still produces its own fragments and carries its load.
  if(!sharedImpact){
    const layers=s.layers.length+(neighbor?.kind==='falling'?neighbor.layers.length:0)
    const radius=clamp(6+speed*.7+Math.sqrt(layers)*1.6,10,27)
    arena.emit('impact',p.clone(),radius,face,s)
    arena.emit(p.y<=WATER+.01&&!onLand(p.x,p.z)?'splash':'dust',p.clone(),radius,face)
    thud(arena,p,radius*1.12,speed,s.materialMass||s.liveVolume||1)
  }
  arena.emit('shatter',p.clone(),8,face,breakMix(s.layers.flatMap(r=>r.tiles.filter(t=>t.alive)),s.tower))
  if (neighbor?.kind==='falling') {
    // Crush both leading edges towards their common translation. Equal
    // downward velocities carry through a side impact without a rebound.
    const a=s.materialMass||s.liveVolume||1,b=neighbor.materialMass||neighbor.liveVolume||1
    carrier=(a*velocity.dot(face)+b*pointVelocity(neighbor,p).dot(face))/(a+b)
    arena.crash(neighbor,p,null,face.clone().negate(),speed,-carrier,true)
  } else if (neighbor) {
    // Impact loads enter the contacted wall, or the roof when an upper
    // block pancakes. A heavy lateral strike can take out a second tower.
    const radius = neighbor===s.tower ? reach*.52 : reach*.79
    const center = p.clone().addScaledVector(face,-radius*.38)
    const tiles = fracture(neighbor,center,radius)
    if (tiles.length) arena.wound(neighbor,tiles,p,'impact',s.chain)
  }
  let receiver=neighbor?.kind==='tower'&&face.y>.45?neighbor:null
  for (const [index,group] of fragments(s).entries()) {
    arena.fx?.breakSurface?.(group,pointVelocity(s,group.p))
    for (const obj of crushGroup(s,group,index)) {
      obj.masonry.volume*=airborne
      if(receiver){
        catchRoof(arena,receiver,p,reach,obj.masonry)
        receiver=null
      }
      const v=pointVelocity(s,obj.p)
      const force=Math.max(0,1-p.distanceTo(obj.p)/reach)
      // Crush out the closing component near the impact and retain the
      // motion of the far end. Pulverisation consumes the impact energy.
      v.addScaledVector(face,Math.max(0,carrier-v.dot(face))*force*.87)
      v.multiplyScalar(.84-force*.23).add(arena.scatter(.83+force*1.52))
      v.y=Math.min(v.y,1.15)
      obj.crushed=true
      obj.spawned=arena.time
      obj.armAt=arena.time+.026
      const flight=(v.y+Math.sqrt(v.y*v.y+2*gravity*Math.max(0,obj.p.y-arena.streetHeight(obj.p))))/gravity
      obj.breakAt=arena.time+flight+arena.range(.2,.7)
      arena.addRubble(obj,v,false)
      obj.body.setAngvel(arena.scatter(.67+force*1.9).addScaledVector(s.axis,s.spin),true)
    }
  }
  shedRoof(arena,s.tower,s.crown,s,s.chain)
}

export function split(arena,obj,point=null,normal=UP){
  if (!obj.body && obj.collider) arena.activate(obj)
  if (!obj.body) return
  const p = obj.p, velocity = toVec(obj.body.linvel()), omega = toVec(obj.body.angvel())
  const at = point || p, face = normal || UP
  const panels = obj.parts.filter(part=>!part.detail&&!part.roofUnit)
  const casing=obj.parts.find(a=>a.roofUnit&&a.mat===MAT.LOUVER)
  const count = Math.min(obj.crushed?2:4,panels.length+(casing?1:0))
  const impulse = clamp((obj.speedBefore || velocity.length())*.28,1.8,9)
  arena.remove(obj)
  arena.emit('dust',at.clone(),3+impulse,face)
  if (impulse>4) arena.emit('shatter',at.clone(),impulse,face,{glazing:panels.some(a=>a.mat===MAT.GLASS)?.52:0})
  const debris=obj.crushed ? {
    kind:'rubble',active:true,rubble:true,crushed:true,p:p.clone(),q:obj.q.clone(),
    s:vec(obj.s.x*.81,obj.parts[0].s.y,obj.s.z*.81),
    parts:[{...obj.parts[0],p:vec(),s:obj.parts[0].s.clone().multiplyScalar(.79)}],
    fractureParts:obj.fractureParts.map(a=>({...a,p:a.p.clone().sub(obj.parts[0].p).multiplyScalar(.72)}))
  } : wreckage(p.clone(),arena.random)
  debris.originTower=obj.originTower??obj.masonry?.tower
  debris.chain=obj.chain
  if(obj.masonry){
    // Some contacts occur while the section is still too young to split.
    // Recover a settled lower face here. An airborne break instead passes
    // its load on to the physical wreckage until that reaches the street.
    const bottom=p.clone()
    bottom.y-=halfExtent(obj.s,obj.q,UP)
    const land=point && point.y<groundAt(point.x,point.z)+.62 ? point : bottom
    const {volume,tower}=obj.masonry
    if(!deposit(arena,land,volume,tower,null,obj.chain))debris.masonry=obj.masonry
  }
  const residual=velocity.clone().multiplyScalar(.73).addScaledVector(face,impulse*(obj.crushed?.14:.36))
  arena.addRubble(debris,residual,!obj.crushed)
  if(obj.crushed)debris.body.setAngvel(omega.clone().multiplyScalar(.58),true)
  for (let i=0;i<count;i++) {
    const part = i===0&&casing?casing:obj.crushed ? panels[(i+(casing?0:1))%panels.length] :
      panels[Math.floor((i+arena.random())*panels.length/count)]
    const arm = part.p.clone().applyQuaternion(obj.q)
    const pos = arm.clone().add(p)
    pos.y = Math.max(arena.streetHeight(pos)+.44,pos.y)
    const q = obj.q.clone().multiply(part.q)
    const speed = vec().crossVectors(omega,arm).add(velocity).multiplyScalar(.78)
    speed.add(arena.scatter(arena.range(.4,impulse))).addScaledVector(face,impulse*.36)
    if(part===casing){
      // The compressor tears off its supporting plate as one machine,
      // including the fan and cover, within the same fragment budget.
      const inv=q.clone().invert().multiply(obj.q)
      const parts=obj.parts.filter(a=>a.roofUnit).map(a=>({...a,
        p:a.p.clone().sub(casing.p).applyQuaternion(inv),q:inv.clone().multiply(a.q)}))
      const s=casing.s.clone()
      const extra=Math.max(...parts.map(a=>a.p.y+(a.s.y-s.y)*.5))
      s.y+=extra
      pos.addScaledVector(UP.clone().applyQuaternion(q),extra*.5)
      for(const a of parts)a.p.y-=extra*.5
      arena.addRubble({p:pos,q,s,parts,mass:.42,kind:'rubble',active:true,rubble:true,crushed:true,
        roofSpall:true,originTower:debris.originTower,chain:obj.chain},speed)
      continue
    }
    const piece=arena.piece({...part,p:pos,q},speed,i===0 && part.s.length()<6.7 && (!obj.crushed||panels.length>1))
    piece.originTower=debris.originTower
    piece.chain=obj.chain
  }
}

export function piece(arena,part,velocity,whole=false){
  const s = part.s.clone()
  if (!whole) {
    s.multiplyScalar(arena.range(.21,.76))
    s.y = Math.max(.17,s.y)
    s.z = Math.max(.16,s.z)
  }
  const obj = {
    p:part.p.clone(), q:part.q.clone(), s,
    parts:whole ? [{...part,p:vec(),q:ID,s}] : debrisParts({...part,s},arena.random),
    rubble:true, active:true, kind:'rubble'
  }
  obj.p.y = Math.max(arena.streetHeight(obj.p)+s.y*.5+.03,obj.p.y)
  arena.addRubble(obj,velocity)
  return obj
}

// Keep rubble in the streets until the budget is needed for newer impacts.
export function countRubble(arena,obj){
  arena.rubble.add(obj)
  if(arena.rubble.size>MAX_RUBBLE)retireRubble(arena,obj)
}

// A block sinks into the storey it crushes, so what breaks off it is born
// inside that storey. Set it down on the floor there. Otherwise the solver
// lifts it out slowly, against its own weight.
function clearFloor(arena,obj){
  const {p}=obj,b=arena.city.towers.find(b=>b.rows.length&&Math.abs(p.x-b.x)<b.w*.5&&Math.abs(p.z-b.z)<b.d*.5)
  if(!b)return
  const f=Math.floor((p.y-b.base)/H),n=Math.floor((p.x-b.x)/b.dx+b.nx*.5)*b.nz+Math.floor((p.z-b.z)/b.dz+b.nz*.5)
  if(b.rows[f-1]?.tiles[n]?.alive)p.y=Math.max(p.y,b.base+f*H+halfExtent(obj.s,obj.q,UP)+.02)
}

export function addRubble(arena,obj,velocity,spin=true){
  if(obj.masonry){
    obj.originTower??=obj.masonry.tower
    obj.chain??=obj.masonry.chain
  }
  if(onLand(obj.p.x,obj.p.z))obj.p.y=Math.max(obj.p.y,arena.streetHeight(obj.p)+halfExtent(obj.s,obj.q,UP)+.012)
  if(obj.crushed&&obj.masonry)clearFloor(arena,obj)
  obj.unpaid??=!!arena.unpaid
  if(obj.deed===undefined)remember(arena,obj,obj.chain??arena.deed)
  arena.objects.push(obj)
  arena.active.add(obj)
  const body = arena.physics.attach(obj)
  body.setLinvel(velocity,true)
  if(spin)body.setAngvel(arena.scatter(arena.range(1,5)),true)
  countRubble(arena,obj)
}

export function land(arena,obj,point,surface,up){
  if((surface?.kind==='tower'||surface?.elevated)&&(up<.72||obj.p.y<point.y-.01))return
  const {volume,tower}=obj.masonry
  // The rubble of a building that is coming down belongs to its heap.
  if(tower?.heaps&&surface?.kind!=='tower'&&!surface?.elevated&&onLand(point.x,point.z)){
    layDown(tower,point,volume,obj.chain)
    obj.masonry=null
  }else if(deposit(arena,point,volume,tower,surface,obj.chain))obj.masonry=null
}
