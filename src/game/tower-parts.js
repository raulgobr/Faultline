import {vec,rot,part,suiteAddress,ID,MAT as M,H} from './common.js'
import {intactParts} from './district.js'
import {foundationParts} from './ruin-model.js'
import {PLAIN} from './window-holes.js'
import {castFronts} from './close-facades.js'
import {castRoof,distant,dressed} from './roof-looks.js'
import {afar} from './afar.js'

const leftWall=rot(0,-Math.PI*.5),rightWall=rot(0,Math.PI*.5),backWall=rot(0,Math.PI)
const longest=a=>Math.max(a.s.x,a.s.y,a.s.z)

// The four sides as [from,to] bays per panel. Houses side by side in one tower
// keep their own: `tints` has a colour for every bay along the row.
function runs(tints,n){
  if(!tints)return [[0,n]]
  const out=[]
  for(let i=1,from=0;i<=n;i++)if(i===n||tints[i]!==tints[i-1]){out.push([from,i]);from=i}
  return out
}
// Keep breached floors exact at every distance. The four sides of a run of
// intact floors use continuous panels with the same window and floor pitch.
export function exterior(b,far){
  const parts=[]
  for(let f=0;f<b.rows.length;){
    const row=b.rows[f]
    if(row.scar||row.pitted||f<2&&!far) {
      for(const tile of row.tiles)if(tile.alive){
        for(const a of tile.parts)if(!a.cosmetic||a.mat===M.SIGN||a.kept)parts.push(a)
        if(row.scar)parts.push(tile.slab)
      }
      if(!row.scar)parts.push(row.slab)
      f++
      continue
    }
    // Storeys of a works are clad in sheets instead of windows, see
    // areas/power-buildings.js. Where the sheets change, a new run begins.
    // A `plain` house has the windows of the first floor also at the street.
    const start=f,{skin}=row,street=b.plain&&!f
    while(f<b.rows.length&&!b.rows[f].scar&&!b.rows[f].pitted&&b.rows[f].skin===skin&&!(street&&f))f++
    const h=(f-start)*H,y=b.base+start*H+h*.5
    const {tints}=b,alongX=b.nx>=b.nz
    const panel=(x,z,width,q,i,j,bay)=>parts.push(skin?part(x,y,z,width,h,.36,skin.color,skin.mat,q,'box',skin.kind+start):{...part(x,y,z,width,h,.36,
      tints?tints[bay]:b.residential?row.tiles[0].parts[0]?.color??b.shade:b.shade,M.FACADE+b.style,q,'box',
      start+(street?PLAIN:0)+(b.residential?64:0)),suite:suiteAddress(b,i,j)%4096})
    for(const [from,to] of runs(alongX&&tints,b.nx)){
      const x=b.x+((from+to)*.5-b.nx*.5)*b.dx,width=(to-from)*b.dx
      panel(x,b.z-b.d*.5+.18,width,backWall,to-1,0,alongX?from:0)
      panel(x,b.z+b.d*.5-.18,width,ID,from,b.nz-1,alongX?from:b.nz-1)
    }
    for(const [from,to] of runs(!alongX&&tints,b.nz)){
      const near=from?0:.36,far_=to<b.nz?0:.36,z=b.z+((from+to)*.5-b.nz*.5)*b.dz+(near-far_)*.5
      const width=(to-from)*b.dz-near-far_
      panel(b.x-b.w*.5+.18,z,width,leftWall,0,from,alongX?0:from)
      panel(b.x+b.w*.5-.18,z,width,rightWall,b.nx-1,to-1,alongX?b.nx-1:from)
    }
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
  for(const a of b.crown)if(a.afar!=='gone'&&(!far||!a.fadeTrim)){
    // At skyline scale the 36-sided steel hoops on each water tank
    // project to a few pixels. Preserve their elevation and diameter.
    parts.push(far&&a.shape==='barrel'?{...a,shape:'drum'}:distant(a,far))
  }
  return parts
}

// The functions below add to a batch and return it.
// All visible geometry of a tower: every part, panels with the mounted
// steel, or a silhouette for the skyline. Level 3 is what remains of that several
// hundred metres away. Up close the storeys of `zone` have a batch of their own,
// see close-facades.js.
export function towerModel(batch,b,level,zone=null){
  if(level>2)batch.parts(b.rows.length?afar(exterior(b,true)):foundationParts(b,2))
  else batch.parts(!b.rows.length?foundationParts(b,level):level?exterior(b,level===2):dressed(intactParts(b,0,zone)))
  return batch
}

// Closed storeys cast one solid shadow. A broken floor gets the actual
// remaining panels and slab bays so sunlight can pass through its holes. One
// that stands open to the player is left out: it has windows to let light in,
// see castStorey. `open` lists those storeys of all towers. Where the windows
// of the zone have real depth, on the given sides, light gets as far as the glass.
export function towerCasters(batch,b,open=[],zone=null,sides=null){
  const apart=new Set()
  for(const s of open)if(s.b===b&&s.made)apart.add(s.row)
  // 0 a closed box, 1 windows with depth, 2 the same behind the shops.
  const depth=k=>!zone||k<zone.from||k>=zone.to?0:k||b.plain?1:2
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
      const start=k,kind=depth(k)
      while(k<b.rows.length&&!b.rows[k].scar&&!apart.has(b.rows[k])&&depth(k)===kind)k++
      if(kind&&castFronts(batch,b,b.rows.slice(start,k),sides))continue
      batch.add('box',vec(b.x,b.base+(k+start)*H*.5,b.z),vec(b.w,H*(k-start),b.d))
    }
  }
  castRoof(batch,b.crown.filter(a=>longest(a)>1.3))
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
      // Light falls through the arches of a market hall.
      if(a.baked&&!a.kept)continue
      if(a.mat===M.METAL||a.pillar||a.cosmetic||a.s.z>1)batch.add(a.baked?a.shape:'box',a.p,a.s,a.q)
    }
  }
  castRoof(batch,b.crown.filter(a=>longest(a)<=1.3))
  return batch
}
