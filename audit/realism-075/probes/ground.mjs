// Original 0.7.4 ground probe, extended to handle zero missed contacts.
// Preserve the old worst location as a control even once it is fixed.
// Run from the project root through the shared one-process guard.
import {Arena} from '../../../src/game/arena.js'
import {vec, ID, MAT} from '../../../src/game/common.js'
import {Physics} from '../../../src/game/physics.js'
import {Craters} from '../../../src/game/craters.js'
import {Player} from '../../../src/game/player.js'
import {deposit,settleRuins,MAX_RUINS} from '../../../src/game/ruins.js'
import {ruinParts} from '../../../src/game/ruin-model.js'
import {destination} from '../../../src/game/navigation.js'
import {leadPath} from '../../../src/game/sighting.js'
import {fallImpact} from '../../../src/game/structure.js'

await Physics.ready()
const down=vec(0,-1), results={}
const hit=(a,x,z=0)=>a.physics.ray(vec(x,12,z),down,40)
const y=(a,x,z=0)=>hit(a,x,z).p.y
const make=()=>{
  const a={physics:new Physics(),city:{towers:[]},time:0,ruinOwners:new Set(),ruins:[],ruinRevision:0,settling:new Set()}
  a.craters=new Craters(a)
  return a
}
const settle=a=>{
  for(let i=0;i<500;i++){
    a.time+=.125
    settleRuins(a)
    if(!a.settling.size)return
  }
  throw Error('settling exceeded probe budget')
}
const run=(fn,arena=make())=>{
  try{fn(arena)}finally{if(arena.dispose)arena.dispose();else arena.physics.dispose()}
}

// Actual city geometry and colliders. Stay clear of sculpture and trees.
// The plaza drum lies strictly inside a circle of radius 6.
run(a=>{
  const drum=a.city.fixed.find(t=>t.mat===MAT.CONCRETE&&t.shape==='drum'&&t.p.x===28&&t.p.z===84)
  const paving=a.city.fixed.find(t=>t.mat===MAT.PAVING&&t.p.x===28&&t.p.z===84)
  const survey=(x,z)=>{
    const ray=hit(a,x,z), street=destination(a,x,z,'street')
    return {x,z,radius:Math.hypot(x-28,z-84),hit:ray.obj.kind,top:ray.p.y,streetEye:street?.p.y,relocated:street?.adjusted}
  }
  const walk=z=>{
    const eye=vec(35.9,paving.p.y+paving.s.y/2+1.68,z)
    let minRadius=100
    for(let i=0;i<50;i++){
      a.physics.move(eye,vec(-.08,-.013,0))
      minRadius=Math.min(minRadius,Math.hypot(eye.x-28,eye.z-84))
    }
    return {z,endX:eye.x,endY:eye.y,minRadius}
  }
  results.plaza={renderShape:drum.shape,radius:drum.s.x/2,pavingHeight:paving.p.y+paving.s.y/2,
    corners:[-5.5,5.5].flatMap(dx=>[-5.5,5.5].map(dz=>survey(28+dx,84+dz))),
    outside:survey(34.15,89.5),inside:survey(28,89.5),walk:walk(89.5),controlWalk:walk(90.9)}
},new Arena())

// Probe a player cable, then excavate one side of the solid mound.
// Production player actions and terrain methods, no weapons or timing.
run(a=>{
  const x=8.5
  const pile=deposit(a,vec(x),120)
  settle(a)
  const cable=x=>{
    const p=new Player()
    p.eye=vec(x,25,0)
    p.dir=down
    p.action('KeyQ',a,{notify(){}},{play(){}})
    return p
  }
  const onPile=cable(x),onRoad=cable(0),away=cable(-50)
  function read(){
    const at=hit(a,x)
    return {terrain:a.craters.heightAt(x,0)??0,cover:at.obj.kind,top:at.p.y,base:pile.p.y,fill:pile.fill??0,
      attached:onPile.anchor?.obj===pile,tip:onPile.tether?.y,gap:at.p.y-onPile.tether?.y,
      streetAttached:!!onRoad.tether,remoteAttached:!!away.tether}
  }
  const rows=[read()]
  for(let n=0;n<3;n++){
    a.craters.hit(hit(a,0).p,17,true)
    settle(a)
    for(const p of [onPile,onRoad,away])p.followAnchor(a.craters)
    rows.push(read())
  }
  results.grapple={pileX:x,volume:pile.volume,rows}
})

// Only full box-shaped fragments. Compute exact vertical ray entry by
// inverse-rotating rays into each part. A closer rock could increase
// the discrepancy, but it cannot erase a nearer box crossing the ray.
run(a=>{
  const pile=deposit(a,vec(),120)
  settle(a)
  const boxes=ruinParts(pile,0).filter(b=>b.shape==='box').map(b=>{
    const inv=b.q.clone().invert()
    return {...b,inv,direction:down.clone().applyQuaternion(inv)}
  })
  const sample=(x,z)=>{
    const pt=vec(x,12,z), surface=hit(a,x,z)
    let top=-Infinity,part,plate=null
    for(const b of boxes){
      const o=pt.clone().sub(b.p).applyQuaternion(b.inv)
      let enter=0,exit=40
      for(const k of ['x','y','z']){
        const h=b.s[k]*.5,dir=b.direction[k]
        if(Math.abs(dir)<1e-8){
          if(Math.abs(o[k])>h){exit=-1;break}
          continue
        }
        const t0=(-h-o[k])/dir,t1=(h-o[k])/dir
        enter=Math.max(enter,Math.min(t0,t1))
        exit=Math.min(exit,Math.max(t0,t1))
      }
      if(enter<exit&&12-enter>top){top=12-enter;part=b}
      if(b.plate&&exit-enter>=.1&&12-enter>(plate?.top??-Infinity)){
        plate={x,z,top:12-enter,bottom:12-exit,partSize:b.s.toArray(),collisionY:surface.p.y,
          collisionKind:surface.obj.kind,gap:12-enter-surface.p.y}
      }
    }
    if(!part)return
    return {x,z,boxTop:top,collisionY:surface.p.y,collisionKind:surface.obj.kind,gap:top-surface.p.y,
      partSize:part.s.toArray(),isPlate:!!part.plate,beam:!!part.beam,plate}
  }
  let worst=null,boxHits=0,aboveHalf=0,aboveOne=0
  let worstPlate=null,plateHits=0,plateHalf=0,plateOne=0
  for(let i=-30;i<=30;i++)for(let j=-30;j<=30;j++){
    const p=sample(i*.25,j*.25)
    if(!p)continue
    boxHits++
    if(p.gap>.5)aboveHalf++
    if(p.gap>1)aboveOne++
    if(!worst||p.gap>worst.gap)worst=p
    if(p.plate){
      plateHits++
      if(p.plate.gap>.5)plateHalf++
      if(p.plate.gap>1)plateOne++
      if(!worstPlate||p.plate.gap>worstPlate.gap)worstPlate=p.plate
    }
  }
  results.rubble={volume:pile.volume,size:pile.s.toArray(),steps:pile.steps.length,
    grid:61*61,spacing:.25,boxCount:boxes.length,boxHits,aboveHalf,aboveOne,worst,
    plateCount:boxes.filter(b=>b.plate).length,plateHits,plateHalf,plateOne,worstPlate}
  const top=y(a,0)
  for(let i=0;i<MAX_RUINS+4;i++)deposit(a,vec(-186+i%13*30,0,-184+Math.floor(i/13)*29),12)
  settle(a)
  const after=hit(a,0)
  results.budget={limit:MAX_RUINS,piles:a.ruins.length,topBefore:top,topAfter:after.p.y,same:after.obj===pile,
    colliders:a.physics.scene.colliders.len(),tracked:a.physics.targets.size,allStepsValid:pile.colliders.every(c=>c.isValid())}
})

// Isolated crater fixture. Compare actual lead-rock collision with the
// excavation API at two offsets on the same mature crater wall.
run(a=>{
  const f=a.craters
  const strike=(x,z)=>{
    const dest=hit(a,x,z).p
    const shot=leadPath(dest,0)
    const impact=a.physics.ray(shot.p,shot.v.clone().normalize(),400)
    const before=y(a,x,z),rev=f.revision
    const changed=f.hit(impact.p,17,true)
    return {x,z,contact:impact.p.toArray(),kind:impact.obj.kind,before,after:y(a,x,z),edited:!!changed,revisionDelta:f.revision-rev}
  }
  const first=strike(0,0)
  for(let i=0;i<11;i++)f.hit(hit(a,0).p,17,true)
  const mature=f.list[0],cells=f.cellCount
  let maxError=0,count=0
  for(let x=-20;x<=20;x+=2)for(let z=-20;z<=20;z+=2){
    maxError=Math.max(maxError,Math.abs(y(a,x,z)-(f.heightAt(x,z)??0)))
    count++
  }
  const center=strike(0,0),inside=strike(14.24,0),outside=strike(14.28,0)
  results.craters={first,mature,cells,limit:f.cellLimit,count,maxError,center,inside,outside,centerAfter:y(a,0)}
})

// A broad, axis-aligned falling hull alongside an open road crater.
// Compare the production contact solver with point samples of its bottom.
run(a=>{
  const f=a.craters
  f.hit(vec(),17,true)
  const probe=(x,z,w,d,bottom)=>{
    const h={half:vec(w*.5,2,d*.5),offset:vec(),y:2}
    const s={p:vec(x,2+bottom,z),q:ID,hulls:[h],frame:{low:vec(0,-2),bottom:h,
      basis:[vec(1),vec(0,1),vec(0,0,1)],x:w*.5,z:d*.5}}
    const result=fallImpact(s,[],[],null,[],[],f)
    let peak=-Infinity,at=null
    for(let i=Math.ceil(x-w*.5);i<=x+w*.5;i++)for(let j=Math.ceil(z-d*.5);j<=z+d*.5;j++){
      const ground=f.heightAt(i,j)??0
      if(ground>peak){peak=ground;at=[i,j]}
    }
    return {x,z,w,d,bottom,terrainPeak:peak,point:at,rayY:y(a,...at),overlap:peak-bottom,detected:!!result,correction:result?.correction,contact:result?.at?.toArray()}
  }
  let worst=null,missed=0,hits=0,clear=0,early=0
  for(const x of [0,2,4,6,8])for(const z of [0,1,2,3,4]){
    const p=probe(x,z,10.4,8,.17)
    if(p.overlap>=0){
      if(p.detected)hits++
      else{
        missed++
        if(!worst||worst.overlap<p.overlap)worst=p
      }
    }else if(p.detected)early++
    else clear++
  }
  results.hull={survey:{hits,missed,clear,early},worst,baselinePoint:probe(2,0,10.4,8,.17),lower:probe(2,0,10.4,8,.1),clear:probe(2,0,10.4,8,.8)}
})
console.log(JSON.stringify(results,(_,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v,2))
