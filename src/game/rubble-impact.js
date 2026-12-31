import {MAT as M,UP,clamp,vec,quat,part,link} from './common.js'
import {breakTile,fracture} from './structure.js'
import {roofTile} from './roof-support.js'
import {crushInside} from './indoor-damage.js'

const pane=a=>a&&(a.mat===M.GLASS||a.mat>=M.FACADE&&a.mat<M.ROOF)

// Keep scars on their owner so they rotate with it and disappear when its
// support is removed. Only two patches per bay, with no extra collision mesh.
function mark(arena,b,row,tile,surface,p,normal,velocity,energy){
  if((tile.debrisMarks??0)>=2)return
  tile.debrisMarks=(tile.debrisMarks??0)+1
  const glass=pane(surface)
  const size=clamp(Math.cbrt(energy)*.14,.085,.67)
  const scratch=velocity.clone().addScaledVector(normal,-normal.dot(velocity))
  const direction=scratch.lengthSq()>.4?scratch.normalize():
    vec().crossVectors(normal,Math.abs(normal.y)>.9?vec(1):UP).normalize()
  const across=vec().crossVectors(normal,direction)
  const q=quat().setFromUnitVectors(vec(0,0,1),normal)
  const at=p.clone().addScaledVector(normal,.018)
  const add=a=>tile.parts.push({...a,cosmetic:true,detail:true,spall:true})
  if(glass){
    const local=at.clone().sub(surface.p).applyQuaternion(surface.q.clone().invert())
    surface.glassEdge=Math.abs(local.x)>Math.abs(local.y)?(local.x<0?1:2):(local.y<0?3:4)
  }
  add(part(at.x,at.y,at.z,size*1.35,size,.034,glass?0x24393e:0x554841,M.WALL,q,'rock'))
  for(const [u,v] of [[1.82,.35],[-1.42,.84],[.46,-1.23]]){
    const end=at.clone().addScaledVector(direction,size*u).addScaledVector(across,size*v)
    add(link(at,end,Math.max(.016,.09*size),glass?0xa9bfca:0x655a52,M.WALL,'box'))
  }
  row.pitted=true
  b.paint=(b.paint??0)+1
  arena.revision++
  arena.emit(glass?'shatter':'dust',p.clone(),size*2.7,normal)
}

function damage(arena,b,row,tile,surface,p,normal,v,energy,poorAngle,chain){
  if(!tile?.alive||b.rows[row.f]!==row)return
  const glass=pane(surface)
  const capacity=(surface?.pillar?157:surface===tile.slab?145:glass?68:104)*
    (1+Math.max(0,tile.strength-1)*.21)
  // Scraping transfers only a small fraction of the sliding energy. A
  // scrape can finish an already cracked bay but cannot punch out a floor.
  const wear=poorAngle?Math.min(.22,energy/capacity):energy/capacity
  tile.impactWear=(tile.impactWear??0)+wear
  if(tile.impactWear<1||!arena.wound){
    mark(arena,b,row,tile,surface,p,normal,v,energy)
    return
  }
  const tiles=[]
  if(breakTile(row,tile))tiles.push(tile)
  if(!poorAngle&&energy>250){
    const radius=clamp(Math.sqrt(energy)*.246,3.8,10.6)
    const center=p.clone().addScaledVector(normal,-Math.min(1.6,radius*.21))
    tiles.push(...fracture(b,center,radius))
  }
  if(tiles.length)arena.wound(b,tiles,p,'impact',chain)
}

// The contact carries the exact triangle of a slab, facade or column, not
// the closest intact bay. Contacts on a just-broken triangle are discarded.
export function rubbleImpact(arena,a,b,p,normal,v,target,patch){
  const self=a.originTower===b
  if(!b.rows.length||a.thrown||self&&(a.breakUntil>arena.time||a.armAt>=arena.time))return
  const row=target?.roof?b.rows.at(-1):target?.row
  const tile=target?.tile??(target?.roof?roofTile(b,row,p):null)
  if(!tile?.alive||patch?.tiles.has(tile)||b.rows[row.f]!==row)return
  const closing=-v.dot(normal),slideSq=Math.max(0,v.lengthSq()-closing*closing)
  const glancing=closing<2.8
  if(closing<-.45||glancing&&slideSq<16)return
  // Off-centre blows spend some kinetic energy turning the body. Project
  // inverse inertia of the box onto the contact lever to find effective mass.
  const arm=vec().subVectors(p,a.p).cross(normal).applyQuaternion(a.q.clone().invert())
  const {x,y,z}=a.s
  const leverage=12*(arm.x**2/(y*y+z*z)+arm.y**2/(x*x+z*z)+arm.z**2/(x*x+y*y))
  const face=.5*a.mass*Math.max(0,closing)**2/(1+leverage)
  const scrape=.5*a.mass*slideSq*.035
  const energy=face+Math.min(scrape,glancing?22:face*.23)
  if(energy<.11)return
  // Partitions and desks give way on their own, the bay stays whole.
  if(target.fitting&&a.kind!=='section'&&crushInside(arena,a,target,p,normal,v,energy))return
  // Ignore spawn overlap with the source structure. A slab falling back
  // onto its own stump must still be able to crush it.
  if(self&&a.kind!=='section'&&(closing<12||face<300))return
  if(a.struck===b&&a.struckUntil>arena.time)return
  patch?.tiles.add(tile)
  // A fresh mesh can replace the same contact after an adjacent bay breaks.
  // Reject the duplicate, but allow another strike after actual separation.
  const previous=a.lastStrike
  if(previous&&previous.tile===tile&&arena.time-previous.time<.14)return
  a.lastStrike={tile,time:arena.time}
  damage(arena,b,row,tile,target.part,p,normal,v,energy,glancing,a.chain)
  // Adjacent triangles and the rear of the same column can be reported
  // in one solver step. The initial punch has already spent that energy.
  if(!tile.alive){
    a.struck=b
    a.struckUntil=arena.time+.12
  }
}

// Static pressure only acts on a member that actually projects into the
// growing debris toe. A wall across an air gap, even a small one, is safe.
export function groundLoad(arena,r){
  if(!arena.wound||r.elevated||r.s.y<1.15)return
  for(const b of arena.city.towers){
    const row=b.rows[0]
    if(!row?.tiles||Math.abs(b.x-r.p.x)>(b.w+r.s.x)*.5+1||
       Math.abs(b.z-r.p.z)>(b.d+r.s.z)*.5+1)continue
    for(const tile of row.tiles){
      if(!tile.alive||!tile.wall)continue
      for(const post of tile.parts){
        if(!post.pillar||post.cosmetic)continue
        const side=Math.abs(post.q.y)>.5&&Math.abs(post.q.w)>.5
        const sx=side?post.s.z:post.s.x,sz=side?post.s.x:post.s.z
        const dx=r.p.x-post.p.x,dz=r.p.z-post.p.z
        const x=(r.s.x+sx)*.5-Math.abs(dx),z=(r.s.z+sz)*.5-Math.abs(dz)
        if(x<=0||z<=0)continue
        let depth=0
        for(let i=r.steps.length-1;i>=0;i--){
          const step=r.steps[i]
          if(Math.abs(step.p.x-post.p.x)>=(step.s.x+sx)*.5||
             Math.abs(step.p.z-post.p.z)>=(step.s.z+sz)*.5)continue
          const y=Math.min(step.p.y+step.s.y*.5,post.p.y+post.s.y*.5)
          depth=Math.max(0,y-Math.max(r.p.y,post.p.y-post.s.y*.5))
          break
        }
        if(!depth)continue
        r.pressed??=new WeakMap()
        // Lateral thrust scales with the square of local fill depth.
        // Only a fraction of the higher crest loads a shallow toe.
        const pressure=Math.min(105,6.3*(depth*depth+.18*(r.s.y-depth)**2))
        const old=r.pressed.get(tile)??0
        if(pressure-old>7){
          const n=x<z?vec(Math.sign(dx)):vec(0,0,Math.sign(dz))
          const p=post.p.clone().addScaledVector(n,.5*(x<z?sx:sz))
          p.y=Math.max(r.p.y,post.p.y-post.s.y*.5)+depth/3
          r.pressed.set(tile,pressure)
          damage(arena,b,row,tile,post,p,n,UP,pressure-old,true,r.latest.chain)
        }
        break
      }
    }
  }
}
