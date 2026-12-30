import {vec,quat,rot,part,suiteAddress,ID,MAT as M,H} from './common.js'
import {intactParts} from './district.js'
import {Batch,facadeParam,partChannel} from './geometry.js'
import {crownShape} from './flora.js'
import {GroundLight} from './ground-light.js'
import {Sightlines} from './occlusion.js'
import {displayed} from './motion.js'
import {foundationParts,ruinParts} from './ruin-model.js'

const front=vec(), right=vec(), up=vec(), temp=vec(), stem=vec(), tq=quat()
const leftWall=rot(0,-Math.PI*.5),rightWall=rot(0,Math.PI*.5),backWall=rot(0,Math.PI)
const towerBands=[68,98,124], skylineBands=[114,153,196]
const rubbleNear=[16,28,44], rubbleMid=[54,83,118]
const sq=x=>x*x
function onSide(t,b,sides){
  return !sides||t.i===0&&(sides&1)||t.i===b.nx-1&&(sides&2)||
    t.j===0&&(sides&4)||t.j===b.nz-1&&(sides&8)
}

// A tree is one wood mesh and one crown mesh. The crown has a version for every
// distance in the same box. Beyond the nearest one the branches are hidden, so a
// single rod stands in for the wood.
function treeView(batch,o,level){
  const [wood,crown]=o.parts
  if(level===0)batch.parts(o.parts,o.p,o.q)
  else{
    temp.set(0,wood.p.y-wood.s.y*.24,0).applyQuaternion(o.q).add(o.p)
    batch.add('rod',temp,stem.set(wood.girth,wood.s.y*.52,wood.girth),o.q,wood.color,wood.mat)
    temp.copy(crown.p).applyQuaternion(o.q).add(o.p)
    batch.add(crownShape(crown.shape,level),temp,crown.s,tq.multiplyQuaternions(o.q,crown.q),crown.color,crown.mat,crown.param)
  }
}

// Keep the same panels used for contacts and damage. At street scale
// retain the shaped body, headlights and brake lamps. Across the river
// use a tapered greenhouse and paint instead of a chassis-coloured box.
function trafficView(batch,o,far){
  for(const a of far?o.outline:o.roadParts){
    const shape=a.low||(a.shape==='trim'?'box':a.shape)
    temp.copy(a.p).applyQuaternion(o.q).add(o.p)
    batch.add(shape,temp,a.s,tq.multiplyQuaternions(o.q,a.q),a.color,a.mat,a.param,a.cabin??1)
  }
}

// Keep breached floors exact at every distance. The four sides of a run of
// intact floors use continuous panels with the same window and floor pitch.
export function exterior(b,far,sides=0){
  const parts=[]
  for(let f=0;f<b.rows.length;){
    const row=b.rows[f]
    if(row.scar||row.pitted||f<2&&!far) {
      for(const tile of row.tiles)if(tile.alive&&onSide(tile,b,sides)){
        for(const a of tile.parts)if(!a.cosmetic||a.mat===M.SIGN)parts.push(a)
        if(row.scar)parts.push(tile.slab)
      }
      if(!row.scar)parts.push(row.slab)
      f++
      continue
    }
    const start=f
    while(f<b.rows.length&&!b.rows[f].scar&&!b.rows[f].pitted)f++
    const h=(f-start)*H,y=b.base+start*H+h*.5
    const panel=(x,z,width,q,i,j)=>parts.push({...part(x,y,z,width,h,.36,
      b.residential?row.tiles[0].parts[0]?.color??b.shade:b.shade,M.FACADE+b.style,q,'box',
      start+(b.residential?64:0)),suite:suiteAddress(b,i,j)%4096})
    panel(b.x,b.z-b.d*.5+.18,b.w,backWall,b.nx-1,0)
    panel(b.x,b.z+b.d*.5-.18,b.w,ID,0,b.nz-1)
    panel(b.x-b.w*.5+.18,b.z,b.d-.72,leftWall,0,0)
    panel(b.x+b.w*.5-.18,b.z,b.d-.72,rightWall,b.nx-1,b.nz-1)
    // Sample a typical storey so two-storey entrance columns can never
    // turn into full-height ribs when the lobby is batched at distance.
    const face=b.rows[Math.min(f-1,Math.max(start,2))]
    for(const tile of face.tiles)if(tile.wall&&onSide(tile,b,sides))for(const a of tile.parts){
      if(a.pillar&&a.s.y===H&&(face.f>=2||!far||a.s.x<.6))
        parts.push({...a,s:vec(a.s.x,h,a.s.z),p:vec(a.p.x,y,a.p.z)})
    }
    for(let i=start;i<f;i++){
      if(i&&b.style!==1&&!(b.style===4&&i%5===0)&&!(b.style===0&&i%6===5))continue
      const color=b.style===4?0xb9ae9d:b.style===1?0xc0bdb4:0x49525b
      const cy=b.base+i*H+3.89,depth=b.style===4?1.4:.88
      for(const s of [-1,1]){
        if(!sides||(sides&(s===1?8:4)))parts.push(part(b.x,cy,b.z+(b.d*.5-.18)*s,b.w,.235,depth,color,M.METAL))
        if(!sides||(sides&(s===1?2:1)))parts.push(part(b.x+(b.w*.5-.18)*s,cy,b.z,depth,.235,b.d,color,M.METAL))
      }
    }
    if(b.residential&&f===b.rows.length){
      for(const s of [-1,1]){
        parts.push(part(b.x,b.top,b.z+(b.d*.5+.16)*s,b.w,.33,.68,0x453e38,M.METAL))
        parts.push(part(b.x+(b.w*.5+.16)*s,b.top,b.z,.68,.33,b.d,0x453e38,M.METAL))
      }
    }
    parts.push(b.rows[f-1].slab)
    if(start>0 && start!==f-1)parts.push(b.rows[start].slab)
  }
  for(const a of b.crown)if(!far||!a.fadeTrim){
    // At skyline scale the 36-sided steel hoops on each water tank
    // project to a few pixels. Preserve their elevation and diameter.
    parts.push(far&&a.shape==='barrel'?{...a,shape:'drum'}:a)
  }
  return parts
}

// Closed storeys cast one solid shadow. A broken floor gets the actual
// remaining panels and slab bays so sunlight can pass through its holes.
function shadows(batch,b){
  for(let k=0;k<b.rows.length;){
    const row=b.rows[k]
    if(row.scar){
      for(const t of row.tiles)if(t.alive){
        batch.add('box',t.slab.p,t.slab.s)
        for(const a of t.parts)if(a.mat>=10&&a.mat<16||a.pillar)batch.add('box',a.p,a.s,a.q)
      }
      k++
    }else{
      const start=k
      while(k<b.rows.length&&!b.rows[k].scar)k++
      batch.add('box',vec(b.x,b.base+(k+start)*H*.5,b.z),vec(b.w,H*(k-start),b.d))
    }
  }
  for(const a of b.crown)if(Math.max(a.s.x,a.s.y,a.s.z)>1.3)batch.add('box',a.p,a.s,a.q)
}

// Keep the full set of secondary casters out of the distant shadow pass.
// In particular an occupied floor needs its external fire escape to cast
// a shadow even when the facade is represented by one closed silhouette.
function mountedShadows(b){
  const batch=new Batch()
  for(const r of b.rows)for(const t of r.tiles){
    if(!t.wall||!t.alive)continue
    for(const a of t.parts){
      const {x,y,z}=a.s
      if(a.mat>=M.FACADE&&a.mat<M.ROOF||a.mat===M.GLOW||a.mat===M.SIGN||Math.max(x,y,z)<.31)continue
      if(a.mat===M.METAL||a.pillar||a.cosmetic||z>1)batch.add('box',a.p,a.s,a.q)
    }
  }
  for(const a of b.crown)if(Math.max(a.s.x,a.s.y,a.s.z)<=1.3)batch.add('box',a.p,a.s,a.q)
  return batch
}

function packed(b,level,sides){
  const result=new Batch()
  if(level===0&&b.rows.length){
    if(!sides){
      for(const a of intactParts(b))result.add(a.shape,a.p,a.s,a.q,a.color,a.mat,
        a.suite||a.glassEdge?facadeParam(a):a.param,partChannel(a))
    }else{
      // Intact, opaque facades hide the core and the opposite elevations.
      // Preserve corner pieces shared with a visible face. Breaches restore
      // the complete interior immediately, including its supporting columns.
      for(const row of b.rows){
        for(const t of row.tiles)if(t.wall){
          if(!onSide(t,b,sides))continue
          for(const a of t.parts)result.add(a.shape,a.p,a.s,a.q,a.color,a.mat,a.suite?facadeParam(a):a.param,partChannel(a))
        }
      }
      result.parts([b.rows.at(-1).slab])
      result.parts(b.crown)
    }
  }else result.parts(!b.rows.length?foundationParts(b,level):exterior(b,level===2,sides))
  return result
}
function rubbleBatch(entry,level){
  if(!entry.batches[level]){
    const batch=new Batch()
    batch.parts(ruinParts(entry.ruin,level))
    entry.batches[level]=batch
  }
  return entry.batches[level]
}

export class SceneBatches {
  constructor(){
    this.world=new Batch()
    this.moving=new Batch()
    this.rooms=new Batch()
    this.ground=new GroundLight()
    this.sight=new Sightlines()
    this.terrain=new Batch()
    this.shadowCity=new Batch()
    this.nearCity=new Batch()
    this.mounted=new Batch()
    this.shadowPiles=new Batch()
    this.shadowObjects=new Batch()
    this.sectionCache=new WeakMap()
    this.towers=[]
    this.far=[]
  }
  setup(arena){
    this.terrain.reset()
    const districts=new Map()
    for(const a of arena.city.fixed){
      const {x,y,z}=a.p
      // The far shore stays on the graphics card in a few large sectors.
      const key=a.sector===undefined?Math.floor(x/56)*65536+Math.floor(z/56):'far'+a.sector
      let group=districts.get(key)
      if(!group){
        group={batch:new Batch(),lo:vec(Infinity,Infinity,Infinity),hi:vec(-Infinity,-Infinity,-Infinity)}
        districts.set(key,group)
      }
      const half=a.s.length()*.5
      group.lo.min(temp.set(x-half,y-half,z-half))
      group.hi.max(temp.set(x+half,y+half,z+half))
      group.batch.add(a.shape,a.p,a.s,a.q,a.color,a.mat,a.param,a.canyon??1)
    }
    for(const group of districts.values()){
      group.center=group.lo.clone().lerp(group.hi,.5)
      group.half=group.hi.clone().sub(group.center)
      group.radius=group.half.length()
    }
    this.far=[]
    this.districts=[]
    for(const [key,group] of districts)(typeof key==='string'?this.far:this.districts).push(group)
    // Boats move in the vertex stage, anywhere in the harbour.
    const boats={batch:new Batch(),center:vec(),radius:900}
    for(const a of arena.city.boats||[])boats.batch.add(a.shape,a.p,a.s,a.q,a.color,a.mat,a.param,a.canyon)
    this.far.push(boats)
    this.towers=arena.city.towers.map(b=>({b,batches:[],lod:-1}))
    this.ruins=[]
    this.ruinVersion=-1
    this.version=-1
    this.sceneChanged=true
  }
  camera(cam){
    this.eye=cam.position
    front.set(0,0,-1).applyQuaternion(cam.quaternion)
    right.set(1,0,0).applyQuaternion(cam.quaternion)
    up.set(0,1,0).applyQuaternion(cam.quaternion)
    this.sy=Math.tan(cam.fov*Math.PI/360)
    this.sx=this.sy*cam.aspect
    this.rx=Math.hypot(1,this.sx)
    this.ry=Math.hypot(1,this.sy)
  }
  visible(x,y,z,r){
    const d=x*front.x+y*front.y+z*front.z
    if(d+r<.05)return false
    return Math.abs(x*right.x+y*right.y+z*right.z)<d*this.sx+r*this.rx&&
      Math.abs(x*up.x+y*up.y+z*up.z)<d*this.sy+r*this.ry
  }
  section(o,eye,detail,castShadows){
    // Chipping a panel replaces the local parts array. Key the cache to
    // that exact assembly so a cut exposes its new geometry immediately.
    let c=this.sectionCache.get(o.parts)
    if(!c){
      let radius=o.s.length()*.5
      const crown=[],coarse=[]
      for(const a of o.parts){
        radius=Math.max(radius,a.p.length()+.5*a.s.length())
        if(!a.cosmetic||a.mount||a.mat===M.GLOW||a.pillar)coarse.push(a)
        if(a.p.y>o.s.y*.5&&a.s.lengthSq()>3&&!a.cosmetic)crown.push(a)
      }
      c={radius:radius+1.25,coarse,crown}
      this.sectionCache.set(o.parts,c)
    }
    const dx=o.p.x-eye.x,dy=o.p.y-eye.y,dz=o.p.z-eye.z
    const d2=dx*dx+dy*dy+dz*dz
    if(castShadows){
      // Reuse the solver's surviving runs of bays. A missing row no
      // longer casts the solid shadow of a tower's entire outer box.
      for(const a of o.hulls||[]){
        this.shadowObjects.add('box',temp.copy(a.p).applyQuaternion(o.q).add(o.p),a.s,o.q)
      }
      this.shadowObjects.parts(c.crown,o.p,o.q)
    }
    if(!this.visible(dx,dy,dz,c.radius)||this.sight.hidden(dx,dy,dz,c.radius))return
    const near=d2<sq(91+detail*33+c.radius)
    const parts=near?o.parts:c.coarse
    if(o.hanging&&!o.sliding){
      if(!c.batch||c.near!==near||!c.p.equals(o.p)||!c.q.equals(o.q)){
        c.batch??=new Batch()
        c.batch.reset()
        c.batch.parts(parts,o.p,o.q)
        if(near&&o.fractureParts)c.batch.parts(o.fractureParts,o.p,o.q)
        c.near=near
        c.p=o.p.clone()
        c.q=o.q.clone()
      }
      this.moving.append(c.batch)
    }else{
      this.moving.parts(parts,o.p,o.q)
      if(near&&o.fractureParts)this.moving.parts(o.fractureParts,o.p,o.q)
    }
  }
  update(arena,cam,quality,castShadows,view){
    this.camera(cam)
    const eye=cam.position
    const sight=this.sight.update(arena.city.towers,eye)
    for(const g of this.far)g.visible=this.visible(g.center.x-eye.x,g.center.y-eye.y,g.center.z-eye.z,g.radius)
    let terrainChanged=false
    for(const group of this.districts){
      const {center,half,radius}=group
      const dx=center.x-eye.x,dy=center.y-eye.y,dz=center.z-eye.z
      const visible=this.visible(dx,dy,dz,radius)&&!sight.hidden(dx,dy,dz,half.x,half.y,half.z)
      if(visible!==group.visible){group.visible=visible;terrainChanged=true}
    }
    if(terrainChanged){
      this.terrain.reset()
      for(const group of this.districts)if(group.visible)this.terrain.append(group.batch)
    }
    const edited=this.version!==arena.revision
    const detail=quality==='high'?2:quality==='medium'?1:0
    let changed=this.sceneChanged
    // Deposits grow independently. Invalidate only the models that gained
    // a layer, and pack their geometry lazily at the visible detail level.
    if(this.ruinVersion!==arena.ruinRevision){
      this.ruinVersion=arena.ruinRevision
      this.shadowPiles.reset()
      this.ruins=(arena.ruins||[]).map((ruin,i)=>{
        for(const step of ruin.steps||[])this.shadowPiles.add('box',step.p,step.s)
        const old=this.ruins[i]
        if(old?.ruin===ruin&&old.version===ruin.revision)return old
        return {ruin,version:ruin.revision,lod:-1,batches:[]}
      })
      changed=true
    }
    for(const entry of this.ruins){
      const {p,s}=entry.ruin,dx=p.x-eye.x,dz=p.z-eye.z
      entry.distance=sq(Math.max(0,Math.abs(dx)-s.x*.5))+sq(Math.max(0,Math.abs(dz)-s.z*.5))+sq(Math.max(0,p.y-eye.y,eye.y-p.y-s.y))
      const visible=this.visible(dx,p.y+s.y*.5-eye.y,dz,Math.hypot(s.x,s.y,s.z)*.5+2)
      const lod=!visible?-1:entry.distance<sq(rubbleNear[detail]+(entry.lod===0?4:0))?0:
        entry.distance<sq(rubbleMid[detail]+(entry.lod===1?7:0))?1:2
      if(lod!==entry.lod){entry.lod=lod;changed=true}
    }
    for(const entry of this.towers){
      const b=entry.b
      if(edited && (entry.cache!==b.shapeCache||entry.paint!==b.paint)){
        entry.batches.length=0
        entry.trimShadows=null
        entry.cache=b.shapeCache
        entry.paint=b.paint
        entry.whole=b.rows.every(row=>!row.scar)
        let peak=b.top
        for(const a of b.crown)peak=Math.max(peak,a.p.y+a.s.y*.5)
        entry.y=peak*.5
        entry.radius=Math.hypot(b.w*.5+3,b.d*.5+3,entry.y+1)
        if(entry.lod!==-1)changed=true
      }
      const dx=b.x-eye.x,dz=b.z-eye.z
      const d2=sq(Math.max(0,Math.abs(dx)-b.w*.5))+sq(Math.max(0,Math.abs(dz)-b.d*.5))+sq(Math.max(0,eye.y-b.top))
      entry.distance=d2
      const canSee=this.visible(dx,entry.y-eye.y,dz,entry.radius)&&
        !sight.hidden(dx,entry.y-eye.y,dz,b.w*.5+4,entry.y+1,b.d*.5+4)
      // A small margin keeps a moving camera from switching detail back
      // and forth at a boundary. This cache is independent per building.
      const lod=!canSee?-1:!b.rows.length?
        (d2<sq(rubbleNear[detail])?0:d2<sq(rubbleMid[detail])?1:2):
        d2<sq(towerBands[detail]+(entry.lod===0?5:0))?0:
        d2<sq(skylineBands[detail]+(entry.lod===1?6:0))?1:2
      if(lod!==-1&&b.rows.length){
        const sides=entry.whole&&(Math.abs(dx)>b.w*.5||Math.abs(dz)>b.d*.5)?
          (dx>b.w*.5-5?1:0)|(dx<5-b.w*.5?2:0)|(dz>b.d*.5-5?4:0)|(dz<5-b.d*.5?8:0):0
        if(sides!==entry.sides){
          entry.batches.length=0
          entry.sides=sides
          changed=true
        }
      }
      if(lod!==entry.lod){entry.lod=lod;changed=true}
    }
    if(changed){
      this.world.reset()
      this.towers.sort((a,b)=>a.distance-b.distance)
      for(const entry of this.towers)if(entry.lod!==-1){
        const {b,lod,batches}=entry
        this.world.append(batches[lod]??=packed(b,lod,entry.sides))
      }
      for(const entry of this.ruins)if(entry.lod!==-1)this.world.append(rubbleBatch(entry,entry.lod))
      this.sceneChanged=false
    }
    if(edited){
      this.shadowCity.reset()
      for(const b of arena.city.towers)shadows(this.shadowCity,b)
      this.version=arena.revision
    }
    const shadow=this.shadowObjects
    const moving=this.moving
    if(castShadows){
      shadow.reset()
      this.mounted.reset()
      for(const entry of this.towers)if(entry.distance<sq(detail===2?94:77)){
        this.mounted.append(entry.trimShadows??=mountedShadows(entry.b))
      }
      for(const entry of this.ruins)if(entry.distance<sq(rubbleMid[detail])){
        shadow.append(rubbleBatch(entry,entry.lod<0?2:entry.lod))
      }
    }
    moving.reset()
    // Both the roadway and the stay endpoints can move independently.
    // Parts are in the same world pose as their physics colliders.
    for(const bridge of arena.bridges||[])for(const u of bridge.units){
      if(!u.visible)continue
      const {x,y,z}=u.p,r=u.radius
      const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z
      const d2=dx*dx+dy*dy+dz*dz
      if(castShadows&&d2<sq(310+r)){
        for(const a of u.parts)if(!a.detail)shadow.add(a.shape,a.p,a.s,a.q)
      }
      if(!this.visible(dx,dy,dz,r)||sight.hidden(dx,dy,dz,r))continue
      if(d2<sq(75+42*detail+r))moving.parts(u.parts)
      else for(const a of u.parts)if(!a.detail)moving.add(a.shape,a.p,a.s,a.q,a.color,a.mat,a.param)
    }
    this.ground.begin(detail,arena)
    for(const entry of this.towers)if(entry.lod!==-1&&entry.distance<sq(this.ground.reach+3)){
      this.ground.shops(entry.b,eye)
    }
    this.rooms.reset()
    const occupants=arena.crowd?.occupants
    if(occupants)for(const span of occupants.visible){
      const distant=span.bay.p.distanceToSquared(eye)>sq(43+7*detail)
      for(let i=span.start;i<span.end;i++){
        const a=occupants.rig.parts[i]
        this.rooms.add(distant&&a.shape==='rod'?'box':a.shape,a.p,a.s,a.q,a.color,0,span.visibility,span.bay.glass??span.bay.key)
      }
    }
    for(const body of arena.objects){
      const o=displayed(body,view)
      const {x,y,z}=o.p
      const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z
      const dist=dx*dx+dy*dy+dz*dz
      const tree=o.kind==='tree',lamp=o.kind==='lamp'
      const radius=tree?10:lamp?8:o.military||o.wrecked?12:Math.max(o.s.x,o.s.y,o.s.z)*.92+.8
      if(castShadows && dist<sq(91+43*detail)){
        if(tree){
          treeView(shadow,o,dist<sq(27+detail*13)?1:2)
        }else if(o.caster){
          shadow.parts([o.caster],o.p,o.q)
        }else if(o.roadParts&&dist>sq(52+detail*14)){
          shadow.add('box',o.p,o.s,o.q)
        }else if((o.military||o.vehicle)&&o.hulls){
          for(const a of o.hulls)shadow.add('box',temp.copy(a.p).applyQuaternion(o.q).add(o.p),a.s,tq.multiplyQuaternions(o.q,a.q||ID))
        }
        else if(lamp)shadow.parts(o.hulls||o.parts,o.p,o.q)
        else if(o.s.lengthSq()>.36)shadow.add('box',o.p,o.s,o.q)
      }
      if(dist<sq(this.ground.reach)&&this.visible(dx,o.rubble?dy:-eye.y,dz,radius+4))this.ground.prop(o,dist)
      if(!this.visible(dx,dy,dz,radius)||sight.hidden(dx,dy,dz,radius))continue
      if(tree){
        treeView(moving,o,dist<sq(18+detail*14)?0:dist<sq(52+detail*30)?1:2)
        continue
      }
      if(o.roadParts&&dist>sq(52+detail*14)){
        trafficView(moving,o,dist>sq(102+detail*32))
        continue
      }
      if(dist>sq(115+detail*53)){
        if(o.vehicle){
          const a=o.parts[0]
          if(a)moving.add('box',o.p,o.s,o.q,a.color,a.mat)
          continue
        }
        if(lamp||radius<2.6)continue
      }
      moving.parts(o.parts,o.p,o.q)
      if(o.fractureParts && dist<sq(95+detail*48))moving.parts(o.fractureParts,o.p,o.q)
      // Keep the driver until the nearest windshield pixel is beyond
      // the shader fade distance, even on the lowest detail preset.
      if(dist<sq(20+o.s.z*.5)&&!o.wrecked&&!o.cabinObscured&&o.cabin)this.rooms.parts(o.cabin,o.p,o.q)
      if(o.streetDetail && dist<sq(38+detail*20))moving.parts(o.streetDetail,o.p,o.q)
    }
    for(const body of arena.falling){
      this.section(displayed(body,view),eye,detail,castShadows)
    }
    if(arena.crowd){
      for(const a of arena.crowd.people||[])this.ground.foot(a,a.p.distanceToSquared(eye))
      moving.parts(arena.crowd.parts)
      if(castShadows)for(const a of arena.crowd.parts)if(a.s.y>.24)shadow.add('box',a.p,a.s,a.q,0xffffff,0,0,a.coverage)
    }
  }
}
