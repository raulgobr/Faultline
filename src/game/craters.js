import {Floors} from './floors.js'
import {vec,clamp} from './common.js'
import {LANDS,NATURE,flatAt,groundAt,landAt} from './world.js'
import {digHill} from './footing-craters.js'

export const span=16, stride=span+1
const count=stride*stride
const FADE=3.45            // metres from a shore at which a crater has its full depth
const maxRadius=23, maxDepth=12, maxSites=2048, maxCells=65536
export const keyOf=(x,z)=>Math.floor(x/span)*256+Math.floor(z/span)
const key=keyOf
// Adjacent patches both contain their shared row of vertices, including
// any paving whose outer edge lies exactly on that row.
const intersects=(a,b)=>a.right>=b.left&&a.left<=b.right&&a.bottom>=b.top&&a.top<=b.bottom
const inside=(a,x,z)=>x>=a.left&&x<=a.right&&z>=a.top&&z<=a.bottom
const distance=(a,x,z)=>Math.max(a.left-x,x-a.right,a.top-z,z-a.bottom)
const id=a=>[a.left,a.top,a.right,a.bottom].join(',')
export const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
// A dam goes on where its shore ends, and the airport where the field begins. These
// are the lands that share an edge or a corner.
const joined=new Map(LANDS.map(a=>[a,LANDS.filter(b=>a!==b&&intersects(a,b))]))
// What is left of the edges of such a group once every stretch with land behind it
// is gone: the true coast, as straight lines {x0,z0,x1,z1}. Worked out once a land.
const coasts=new Map()
function coastOf(land){
  let lines=coasts.get(land)
  if(lines)return lines
  coasts.set(land,lines=[])
  const group=[land,...joined.get(land)]
  for(const a of group)for(const [line,low,high,behind] of [
    [a.left,'top','bottom',b=>b.left<a.left&&b.right>=a.left],[a.right,'top','bottom',b=>b.right>a.right&&b.left<=a.right],
    [a.top,'left','right',b=>b.top<a.top&&b.bottom>=a.top],[a.bottom,'left','right',b=>b.bottom>a.bottom&&b.top<=a.bottom]]){
    let from=a[low]
    const upright=low==='top',add=(u,v)=>v>u&&lines.push(upright?{x0:line,x1:line,z0:u,z1:v}:{x0:u,x1:v,z0:line,z1:line})
    for(const b of group.filter(b=>b!==a&&behind(b)).sort((p,q)=>p[low]-q[low])){
      if(b[high]<=from)continue
      add(from,Math.min(b[low],a[high]))
      from=Math.max(from,b[high])
    }
    add(from,a[high])
  }
  return lines
}
// Metres from a point of a land to the water, or to the open country. An edge with
// more land behind it is no shore, except at the ends of the seam.
function coast(land,x,z){
  let least=Math.min(x-land.left,land.right-x,z-land.top,land.bottom-z)
  if(least<0)return 0
  if(least>=FADE)return least
  least=Infinity
  for(const {x0,x1,z0,z1} of coastOf(land))least=Math.min(least,Math.hypot(Math.max(x0-x,0,x-x1),Math.max(z0-z,0,z-z1)))
  return least
}
const noise=(x,z)=>{
  let n=Math.imul(x,91648253)^Math.imul(z,59368961)
  n=Math.imul(n^(n>>>16),0x7feb352d)
  return (n^(n>>>15))/2147483648
}

// The plaza's drum has twelve straight edges. Use them for both the
// intact solid and the elevation of any new terrain vertices inside it.
function drumOutline({p,s,q}){
  return Array.from({length:12},(_,i)=>{
    const a=i*Math.PI/6
    return vec(Math.sin(a)*s.x*.5,0,Math.cos(a)*s.z*.5).applyQuaternion(q).add(p)
  })
}

function inOutline(poly,x,z){
  let a=poly.at(-1)
  for(const b of poly){
    if((b.z-a.z)*(x-a.x)-(b.x-a.x)*(z-a.z)<-1e-7)return false
    a=b
  }
  return true
}

// Intersect the convex outline with an uncut rectangle. Tangencies
// disappear instead of making a zero-area triangle or vertical sliver.
function clip(poly,k,bound,sign){
  if(!poly.length)return poly
  const kept=[]
  let a=poly.at(-1),d=sign*(a[k]-bound)
  for(const b of poly){
    const e=sign*(b[k]-bound)
    if(d*e<0&&Math.abs(d)>1e-7&&Math.abs(e)>1e-7)kept.push(a.clone().lerp(b,d/(d-e)))
    if(e>=-1e-7)kept.push(b)
    a=b
    d=e
  }
  return kept
}

function plinth(ph,{outline,y,h,owner},rect){
  let poly=outline
  if(rect){
    poly=clip(clip(poly,'x',rect.left,1),'x',rect.right,-1)
    poly=clip(clip(poly,'z',rect.top,1),'z',rect.bottom,-1)
  }
  const n=poly.length
  if(n<3)return null
  const points=[],indices=[]
  for(const sign of [1,-1])for(const p of poly)points.push(p.x,y+sign*h*.5,p.z)
  for(let i=1;i<n-1;i++)indices.push(0,i,i+1,n,n+i+1,n+i)
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    indices.push(i,i+n,j,j,i+n,j+n)
  }
  return ph.groundMesh(Float32Array.from(points),Uint32Array.from(indices),owner)
}

// Compress horizontal runs into rectangles, extending identical runs across
// consecutive rows. The outer edges retain the exact, sub-metre kerb line.
function rectangles(area,step,cut){
  const left=Math.floor(area.left/step),right=Math.ceil(area.right/step)
  const top=Math.floor(area.top/step),bottom=Math.ceil(area.bottom/step)
  const boxes=[]
  let previous=new Map()
  for(let j=top;j<bottom;j++){
    const row=new Map()
    for(let i=left;i<right;){
      if(cut(i,j)){i++;continue}
      const start=i++
      while(i<right&&!cut(i,j))i++
      const end=Math.min(area.right,i*step),old=previous.get(start)
      const r=old?.right===end?old:{
        left:Math.max(area.left,start*step),right:end,top:Math.max(area.top,j*step)
      }
      if(r!==old)boxes.push(r)
      r.bottom=Math.min(area.bottom,(j+1)*step)
      row.set(start,r)
    }
    previous=row
  }
  return boxes
}

function edges({p,s,q}){
  const turn=Math.abs((q?.y||0)**2-.5)<.001
  const w=(turn?s.z:s.x)*.5,d=(turn?s.x:s.z)*.5
  return {left:p.x-w,right:p.x+w,top:p.z-d,bottom:p.z+d}
}

function layer(bounds,c,y,h,ph){
  return {...bounds,boxes:new Map([[id(bounds),c]]),y,h,owner:ph.targets.get(c.handle)}
}

// Distant parcels keep their previous collider handles and sleeping bodies.
function rebuildFlat(ph,surface,step,cut){
  const next=new Map()
  for(const a of rectangles(surface,step,cut)){
    const k=id(a)
    let c=surface.boxes.get(k)
    if(c)surface.boxes.delete(k)
    else if(surface.outline){
      c=plinth(ph,surface,a)
      if(!c)continue
    }
    else c=ph.solid(vec((a.left+a.right)*.5,surface.y,(a.top+a.bottom)*.5),
      vec(a.right-a.left,surface.h,a.bottom-a.top),surface.owner)
    next.set(k,c)
  }
  for(const c of surface.boxes.values())ph.release(c)
  surface.boxes=next
}

function makePatch(x,z,land,layers,foundations){
  const area={left:Math.max(x,land.left),right:Math.min(x+span,land.right),
    top:Math.max(z,land.top),bottom:Math.min(z+span,land.bottom)}
  const p={x,z,land,area,twin:null,high:-Infinity,vertices:new Float32Array(count*3),mask:new Float32Array(count),
    base:new Float32Array(count),strength:new Float32Array(count),cells:new Uint8Array(span*span)}
  const pavement=layers.filter(a=>intersects(a,area))
  const padding={left:x-4,right:x+span+4,top:z-4,bottom:z+span+4}
  const walls=foundations.filter(a=>intersects(a,padding))
  for(let j=0;j<=span;j++)for(let i=0;i<=span;i++){
    const k=i+j*stride,u=x+i,v=z+j
    let base=0
    for(const a of pavement)if(inside(a,u,v)&&(!a.outline||inOutline(a.outline,u,v)))base=Math.max(base,a.y+a.h*.5)
    p.vertices[k*3]=u
    p.vertices[k*3+1]=p.base[k]=base
    p.vertices[k*3+2]=v
    // Reserve a full neutral cell at foundations so no sloping triangle
    // extends underneath a supported wall or breaks into the channel.
    let edge=coast(land,u,v)
    for(const b of walls)edge=Math.min(edge,distance(b,u,v))
    p.strength[k]=smooth((edge-1)/(FADE-1))
  }
  return p
}

export function carve(p,bowl){
  const {x,z,radius,depth}=bowl,phase=(x*.091+z*.13)%6.28
  let changed=false
  for(let k=0;k<count;k++){
    if(!p.strength[k])continue
    const u=p.vertices[k*3],v=p.vertices[k*3+2]
    const dx=u-x,dz=v-z,d2=dx*dx+dz*dz
    if(d2>=radius*radius)continue
    const r=Math.sqrt(d2)/radius,angle=Math.atan2(dz,dx),rough=noise(u,v)
    const teeth=.031*Math.sin(angle*5+phase)+.022*Math.cos(angle*9-phase)+.024*rough
    const t=r*(1+smooth((r-.21)/.62)*(.078+teeth))
    if(t>=1)continue
    const weight=p.strength[k],mask=weight*(1-smooth((t-.86)/.14))
    // A broad rounded bowl transitions into fragmented ejecta. Keep
    // chipped edges on the rim while leaving the central descent smooth.
    const rim=smooth(1-Math.abs(t-.853)/.147)*(.322+.17*rough+.081*Math.sin(angle*11+phase))
    const cut=depth*Math.min(1,(1-smooth(t/.875))*(1+.029*rough*r))
    const delta=weight*(rim-cut),old=p.vertices[3*k+1]-p.base[k]
    // A fresh hit never raises an already excavated floor. Its outward
    // moving wall progressively consumes the old raised lip.
    const next=old>=0&&delta>0?Math.max(old,delta):Math.min(old,delta)
    const y=Math.fround(p.base[k]+next),m=Math.fround(Math.max(p.mask[k],mask))
    if(y===p.vertices[3*k+1]&&m===p.mask[k])continue
    p.vertices[3*k+1]=y
    p.mask[k]=m
    // Conservative bound. A later cut can lower the old high point.
    if(y>p.high)p.high=y
    changed=true
  }
  return changed
}

function triangulate(p,ph,owner){
  const indices=[],{area,x,z,mask,cells}=p
  let added=0
  // The sides of a dam lie half a metre off the lattice. Nothing is cut there.
  for(let j=Math.ceil(area.top-z);j<area.bottom-z;j++)for(let i=Math.ceil(area.left-x);i<area.right-x;i++){
    const k=j*stride+i
    if(!(mask[k]||mask[k+1]||mask[k+stride]||mask[k+stride+1]))continue
    if(!cells[j*span+i]){cells[j*span+i]=1;added++}
    indices.push(k,k+stride,k+1,k+1,k+stride,k+stride+1)
  }
  p.indices=Uint32Array.from(indices)
  // The rendered triangles are also the precise collision surface. Flat
  // rectangles fill the rest of the patch at road level, under the paving.
  const verts=Array.from(p.vertices)
  for(const a of rectangles(area,1,(i,j)=>cells[(j-z)*span+(i-x)])){
    const k=verts.length/3
    verts.push(a.left,0,a.top,a.right,0,a.top,a.left,0,a.bottom,a.right,0,a.bottom)
    indices.push(k,k+2,k+1,k+1,k+2,k+3)
  }
  if(p.collider)ph.release(p.collider)
  p.collider=ph.groundMesh(Float32Array.from(verts),Uint32Array.from(indices),owner)
  return added
}

function interpolate(array,k,s,u,v){
  if(u+v<=1)return (1-u-v)*array[k]+u*array[k+s]+v*array[k+stride*s]
  return (u+v-1)*array[k+(stride+1)*s]+(1-u)*array[k+stride*s]+(1-v)*array[k+s]
}

export class Craters{
  constructor(arena,cellLimit=maxCells){
    this.physics=arena.physics
    this.physics.craters=this
    this.list=[]
    this.patches=new Map()
    this.cellCount=0
    this.cellLimit=clamp(Math.floor(cellLimit),0,maxCells)
    this.layers=[]
    this.floors=new Floors()
    this.land=new Map()
    this.foundations=(arena.city?.towers||[]).map(b=>({
      left:b.x-b.w*.5,right:b.x+b.w*.5,top:b.z-b.d*.5,bottom:b.z+b.d*.5
    }))
    this.revision=0
  }
  // Where the feet of the crowd find it, solid or not, see mounting.js.
  lay(a){this.floors.add(a,edges(a))}
  // `laid` tells that lay() has seen it already.
  mount(a,owner,laid=false){
    const ph=this.physics
    if(!laid)this.lay(a)
    // The shoulder of a road leans. It lies outside of the flat land and stays whole.
    if(Math.abs(a.q.x)+Math.abs(a.q.z)>.01)return ph.solid(a.p,a.s,owner,a.q)
    if(a.shape!=='drum')return this.register(a,ph.solid(a.p,a.s,owner,a.q))
    const outline=drumOutline(a)
    const c=plinth(ph,{outline,y:a.p.y,h:a.s.y,owner})
    return this.register(a,c,outline)
  }
  register(a,c,outline=null){
    const surface=layer(edges(a),c,a.p.y,a.s.y,this.physics)
    surface.outline=outline
    this.layers.push(surface)
    return c
  }
  hit(p,radius,first=true){
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z)||!Number.isFinite(radius)||radius<=0)return null
    const land=landAt(p.x,p.z,1.25),hill=land===NATURE,level=hill?groundAt(p.x,p.z):0
    if(!land||!hill&&!this.groundOf(land))return null
    if(p.y>level+3||p.y<level-maxDepth-.1||this.foundations.some(b=>inside(b,p.x,p.z)))return null
    // Every square that the bowl may cut needs its paving.
    this.physics.mounting?.reach(p,(maxRadius+span)*1.5)
    let target=-1,nearest=Infinity
    for(const [i,b] of this.list.entries()){
      if(!b.depth)continue        // rock on a road, see country.js
      const d=(b.x-p.x)**2+(b.z-p.z)**2
      if(d<nearest&&d<(b.radius*.62)**2){nearest=d;target=i}
    }
    // Keep all existing damage. Gradually reduce the small satellite
    // impacts as the terrain approaches its maximum triangle budget.
    const scale=first?1:1-.45*smooth((this.cellCount/Math.max(1,this.cellLimit)-.5)/.43)
    const reach=clamp(radius*(first?.54:.409)*scale,2.95,maxRadius)
    const depth=clamp(radius*(first?.19:.121)*scale,.79,maxDepth)
    // Each positive lattice node can touch one more cell on either axis.
    // Bound a new footprint by its enclosing square before editing any
    // shared vertices. Already excavated cells can always deepen.
    const room=(Math.floor(Math.sqrt(this.cellLimit-this.cellCount))-2)*.5
    let old=this.list[target],bowl
    if(old){
      const spread=old.radius+(first?1.12:.45)+.125*(maxRadius-old.radius)
      bowl={
        x:old.x,z:old.z,
        radius:Math.max(old.radius,Math.min(room,maxRadius,Math.max(reach,spread))),
        depth:Math.min(maxDepth,Math.max(depth,old.depth+(first?.53:.239)+.15*(maxDepth-old.depth)))
      }
      if(bowl.depth===old.depth&&bowl.radius===old.radius){
        // A capped basin can still have a shallow wall. Let the actual
        // contact cut a new pocket there, just like a strike outside the
        // merge radius. Keep impacts on the exhausted bottom allocation-free.
        const floor=(this.heightAt(p.x,p.z)??level)-level
        if(nearest<1||floor<=-Math.min(depth,reach*.5,room*.5))return null
        old=null
      }
    }
    if(!old){
      if(room<2.95||this.list.length>=maxSites)return null
      const r=Math.min(room,reach)
      bowl={x:p.x,z:p.z,radius:r,depth:Math.min(depth,r*.5)}
    }
    const changed=[]
    let edited=this.dig(land,bowl,changed)
    if(!hill)for(const other of joined.get(land))edited=this.dig(other,bowl,changed)||edited
    if(!edited)return null
    for(const surface of this.paving(changed))this.repave(surface)
    if(old)this.list[target]=bowl
    else this.list.push(bowl)
    this.revision++
    return bowl
  }
  // The slabs over squares that have just been cut, and their new edge.
  paving(changed){return changed.length?this.layers.filter(surface=>changed.some(a=>intersects(a,surface))):[]}
  repave(surface){
    rebuildFlat(this.physics,surface,1,(i,j)=>{
      for(let p=this.patches.get(key(i,j));p;p=p.twin)if(p.cells[(j-p.z)*span+(i-p.x)])return 1
      return 0
    })
  }
  // The slab of a land, from its first crater on.
  groundOf(land){
    let ground=this.land.get(land)
    if(!ground){
      const c=this.physics.landColliders.get(land)
      if(!c)return null
      this.land.set(land,ground=layer(land,c,-2,4,this.physics))
    }
    return ground
  }
  // The part of a square of the lattice that belongs to one land. Where a dam
  // meets its shore a square has two of them, at a corner of the airport three. The
  // second hangs on the first, and the third on the second.
  patchOf(k,land){
    let p=this.patches.get(k)
    while(p&&p.land!==land)p=p.twin
    return p
  }
  addPatch(k,patch){
    let last=this.patches.get(k)
    while(last?.twin){
      last=last.twin
      k+=.25
    }
    if(last)last.twin=patch
    this.patches.set(last?k+.25:k,patch)
  }
  // Takes the bowl out of the ground of one land. The outlines of what has
  // been cut for the first time go into `changed`. A very large bowl is cut one
  // square after the other, `only` {x,z}, see reactor-bowl.js.
  dig(land,bowl,changed,only=null){
    if(land===NATURE)return digHill(this,bowl)
    const ph=this.physics,edge=bowl.radius+1
    if(bowl.x+edge<=land.left||bowl.x-edge>=land.right||bowl.z+edge<=land.top||bowl.z-edge>=land.bottom)return false
    const ground=this.groundOf(land)
    if(!ground)return false
    let opened=false,edited=false
    for(let x=Math.floor((bowl.x-edge)/span)*span;x<=bowl.x+edge;x+=span){
      for(let z=Math.floor((bowl.z-edge)/span)*span;z<=bowl.z+edge;z+=span){
        if(x>=land.right||z>=land.bottom||x+span<=land.left||z+span<=land.top||only&&(x!==only.x||z!==only.z))continue
        const k=key(x,z),existing=this.patchOf(k,land)
        const patch=existing||makePatch(x,z,land,this.layers,this.foundations)
        if(!carve(patch,bowl))continue
        edited=true
        if(!existing){
          opened=true
          this.addPatch(k,patch)
        }
        const added=triangulate(patch,ph,ground.owner)
        patch.version=this.revision+1
        if(added){
          this.cellCount+=added
          changed.push(patch.area)
        }
      }
    }
    if(opened){
      rebuildFlat(ph,ground,span,(i,j)=>!!this.patchOf(i*256+j,land))
      ph.landColliders.delete(land)
    }
    return edited
  }
  sample(x,z,height){
    let p=this.patches.get(key(x,z))
    while(p&&(!inside(p.area,x,z)||p.hill&&p.twin&&flatAt(x,z)))p=p.twin
    if(!p)return height?null:0
    const i=Math.floor(x),j=Math.floor(z),k=(j-p.z)*stride+(i-p.x)
    const mask=interpolate(p.mask,k,1,x-i,z-j)
    if(!height)return mask
    return mask>0?interpolate(p.vertices,3*k+1,3,x-i,z-j):null
  }
  heightAt(x,z){return this.sample(x,z,true)}
  maskAt(x,z){return this.sample(x,z,false)}
  // A crest may sit between all four corners of a slab. Only inspect
  // changed vertices directly under the low hulls near the excavation.
  // The actual rotated box, not its footprint, must contain the vertex.
  peakContact({p,hulls,frame},at,depth){
    const basis=frame.basis
    // Keep an intact corner landing, including the harbour datum.
    if(depth>=0&&!this.maskAt(at.x,at.z))return -1
    let best=depth,budget=4096
    for(const h of hulls){
      const cy=p.y+h.offset.y,low=cy-h.y
      if(low>1)continue
      const cx=p.x+h.offset.x,cz=p.z+h.offset.z
      const w=h.x??frame.x,d=h.z??frame.z
      const left=Math.ceil(cx-w),right=Math.floor(cx+w)
      const back=Math.ceil(cz-d),front=Math.floor(cz+d)
      for(let u=Math.floor(left/span)*span;u<=right;u+=span){
        for(let v=Math.floor(back/span)*span;v<=front;v+=span){
          for(let a=this.patches.get(key(u,v));a;a=a.twin){
            if(a.high<low)continue
            const endX=Math.min(right,u+span-1),endZ=Math.min(front,v+span-1)
            for(let z=Math.max(back,v);z<=endZ;z++){
              let k=(z-v)*stride+Math.max(left,u)-u
              nodes:for(let x=Math.max(left,u);x<=endX;x++,k++){
                if(--budget<0)return best
                if(!a.mask[k])continue
                const y=a.vertices[3*k+1]
                if(y<low+Math.max(0,best))continue
                // Find the vertical translation that clears this vertex
                // through whichever downward face it intersects first.
                let lift=Infinity
                for(let i=0;i<3;i++){
                  const n=basis[i],extent=i===0?h.half.x:i===1?h.half.y:h.half.z
                  const local=(x-cx)*n.x+(y-cy)*n.y+(z-cz)*n.z
                  if(Math.abs(local)>extent)continue nodes
                  if(Math.abs(n.y)>1e-7)lift=Math.min(lift,(extent+Math.sign(n.y)*local)/Math.abs(n.y))
                }
                if(lift>best){
                  best=lift
                  at.set(x,y,z)
                }
              }
            }
          }
        }
      }
    }
    return best
  }
}
