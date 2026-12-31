import {MAT,TAU,vec,quat,part,seeded,clamp} from './common.js'

const X=vec(1),Y=vec(0,1),Z=vec(0,0,1)
const axes=['x','y','z']

// Clip the front skin of an actual upright. Work in the original member's
// frame so a second shot can deepen the cone across an earlier cut line.
// The retained boxes also become the surfaces seen by the next weapon ray.
function subtract(tile,root,inv,lo,hi,order){
  const parts=[]
  for(const a of tile.parts){
    if(a!==root&&a.cutFrom!==root){parts.push(a);continue}
    const c=a.p.clone().sub(root.p).applyQuaternion(inv)
    const min=c.clone().addScaledVector(a.s,-.5),max=c.clone().addScaledVector(a.s,.5)
    if(axes.some(k=>max[k]<lo[k]+.0001||min[k]>hi[k]-.0001)){
      parts.push(a)
      continue
    }
    const keep=(k,lower,upper)=>{
      if(upper-lower<.001)return
      const s=max.clone().sub(min),p=min.clone().lerp(max,.5)
      s[k]=upper-lower
      p[k]=(lower+upper)*.5
      p.applyQuaternion(root.q).add(root.p)
      parts.push({...root,s,p,cutFrom:root})
    }
    for(const k of order){
      keep(k,min[k],lo[k])
      keep(k,hi[k],max[k])
      min[k]=Math.max(min[k],lo[k])
      max[k]=Math.min(max[k],hi[k])
    }
  }
  tile.parts=parts
}

function hollow(tile,root,pit){
  const inv=root.q.clone().invert()
  const n=pit.normal.clone().applyQuaternion(inv)
  const w=axes.find(k=>Math.abs(n[k])>.998)
  if(!w)return false
  const [u,v]=axes.filter(k=>k!==w),side=Math.sign(n[w])
  const center=pit.p.clone().sub(root.p).applyQuaternion(inv)
  const x=X.clone().applyQuaternion(pit.q).applyQuaternion(inv)
  const y=Y.clone().applyQuaternion(pit.q).applyQuaternion(inv)
  const span=k=>Math.hypot(x[k]*pit.a,y[k]*pit.b)
  const scale=Math.min(1,.48*root.s[u]/span(u),.48*root.s[v]/span(v))
  pit.a*=scale
  pit.b*=scale
  center[w]=side*root.s[w]*.5
  for(const k of [u,v]){
    const edge=root.s[k]*.5-span(k)*.89
    center[k]=clamp(center[k],-edge,edge)
  }
  pit.p.copy(center).applyQuaternion(root.q).add(root.p)
  // Pellets leave marks on a bay as well, and those have no pit.
  const earlier=tile.parts.find(a=>a.pit?.root===root&&a.pit.normal.dot(pit.normal)>.96&&
    a.pit.p.distanceToSquared(pit.p)<pit.a*pit.a*.74)
  if(earlier)tile.parts=tile.parts.filter(a=>a.pit!==earlier.pit)
  pit.depth=Math.min(root.s[w]*.45,pit.depth+(earlier?.pit.depth??0)*.62)
  const lo=center.clone(),hi=center.clone()
  lo[w]-=side>0?pit.depth:.01
  hi[w]+=side<0?pit.depth:.01
  // Two offset cuts leave an uneven shoulder at the mouth, oriented
  // along the projected direction of entry. The backing stays continuous.
  for(const sign of [-1,1]){
    for(const k of [u,v]){
      const offset=sign*.29*x[k]*pit.a
      const reach=Math.hypot(.68*x[k]*pit.a,.88*y[k]*pit.b)
      lo[k]=center[k]+offset-reach
      hi[k]=center[k]+offset+reach
    }
    subtract(tile,root,inv,lo,hi,[w,u,v])
  }
  return true
}

export function markColumn(hit,tile,dir){
  const normal=hit.normal.clone().normalize()
  if(normal.lengthSq()<.5)return false
  if(normal.dot(dir)>0)normal.negate()
  const root=hit.part?.pillar?(hit.part.cutFrom||hit.part):null
  const count=tile.boreHits
  const seed=Math.imul(tile.i+1,17431)^Math.imul(tile.j+1,6823)^Math.round(hit.p.y*107)^count
  const rng=seeded(seed)
  const incidence=clamp(-dir.dot(normal),0,1)
  const q=quat().setFromUnitVectors(Z,normal)
  const local=dir.clone().applyQuaternion(q.clone().invert())
  const angle=incidence>.996?rng()*TAU:Math.atan2(local.y,local.x)
  q.multiply(quat().setFromAxisAngle(Z,angle))
  const a=(.081+.026*count)*clamp(1.11/Math.sqrt(incidence+.04),1,2.53)
  const b=.068+.019*count
  const p=hit.p.clone().addScaledVector(X.clone().applyQuaternion(q),a*(1-incidence)*.21)
  const pit={p,a,b,q,root,normal,depth:.016+.024*count+.032*incidence}
  const carved=!!root&&hollow(tile,root,pit)
  if(!carved)pit.depth=0
  const add=(u,v,h,w,d,thickness,color,turn,shape)=>{
    const at=vec(u*pit.a,v*pit.b,h).applyQuaternion(q).add(pit.p)
    const tilt=q.clone().multiply(quat().setFromAxisAngle(Z,turn))
    const item=part(at.x,at.y,at.z,w,d,thickness,color,MAT.WALL,tilt,shape)
    item.pit=pit
    item.detail=item.cosmetic=item.pitting=true
    tile.parts.push(item)
  }
  // The soot layer lies just in front of the bottom of the recess. The
  // staggered chips are brightest and shallowest at the exposed lip.
  const recess=-pit.depth+.002
  add(0,0,recess,pit.a*1.91,pit.b*1.84,.004,0x443832,.04,'rock')
  add(-.08,.04,recess+.003,pit.a*1.46,pit.b*1.25,.004,0x191819,0,'glass')
  const lip=6+count*2
  for(let i=0;i<lip;i++){
    const t=TAU*(i+rng()*.51)/lip
    const radius=.75+rng()*.23
    const x=radius*Math.cos(t),y=radius*Math.sin(t)
    const bevel=pit.depth*(.4+rng()*.59)
    const tint=rng()<.36?0x56493e:rng()<.52?0xb7a990:0x857663
    const along=Math.hypot(pit.a*Math.sin(t),pit.b*Math.cos(t))
    add(x,y,-bevel*.46+.002,along*(.48+rng()*.66),pit.b*(.35+rng()*.45),
      bevel+.005,tint,Math.atan2(pit.b*Math.cos(t),-pit.a*Math.sin(t)),rng()<.5?'glass':'rock')
  }
  return carved
}
