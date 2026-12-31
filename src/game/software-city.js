// The city in the canvas fallback: intact runs and breached floors of a
// tower, the span that falls from it and the earth of a crater.
import {simple} from './roof-looks.js'
import { vec, quat, ID, MAT as M, H } from './common.js'
import { foundationParts } from './ruin-model.js'
import { sun, shade } from './software-solids.js'

const temp=vec(), turn=quat(), shadowSize=vec()
const triangle=[0,1,2,2]

// Collapse geometry changes only when another bay is removed. Draw an intact
// run with its real floor offset and material, but never seal a breached row
// with a block. All cached positions stay local to the moving section.
const spans=new WeakMap()
export function spanModel(o){
  const cached=spans.get(o.parts)
  if(cached&&cached.hulls===o.hulls)return cached
  const parts=[],b=o.tower,half=o.s.y*.5
  let radius=o.s.length()*.5
  const merged=new Set()
  if(b&&o.layers)for(const h of o.hulls||[]){
    if(Math.abs(h.s.x-b.w)>.01||Math.abs(h.s.z-b.d)>.01)continue
    const first=Math.round((h.p.y+half-h.s.y*.5)/H)
    if(!o.layers[first]||o.layers[first].scar||o.layers[first].pitted)continue
    const end=first+Math.round(h.s.y/H)
    for(let i=first;i<end;i++)merged.add(i)
    parts.push({p:h.p,s:h.s,q:h.q||ID,shape:'span',mat:M.FACADE+b.style,color:b.shade,
      param:o.layers[first].f+(b.residential?64:0)})
  }
  for(const a of o.parts){
    const size=a.s.length()
    // Include the tops of masts and rooftop plant in the camera bound.
    radius=Math.max(radius,a.p.length()+.5*size)
    if(size<1.6||a.cosmetic&&!a.mount)continue
    const level=Math.floor((a.p.y+half)/H)
    if(!merged.has(level))parts.push(a)
  }
  for(const a of o.fractureParts||[])if(a.s.lengthSq()>8)parts.push(a)
  const model={parts,radius:radius+1,hulls:o.hulls}
  spans.set(o.parts,model)
  return model
}

export function drawFloor(renderer,b,row){
  // Coalesce surviving floor panels between holes. The floor is flat,
  // so distant faces can share a span without covering a missing tile.
  let cached=renderer.slabs.get(row)
  if(cached?.scar!==row.scar){
    const parts=[]
    for(let i=0;i<b.nx;i++)for(let j=0;j<b.nz;){
      const t=row.tiles[i*b.nz+j++]
      if(!t.alive)continue
      const first=j
      while(j<b.nz && row.tiles[i*b.nz+j].alive)j++
      const slab=t.slab, p=slab.p.clone(), s=slab.s.clone()
      const span=(j-first)*b.dz
      p.z+=span*.5
      s.z+=span
      parts.push({...slab,p,s})
    }
    cached={scar:row.scar,parts}
    renderer.slabs.set(row,cached)
  }
  for(const a of cached.parts)renderer.part(a)
}
export function drawEarth(renderer){
  const tris=renderer.earth.surface.shapes.get('earth')?.array
  if(!tris)return
  const normal=renderer.direction[0],ab=renderer.direction[1],ac=renderer.direction[2]
  for(const range of renderer.earth.ranges){
    const mid=renderer.project(temp.subVectors(range.p,renderer.eye),renderer.center)
    if(!renderer.visible(mid,15))continue
    const haze=Math.min(.84,Math.max(0,mid.z*.00127-.022))
    for(let i=range.start*16;i<range.end*16;i+=16){
      const a=renderer.xyz.fromArray(tris,i).sub(renderer.eye)
      ab.fromArray(tris,i+4);ac.fromArray(tris,i+8)
      normal.crossVectors(ab,ac).normalize()
      if(a.dot(normal)>0)continue
      renderer.project(a,renderer.corners[0])
      renderer.project(temp.copy(a).add(ab),renderer.corners[1])
      renderer.project(temp.copy(a).add(ac),renderer.corners[2])
      const y=tris[i+1]+(ab.y+ac.y)/3
      const color=y>-.13?0x4b4744:y>-.52?0x817465:0x80684f
      const light=(.77+.53*normal.dot(sun)+.12*normal.y)*Math.max(.5,1+y*.049)
      renderer.face(triangle,shade(color,light,haze))
    }
  }
  for(const [shape,{array:v,count}] of renderer.earth.stones.shapes){
    for(let i=0;i<count*16;i+=16){
      temp.fromArray(v,i)
      if(temp.distanceToSquared(renderer.eye)>renderer.trimRange**2)continue
      renderer.box(temp,shadowSize.fromArray(v,i+4),turn.fromArray(v,i+8),0x6a645f,17,0,shape)
    }
  }
}
export function drawTower(renderer,b){
  let peak=b.top
  for(const a of b.crown)peak=Math.max(peak,a.p.y+a.s.y*.5)
  const center=vec(b.x,peak*.5,b.z)
  if(!renderer.visible(renderer.project(temp.subVectors(center,renderer.eye),renderer.center),peak*.5+22))return
  const size=vec(b.w,0,b.d)
  const range2=(renderer.eye.x-b.x)**2+(renderer.eye.z-b.z)**2
  const close=range2<renderer.detailRange**2
  if(!b.rows.length){
    const dist=range2+renderer.eye.y**2
    for(const a of foundationParts(b,dist<30**2?0:dist<renderer.detailRange**2?1:2))renderer.part(a)
    return
  }
  // An intact run costs one box. Only breached floors need their individual
  // wall panels, exposed slabs and inner columns.
  let first=0
  const run=end=>{
    if(end<=first)return
    center.y=b.base+(end+first)*H*.5
    size.y=(end-first)*H
    renderer.box(center,size,ID,end===b.rows.length?0x98989a:0x5c514b,M.FACADE+b.style,first+(b.residential?64:0))
  }
  for(const row of b.rows){
    const dist2=range2+(renderer.eye.y-row.f*H)**2
    if(!row.scar&&!row.pitted && (row.f!==0 || !close)){
      if(close && dist2<renderer.trimRange**2)for(const a of renderer.trim.get(row)){
        if(dist2>46**2 && (a.cosmetic||a.s.x+a.s.y+a.s.z<2))continue
        renderer.part(a)
      }
      continue
    }
    run(row.f)
    first=row.f+1
    const far=dist2>renderer.trimRange**2
    const merge=dist2>28**2
    if(merge)renderer.floor(b,row)
    for(const tile of row.tiles)if(tile.alive){
      if(!merge)renderer.part(tile.slab)
      for(const a of tile.parts){
        if(far && (a.cosmetic||a.detail||a.s.x+a.s.y+a.s.z<1.6))continue
        renderer.part(a)
      }
    }
  }
  run(b.rows.length)
  for(const a of b.crown){
    const piece=!close&&a.fadeTrim?null:simple(a)
    if(piece)renderer.part(piece)
  }
}
