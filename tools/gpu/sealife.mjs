// Who lives in and on the water, always from the side: ducks and swans on the lake,
// the school of dolphins as one of them leaps, alone and beside a boat, a raft that
// goes up, who drifts after a bang, the seals on the beach and the whale. `run.spots` holds the cameras, see lab.js.
const shot=(name,fov=50)=>({shot:name,spot:name,fov})
// The player stands at x, z for some seconds. Only the animals go on.
const stand=(x,y,z,seconds)=>({eval:`(()=>{
  const {arena,player}=run,sea=arena.sealife
  run.spots??={}
  player.arrival=0
  player.eye.set(${x},${y},${z})
  run.live=(seconds,until)=>{
    for(let i=0;i<seconds*60;i++){arena.time+=1/60;sea.step(1/60);run.fx.step(1/60,arena);if(until?.())return true}
    return false
  }
  // From the side of an animal, so far away and so high above its middle.
  run.beside=(name,m,far,up,aim=0,turn=0)=>{
    const a=m.yaw+turn
    run.spots[name]={eye:[m.x+Math.sin(a)*far,m.y+up,m.z+Math.cos(a)*far],target:[m.x,m.y+aim,m.z]}
    return [name,m.rest,m.x.toFixed(1),m.y.toFixed(2),m.z.toFixed(1)]
  }
  run.live(${seconds})
  return [sea.rafts.length,sea.pod.state]
})()`})
// The raft of a kind near the player, and one of it that only swims.
const bird=(name,who,far,up,aim,turn=0)=>[{eval:`(()=>{
  const all=()=>run.arena.sealife.rafts.flatMap(r=>r.members.filter(m=>m.rest==='${who}'&&m.state===1&&!m.act&&m.speed>.1))
  run.live(30,()=>all().length)
  return all()[0]?run.beside('${name}',all()[0],${far},${up},${aim},${turn}):'none'
})()`},shot(name)]
const leaping=(name,far,up)=>[{eval:`(()=>{
  const {pod}=run.arena.sealife
  let m=null
  pod.quiet=0
  run.live(160,()=>m=pod.alive&&pod.members.find((a,i)=>i<pod.count&&a.leaping&&a.rel>1.1&&a.vy<.5))
  return m?run.beside('${name}',m,${far},${up},-.3):'none'
})()`},shot(name,54)]
// After a bang in the middle of a raft: who was hit floats there.
const drift=[{eval:`(()=>{
  const sea=run.arena.sealife,m=sea.rafts.flatMap(r=>r.members).find(m=>m.state===1&&m.rest!=='duckling')
  if(!m)return 'none'
  sea.event('splash',run.player.eye.clone().set(m.x+.8,m.y,m.z),6)
  run.live(7)
  const body=sea.drift.bodies.find(b=>b.on&&b.wait<=0)
  return body?run.beside('drift',body,2.6,.8,0):'none'
})()`},shot('drift')]
// Up the western channel in the small boat, until one leaps beside it.
const ride=[{eval:`(()=>{
  const {arena,player}=run,{pod}=arena.sealife,boat=arena.boats.find(b=>b.craft==='motorboat'),helm=boat?.helm
  if(!boat)return 'none'
  boat.yaw=Math.PI/2
  boat.q.set(0,Math.SQRT1_2,0,Math.SQRT1_2)
  boat.p.set(-349,boat.p.y,195)
  boat.v.set(0,0,-11)
  boat.helm={run:11}
  player.craft={obj:boat,v:boat.v}
  pod.leave(0)
  pod.quiet=0
  let m=null
  run.live(35,()=>{
    boat.p.z-=11/60
    player.eye.copy(boat.p)
    return m=pod.state===2&&pod.members.find((a,i)=>i<pod.count&&a.leaping&&a.rel>.9&&a.vy<.8&&Math.abs(a.z-boat.p.z)<7)
  })
  player.craft=null
  boat.helm=helm
  if(!m)return ['none',pod.state,pod.count]
  const side=Math.sign(m.x-boat.p.x)
  run.spots.ride={eye:[m.x+side*8.5,m.y+.9,m.z-2],target:[(m.x*2+boat.p.x)/3,m.y-.7,(m.z+boat.p.z)/2]}
  return [pod.count,(m.x-boat.p.x).toFixed(1),(m.z-boat.p.z).toFixed(1)]
})()`},shot('ride',60)]
const seals=[stand(482,2,318,2),{eval:`(()=>{
  const all=run.arena.sealife.seals
  return all.alive?run.beside('seals',all.members[1],4.6,1.2,.1,.25):'none'
})()`},shot('seals')]
// As it blows, its back out of the water.
const whale=[stand(0,2,1482,1),{eval:`(()=>{
  const {whale}=run.arena.sealife
  run.live(60,()=>whale.alive&&whale.blown)
  run.live(.5)
  return whale.alive?run.beside('whale',whale,26,3.2,.6):'none'
})()`},shot('whale')]
export const sealife=Object.assign([
  stand(-466,1.7,-1281,4),
  ...bird('ducks','hen',5,1.3,0,.5),...bird('swan','swan',4,1,.25),...bird('duck-near','drake',1.5,.5,.04),
  {eval:`(()=>{
    const sea=run.arena.sealife,raft=sea.rafts.find(r=>r.kind==='duck'&&!r.members.some(m=>m.lead)),x=raft.x+9,z=raft.z+3
    sea.startle(raft,x,z)
    run.live(1.5)
    return run.beside('rise',raft.members[0],6,.6,0)
  })()`},shot('rise',62),
  ...drift,
  stand(-349,2,20,1),...leaping('dolphin',5.5,.35),...leaping('dolphins',13,1.4),
  ...ride,
  ...seals,...whale
],{areas:['pier']})
