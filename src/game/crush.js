import {H, ID, MAT as M, UP, clamp, link, part, rot, seeded, vec} from './common.js'
import {bayLoad} from './masonry.js'
import {roofTile} from './roof-support.js'

const cement=[0x8e8477,0xa4998d,0x726d68,0xb7ab98,0x716b64]
const iron=0x5b453b, frame=0x727370
const spall=(random)=>cement[Math.floor(random()*cement.length)]

// The top and the sheared underside share a footprint, with a different
// break line through the aggregate. Faces are hard shaded at the fracture.
export function brokenSlab(seed){
  const random=seeded(seed),top=[],bottom=[],data=[]
  const rim=[[-.49,-.43],[-.22,-.47],[-.09,-.34],[.10,-.44],[.28,-.38],[.49,-.18],
    [.42,.02],[.48,.14],[.33,.24],[.24,.49],[.01,.39],[-.16,.5],[-.26,.34],[-.5,.18],[-.43,-.14]]
  for(const [x,z] of rim){
    const scale=.8+.23*random()
    top.push(vec(x*scale,.45+.04*random(),z*scale))
    bottom.push(vec(x*scale+random()*.116-.058,-.32-.18*random(),z*scale+random()*.116-.058))
  }
  const face=(a,b,c)=>{
    const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    // Texture coordinates: 1 in the middle of a face and 0 at the broken rim,
    // then 1 on the upper and 0 on the lower face.
    for(const v of [a,b,c])data.push(v.x,v.y,v.z,normal.x,normal.y,normal.z,v.x||v.z?0:1,v.y>0?1:0)
  }
  const t=vec(0,.48,0),b=vec(0,-.48,0)
  for(let i=0;i<rim.length;i++){
    const j=(i+1)%rim.length
    face(t,top[j],top[i])
    face(b,bottom[i],bottom[j])
    face(top[i],top[j],bottom[j])
    face(bottom[j],bottom[i],top[i])
  }
  return new Float32Array(data)
}

// A broken floor carries the cage and the remains of its own perimeter
// panel or core. No façade shader on cut-up panes: that shader draws a
// complete furnished floor and would leave intact rooms on a moving shard.
function slab(s,tile,random,roof){
  const panel=tile.parts.find(a=>a.mat>=M.FACADE&&a.mat<M.ROOF)
  const column=tile.parts.find(a=>a.pillar)
  const w=(.59+.4*random())*s.tower.dx, d=(.54+.43*random())*s.tower.dz
  const depth=Math.min(3.96-(roof?.height??0),
    panel?1.08+random()*1.8:column?1.62+random()*1.2:.49+random()*.42)
  const h=.25+.22*random()
  const top=(depth-h)*.5,edge=d*.4
  const yaw=panel?.q || rot(0,Math.floor(random()*4)*Math.PI*.5)
  const parts=[part(0,top,0,w,h,d,spall(random),M.WALL,ID,random()>.5?'slabA':'slabB')]
  const trim=[]
  if(panel){
    const stone=panel.mat===M.FACADE+2 || panel.mat===M.FACADE+4 || s.tower.residential
    const base=vec(w*(random()-.5)*.51,top,edge)
    const bottom=base.clone().add(vec((random()-.5)*.71,-depth+.14,(random()-.5)*.58))
    parts.push(link(base,bottom,stone?.34:.145,stone?panel.color:frame,stone?M.WALL:M.METAL,'box'))
    parts.push(part(0,top-.24,edge,w*.79,stone?.62:.17,.29,stone?panel.color:frame,
      stone?M.WALL:M.METAL,rot(.09,.04,-.033)))
    if(depth>1.3){
      // A torn sash retains a slanted piece of glazing or masonry.
      parts.push(part(base.x*.55,top-depth*.36,edge-.09,w*(.3+random()*.44),depth*.7,.19,
        stone&&random()<.58?panel.color:0x536571,stone?M.WALL:M.GLASS,
        rot(.16*random(),.09,random()*.57-.29),'glass'))
      trim.push(link(bottom,bottom.clone().add(vec(w*.28,random()*.5-.25,.23)),.076,frame,M.METAL,'box'))
    }
  }else if(column){
    parts.push(part(0,-.08,0,.68,depth,.67,column.color,M.WALL,rot(.16,.11,.08),'slabB'))
    trim.push(part(0,-depth*.44,0,.7,.52,.65,spall(random),M.WALL,ID,'rock'))
  }
  const sign=random()>.5?-1:1
  for(let i=0;i<3;i++){
    const z=(random()-.5)*d*.55
    const end=vec(sign*w*(.41+random()*.24),top-.08*random(),z)
    trim.push(link(vec(sign*w*.21,top-.08,z),end,.046+random()*.035,iron,M.METAL))
    if(i===1)trim.push(link(end,end.clone().add(vec(sign*.3,-random()*.62,.18)),.053,iron,M.METAL))
    trim.push(part(sign*w*(.22+random()*.17),top-h*.44,z,.38+random()*.63,h*1.29,.49+random()*.61,
      spall(random),M.WALL,rot(.2,random(),.16),'rock'))
  }
  const center=tile.slab.p.clone().addScaledVector(UP,-top)
  const p=center.sub(s.center).applyQuaternion(s.q).add(s.p)
  if(roof){
    const inv=yaw.clone().invert()
    // Keep the entire small compressor, cap and fan on the actual bay
    // that supported it. Preserve its world orientation on the torn plate.
    const at=vec(0,top+h*.5,0)
    for(const a of roof.parts){
      parts.push({...a,roofUnit:true,p:a.p.clone().sub(roof.base).applyQuaternion(inv).add(at),
        q:inv.clone().multiply(a.q)})
      s.caughtRoof??=new Set()
      s.caughtRoof.add(a)
    }
  }
  const size=vec(w*.84,depth+(roof?.height??0),d*.82)
  if(roof){
    const casing=parts.find(a=>a.roofUnit&&a.mat===M.LOUVER)
    const side=Math.abs(casing.q.y)>.5&&Math.abs(casing.q.w)>.5
    size.x=Math.max(size.x,side?casing.s.z:casing.s.x)
    size.z=Math.max(size.z,side?casing.s.x:casing.s.z)
    for(const a of [...parts,...trim])a.p.y-=roof.height*.5
    p.addScaledVector(UP.clone().applyQuaternion(s.q),roof.height*.5)
  }
  const {plateMass,frameMass}=bayLoad(s.tower,tile)
  const plate=tile.slab.s, fraction=.69*w*d/(plate.x*plate.z)
  const carried=plateMass*fraction*clamp(h/plate.y,.7,1.12)+frameMass*depth/H*.55
  const mass=clamp(carried+(roof?.42:0),1.2,21)
  return {p,q:s.q.clone().multiply(yaw),parts,fractureParts:trim,s:size,mass,
    kind:'section',rubble:true,active:true,originTower:s.tower,chain:s.chain}
}

// Each spatial load group contributes representative rigid bodies. The finer
// pulverised mass travels with them for later deposits. Only surviving bays
// contribute volume, so pre-existing holes never generate fresh masonry.
export function crushGroup(s,group,index){
  const tiles=group.tiles, n=tiles.length
  const random=seeded(Math.imul(8171,s.tower.index+1)+7481*index+tiles[0].i*43+tiles[0].j)
  const count=n<5?1:n<28?2:3
  const equipment=group.roof.filter(a=>a.mat===M.LOUVER&&a.s.x<3&&a.s.z<3&&a.s.y<1.6)
  const pieces=[]
  for(let i=0;i<count;i++){
    const lo=Math.floor(i*n/count),hi=Math.floor((i+1)*n/count)
    let tile=tiles[lo+Math.floor(random()*(hi-lo))]
    let roof
    for(const a of equipment){
      const owner=roofTile(s.tower,s.layers.at(-1),a.p)
      const idx=tiles.indexOf(owner,lo)
      if(idx<0||idx>=hi||!owner.alive)continue
      tile=owner
      const base=a.p.clone().addScaledVector(UP,-a.s.y*.5)
      const parts=group.roof.filter(t=>t.p.x===base.x&&t.p.z===base.z&&
        t.p.y>=base.y&&t.p.y<base.y+1.9&&t.s.x<3&&t.s.z<3)
      const height=Math.max(...parts.map(t=>t.p.y+t.s.y*.5-base.y))
      roof={base,parts,height}
      break
    }
    const o=slab(s,tile,random,roof)
    let volume=0
    for(let j=lo;j<hi;j++)volume+=bayLoad(s.tower,tiles[j]).volume
    o.masonry={tower:s.tower,volume,chain:s.chain}
    pieces.push(o)
  }
  return pieces
}
