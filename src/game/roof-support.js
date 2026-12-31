import {ID,MAT as M,UP,clamp,vec} from './common.js'
import {pointVelocity} from './section-contact.js'
import {isTank} from './roof-looks.js'

// Coordinates here are in the original building frame. A tilted roof keeps
// the same attachments, including the endpoints of overhead tension stays.
export function roofTile(b,row,p){
  const i=clamp(Math.floor((p.x-b.x+b.w*.5)/b.dx),0,b.nx-1)
  const j=clamp(Math.floor((p.z-b.z+b.d*.5)/b.dz),0,b.nz-1)
  return row.tiles[i*b.nz+j]
}

// Project a mast to its actual footing even if the ray struck the side
// across a bay boundary. A diagonal stay loads the closer of its two ends.
export function roofFeature(b,a,p){
  const row=b.rows.at(-1)
  let at=p
  if(a.shape==='rod'){
    const axis=UP.clone().applyQuaternion(a.q)
    if(Math.abs(axis.y)>.9999)at=a.p
    else if(Math.abs(axis.y)>.0001){
      const sign=axis.dot(p.clone().sub(a.p))>0?1:-1
      at=a.p.clone().addScaledVector(axis,sign*a.s.y*.5)
    }
  }else if(a.s.x<b.dx&&a.s.z<b.dz)at=a.p
  return {row,tile:roofTile(b,row,at),roof:true,part:a}
}

function breaks(start,length,min,pitch,count){
  const edges=[start]
  for(let i=1;i<count;i++){
    const t=min+pitch*i
    if(t>start+.001&&t<start+length-.001)edges.push(t)
  }
  edges.push(start+length)
  return edges
}

// Split copings, horizontal pipes and broad plant rooms at the exact
// edges of open bays. Keep unbroken runs merged to bound draw/mesh work.
function crop(b,row,a,pipe,kept,loose){
  const depth=pipe?a.s.y:a.s.z
  const xs=breaks(a.p.x-a.s.x*.5,a.s.x,b.x-b.w*.5,b.dx,b.nx)
  const zs=breaks(a.p.z-depth*.5,depth,b.z-b.d*.5,b.dz,b.nz)
  const cells=[]
  for(let i=1;i<xs.length;i++){
    const x=(xs[i]+xs[i-1])*.5
    let active
    for(let j=1;j<zs.length;j++){
      const z=(zs[j]+zs[j-1])*.5
      const live=roofTile(b,row,{x,z}).alive
      if(active?.live===live)active.end=zs[j]
      else{
        active={x,start:zs[j-1],end:zs[j],width:xs[i]-xs[i-1],live}
        cells.push(active)
      }
    }
  }
  if(cells.every(c=>c.live)){kept.push(a);return}
  if(!cells.some(c=>c.live)){loose.push(a);return}
  for(const {x,start,end,width,live} of cells){
    const p=vec(x,a.p.y,(start+end)*.5),s=a.s.clone()
    s.x=width
    s[pipe?'y':'z']=end-start
    ;(live?kept:loose).push({...a,p,s})
  }
}

export function pruneRoof(b,row,hitPart){
  if(!row?.scar||!b.crown.length)return []
  const kept=[],loose=[]
  const live=p=>roofTile(b,row,p).alive
  const feet=b.crown.filter(a=>a.pillar&&a.shape==='rod'&&a.s.y<3)
  const tank=feet.length&&b.crown.find(isTank)
  const supported=tank&&!hitPart?.tankAssembly&&feet.filter(a=>live(a.p)).length>=3
  for(const a of b.crown){
    const {q,s,p}=a
    if(a.tankAssembly&&!supported){
      loose.push(a)
      continue
    }
    let attached=live(p)
    if(a.shape==='rod'){
      const axis=UP.clone().applyQuaternion(q)
      if(Math.abs(axis.z)>.9999&&s.y>3){
        crop(b,row,a,true,kept,loose)
        continue
      }
      if(Math.abs(axis.y)<.9999){
        // A missing anchor releases a whole taut wire. Its midpoint need
        // not sit over a live floor while both ends are still anchored.
        attached=live(p.clone().addScaledVector(axis,-s.y*.5))&&
                 live(p.clone().addScaledVector(axis,s.y*.5))
      }
    // The words on a poster stay with its board, which is one piece.
    }else if(a.shape==='box'&&a.mat!==M.SIGN&&Math.abs(q.w)>.9999&&(s.x>b.dx||s.z>b.dz)){
      crop(b,row,a,false,kept,loose)
      continue
    }
    if(tank&&a.shape!=='rod'&&p.x===tank.p.x&&p.z===tank.p.z)attached=supported
    ;(attached?kept:loose).push(a)
  }
  if(loose.length){
    b.crown=kept
    b.roofRevision=(b.roofRevision||0)+1
  }
  return loose
}

// Detach a bounded sample of identifiable fittings. Severed masts and rails
// become short physical members instead of one long protruding collider.
export function shedRoof(arena,b,parts,span,chain){
  if(!parts?.length)return
  const eligible=parts.filter(a=>!a.cosmetic&&!span?.caughtRoof?.has(a)&&
    (a.shape==='rod'||isTank(a)||a.shape==='barrel'||a.mat===M.LOUVER||a.s.y>.35)&&
    Math.min(a.s.x,a.s.z)<4.5)
  const priority=a=>a.shape==='rod'&&a.s.x>.16&&a.s.y>6?3:a.mat===M.LOUVER||a.shape==='barrel'||isTank(a)?2:a.shape==='rod'?1:0
  eligible.sort((a,b)=>priority(b)-priority(a))
  let count=0
  for(const a of eligible){
    const key=a.s.y>=a.s.x&&a.s.y>=a.s.z?'y':a.s.x>=a.s.z?'x':'z'
    const axis=vec()
    axis[key]=1
    axis.applyQuaternion(a.q)
    const n=Math.ceil(a.s[key]/4.8)
    for(let k=0;k<n&&count<5;k++,count++){
      const s=a.s.clone()
      s[key]/=n
      const p=a.p.clone().addScaledVector(axis,(k+.5-n*.5)*s[key])
      const q=span?span.q.clone().multiply(a.q):a.q.clone()
      if(span)p.sub(span.center).applyQuaternion(span.q).add(span.p)
      const mass=clamp(s.x*s.y*s.z*(a.mat===M.LOUVER?.089:a.mat===M.METAL?.55:1.55),.012,8)
      const piece={kind:'rubble',rubble:true,active:true,crushed:true,p,q,s,mass,
        parts:[{...a,p:vec(),q:ID,s}],roofSpall:true,originTower:b,chain,breakUntil:arena.time+.24}
      const v=span?pointVelocity(span,p):vec(0,-.4)
      v.y=Math.min(1.15,v.y)
      arena.addRubble(piece,v,false)
      piece.body.setAngvel(vec(.24+k*.22,.15,(count%2?1:-1)*.92),true)
    }
    if(count===5)break
  }
}
