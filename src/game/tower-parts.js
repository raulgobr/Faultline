import {vec,rot,part,suiteAddress,ID,MAT as M,H} from './common.js'
import {intactParts} from './district.js'
import {foundationParts} from './ruin-model.js'

const leftWall=rot(0,-Math.PI*.5),rightWall=rot(0,Math.PI*.5),backWall=rot(0,Math.PI)
const longest=a=>Math.max(a.s.x,a.s.y,a.s.z)

// Keep breached floors exact at every distance. The four sides of a run of
// intact floors use continuous panels with the same window and floor pitch.
export function exterior(b,far){
  const parts=[]
  for(let f=0;f<b.rows.length;){
    const row=b.rows[f]
    if(row.scar||row.pitted||f<2&&!far) {
      for(const tile of row.tiles)if(tile.alive){
        for(const a of tile.parts)if(!a.cosmetic||a.mat===M.SIGN)parts.push(a)
        if(row.scar)parts.push(tile.slab)
      }
      if(!row.scar)parts.push(row.slab)
      f++
      continue
    }
    // Storeys of a works are clad in sheets instead of windows, see
    // areas/power-buildings.js. Where the sheets change, a new run begins.
    const start=f,{skin}=row
    while(f<b.rows.length&&!b.rows[f].scar&&!b.rows[f].pitted&&b.rows[f].skin===skin)f++
    const h=(f-start)*H,y=b.base+start*H+h*.5
    const panel=(x,z,width,q,i,j)=>parts.push(skin?part(x,y,z,width,h,.36,skin.color,skin.mat,q,'box',skin.kind+start):{...part(x,y,z,width,h,.36,
      b.residential?row.tiles[0].parts[0]?.color??b.shade:b.shade,M.FACADE+b.style,q,'box',
      start+(b.residential?64:0)),suite:suiteAddress(b,i,j)%4096})
    panel(b.x,b.z-b.d*.5+.18,b.w,backWall,b.nx-1,0)
    panel(b.x,b.z+b.d*.5-.18,b.w,ID,0,b.nz-1)
    panel(b.x-b.w*.5+.18,b.z,b.d-.72,leftWall,0,0)
    panel(b.x+b.w*.5-.18,b.z,b.d-.72,rightWall,b.nx-1,b.nz-1)
    // Sample a typical storey so two-storey entrance columns can never
    // turn into full-height ribs when the lobby is batched at distance.
    const face=b.rows[Math.min(f-1,Math.max(start,2))]
    for(const tile of face.tiles)if(tile.wall)for(const a of tile.parts){
      if(a.pillar&&a.s.y===H&&(face.f>=2||!far||a.s.x<.6))
        parts.push({...a,s:vec(a.s.x,h,a.s.z),p:vec(a.p.x,y,a.p.z)})
    }
    for(let i=start;i<f;i++){
      if(skin||i&&b.style!==1&&!(b.style===4&&i%5===0)&&!(b.style===0&&i%6===5))continue
      const color=b.style===4?0xb9ae9d:b.style===1?0xc0bdb4:0x49525b
      const cy=b.base+i*H+3.89,depth=b.style===4?1.4:.88
      for(const s of [-1,1]){
        parts.push(part(b.x,cy,b.z+(b.d*.5-.18)*s,b.w,.235,depth,color,M.METAL))
        parts.push(part(b.x+(b.w*.5-.18)*s,cy,b.z,depth,.235,b.d,color,M.METAL))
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

// The functions below add to a batch and return it.
// All visible geometry of a tower: every part, panels with the mounted
// steel, or a silhouette for the skyline.
export function towerModel(batch,b,level){
  batch.parts(!b.rows.length?foundationParts(b,level):level?exterior(b,level===2):intactParts(b))
  return batch
}

// Closed storeys cast one solid shadow. A broken floor gets the actual
// remaining panels and slab bays so sunlight can pass through its holes. One
// that stands open to the player is left out: it has windows to let light in,
// see castStorey. `open` lists those storeys of all towers.
export function towerCasters(batch,b,open=[]){
  const apart=new Set()
  for(const s of open)if(s.b===b&&s.made)apart.add(s.row)
  for(let k=0;k<b.rows.length;){
    const row=b.rows[k]
    if(apart.has(row))k++
    else if(row.scar){
      for(const t of row.tiles)if(t.alive){
        batch.add('box',t.slab.p,t.slab.s)
        for(const a of t.parts)if(a.mat>=10&&a.mat<16||a.pillar||a.skin)batch.add('box',a.p,a.s,a.q)
      }
      k++
    }else{
      const start=k
      while(k<b.rows.length&&!b.rows[k].scar&&!apart.has(b.rows[k]))k++
      batch.add('box',vec(b.x,b.base+(k+start)*H*.5,b.z),vec(b.w,H*(k-start),b.d))
    }
  }
  for(const a of b.crown)if(longest(a)>1.3)batch.add('box',a.p,a.s,a.q)
  return batch
}

// Keep the full set of secondary casters out of the distant shadow pass.
// In particular an occupied floor needs its external fire escape to cast
// a shadow even when the facade is represented by one closed silhouette.
export function mountedCasters(batch,b){
  for(const r of b.rows)for(const t of r.tiles){
    if(!t.wall||!t.alive)continue
    for(const a of t.parts){
      if(a.mat>=M.FACADE&&a.mat<M.ROOF||a.mat===M.GLOW||a.mat===M.SIGN||longest(a)<.31)continue
      if(a.mat===M.METAL||a.pillar||a.cosmetic||a.s.z>1)batch.add('box',a.p,a.s,a.q)
    }
  }
  for(const a of b.crown)if(longest(a)<=1.3)batch.add('box',a.p,a.s,a.q)
  return batch
}
