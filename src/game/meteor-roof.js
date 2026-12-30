import {ID,MAT,UP,clamp,seeded,vec} from './common.js'
import {fracture} from './structure.js'
import {pruneRoof} from './roof-support.js'

// The setbacks are carried on broad transfer decks. Cropping a deck at
// the bay edges can leave a narrow rim supporting a complete stack. Once
// less than a quarter of its bearing area remains, release that stage and
// everything above it, including the edge piers and their light strips.
function releaseSetbacks(b,loose){
  const stages=new Map()
  for(const a of loose)if(a.mat===MAT.DECO){
    const level=a.p.y-a.s.y*.5
    const area=stages.get(level)??{lost:0,held:0}
    area.lost+=a.s.x*a.s.z
    stages.set(level,area)
  }
  for(const a of b.crown)if(a.mat===MAT.DECO){
    const area=stages.get(a.p.y-a.s.y*.5)
    if(area)area.held+=a.s.x*a.s.z
  }
  // Remember each bearing before the first hit. A second puncture on
  // the opposite side must count against the same deck capacity.
  const capacity=b.setbackAreas??=new Map()
  let base=Infinity
  for(const [level,{held,lost}] of stages){
    if(!capacity.has(level))capacity.set(level,held+lost)
    if(held<capacity.get(level)*.25)base=Math.min(base,level)
  }
  if(!Number.isFinite(base))return
  b.crown=b.crown.filter(a=>{
    if(a.p.y<base)return true
    loose.push(a)
    return false
  })
}

// A spire can stand almost 80 m above the last occupied floor. The
// pressure front is still centred at the actual contact. Only the struck
// building takes a second, attenuated load through its roof supports.
export function roofStrike(b,hit,radius,dir,tiles){
  if(!b.rows.length||(!hit.roof&&hit.p.y<b.top-.3))return
  const {p,part}=hit
  const foot=p.clone().setY(b.top)
  if(part?.shape==='rod'&&Math.abs(part.q.w)>.999){
    foot.x=part.p.x
    foot.z=part.p.z
  }
  const height=Math.max(0,p.y-b.top)
  if(height>.3){
    const center=foot.clone()
    if(dir)center.addScaledVector(dir,radius*.14)
    center.y=b.top-radius*.28
    // Narrow steelwork sheds some energy but cannot arrest the incoming
    // mass. The lead can still reach the perimeter frame of a 31 m tower.
    const reach=radius*(.98-.07*clamp(height/56,0,1))
    // fracture only returns live bays. The two fronts share one wound,
    // score event and failure calculation even where they overlap.
    tiles.push(...fracture(b,center,reach))
  }
  if(!tiles.length)return
  const loose=pruneRoof(b,b.rows.at(-1),part)
  if(b.landmark&&loose.length)releaseSetbacks(b,loose)
  return {hit,foot,loose,height}
}

// Keep the recognisable pieces nearest the strike, including the metal
// collars. Long masts split along their actual axis. Large enclosure boxes
// represent air as well as cladding, so emit torn skins from the hit face.
function fragments(loose,hit){
  const parts=[]
  for(const a of loose){
    if(a.cosmetic||a!==hit.part&&a.s.lengthSq()<1.2)continue
    const {q,shape,mat}=a
    const rod=shape==='rod'&&a.s.x>.15&&a.s.y>5
    const drum=shape==='drum'&&mat===MAT.LOUVER
    const masonry=mat===MAT.DECO
    const n=rod?Math.ceil(a.s.y/4.8):1
    for(let i=0;i<n;i++){
      const s=a.s.clone(),p=a.p.clone()
      if(rod){
        s.y/=n
        p.add(vec(0,(i+.5-n*.5)*s.y).applyQuaternion(q))
      }else if(!drum){
        s.clampScalar(.09,4.35)
        if(masonry)s.y=Math.min(s.y,1.22)
        const offset=hit.p.clone().sub(p).applyQuaternion(q.clone().invert())
        const margin=a.s.clone().sub(s).multiplyScalar(.5).max(vec())
        for(const k of ['x','y','z'])offset[k]=clamp(offset[k],-margin[k],margin[k])
        p.add(offset.applyQuaternion(q))
      }
      // Wide boxes are clipped into new pieces when their bay fails, so
      // a fragment next to the contact need not preserve object identity.
      const distance=p.distanceToSquared(hit.p)
      const rank=a===hit.part||distance<16?0:rod||drum?1:masonry||a.pillar?2:3
      const piece={...a,p:vec(),s,q:ID}
      if(masonry){piece.shape='slabA';piece.mat=MAT.WALL}
      parts.push({p,s,q,piece,masonry,rank,distance})
    }
  }
  return parts.sort((a,b)=>a.rank-b.rank||a.distance-b.distance)
}

export function ejectRoof(arena,b,strike,first){
  const {hit,loose,foot,height}=strike
  const normal=hit.normal||UP
  if(height>2)arena.emit('dust',foot,first?8:5,UP)
  if(!loose.length)return
  arena.emit('spark',hit.p.clone(),first?3.7:2.6,normal)
  // Mark the failed intermediate supports as well as the tip and roof.
  // A tier may have been split into many narrow pieces by previous hits.
  const stages=new Set()
  for(const a of loose){
    if(a.mat!==MAT.DECO||stages.has(a.p.y)||a.p.y<foot.y+8||Math.abs(a.p.y-hit.p.y)<8)continue
    arena.emit('dust',a.p.clone(),first?9:6,UP)
    stages.add(a.p.y)
    if(stages.size===2)break
  }
  const rng=seeded(71*b.index+857*(b.roofRevision||1))
  const limit=first?12:8
  let count=0
  for(const {p,s,q,piece,masonry,distance} of fragments(loose,hit)){
    const angle=rng()*Math.PI*2
    const near=1/(1+Math.sqrt(distance)*.046)
    const v=vec(Math.cos(angle),0,Math.sin(angle)).multiplyScalar((4+rng()*8)*near)
    v.y=-1.4-rng()*6*near
    const volume=s.x*s.y*s.z
    const density=masonry?2.32:piece.mat===MAT.METAL?.55:piece.mat===MAT.LOUVER?.092:1.55
    const mass=clamp(volume*density,.018,28)
    const obj={kind:'rubble',rubble:true,active:true,crushed:true,roofSpall:true,originTower:b,
      p,s,q:q.clone(),parts:[piece],mass,chain:b.failure?.chain,breakUntil:arena.time+.34}
    if(masonry)obj.masonry={tower:b,volume,chain:obj.chain}
    arena.addRubble(obj,v,false)
    obj.body.setAngvel(vec(v.z*.25,rng()-.5,-v.x*.25),true)
    if(++count===limit)break
  }
}
