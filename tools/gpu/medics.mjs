// The ambulance from all sides, and paramedics at work.
const at=[224,0,40]
const look=(shot,eye,target,fov=45)=>({shot,eye:eye.map((x,i)=>x+at[i]),target:target.map((x,i)=>x+at[i]),fov})
const park=`(async()=>{
  const {arena}=run,{buildUnit,updateUnit}=await import('/src/game/fleet.js')
  const here=o=>Math.hypot(o.p.x-${at[0]},o.p.z-${at[2]})<75
  arena.objects=arena.objects.filter(o=>!o.vehicle&&!o.military||!here(o))
  arena.cars=arena.cars.filter(o=>!here(o))
  const u=run.ambulance=buildUnit('ambulance')
  Object.assign(u,{hp:85,military:true,active:false,velocity:0})
  u.p=vec(${at[0]},u.s.y*.5+.035,${at[2]})
  u.q=run.camera.q.clone().identity()
  arena.objects.push(u)
  run.doors=angle=>{
    for(const door of u.rear)door.rotation.setFromAxisAngle(vec(0,1,0),door.side*angle)
    updateUnit(u,1/60,.14)
    return u.parts.length
  }
  return run.doors(0)
})()`
export const ambulance=[
  {tick:4},{eval:park},
  look('ambulance-front',[-5.2,1.9,-7.6],[0,1.35,-.4]),
  look('ambulance-left',[-9.6,1.7,.2],[0,1.4,.1],42),
  look('ambulance-right',[9.6,1.7,.2],[0,1.4,.1],42),
  look('ambulance-rear',[5,2,8.6],[0,1.35,.9]),
  {eval:'run.doors(1.92)'},
  look('ambulance-open',[2.6,1.75,8.4],[0,1.45,2.2]),
  look('ambulance-room',[.1,1.75,5.1],[0,1.4,.4],62),
  look('ambulance-above',[-5,7.4,7.5],[0,1.2,.3])
]

// A whole rescue, played by the simulation: one person who can still walk, one
// who cannot, and two dead on the pavement of the avenue. The player looks the
// other way, so the ambulance may come in from the north.
const casualties=`(async()=>{
  const {resolveContact}=await import('/src/game/outcomes.js')
  const {arena}=run,{crowd}=arena,{medics}=arena.response
  const stand=(x,z)=>{const a=crowd.add(vec(x,.16,z));a.from=a.dest;a.dest=a.from.links[0];return a}
  const wound=(a,power)=>resolveContact(crowd,{person:a,p:a.p.clone().setY(.5),bodyPart:'leg'},vec(1,0,.2),power,'auto')
  run.spots={}
  run.crew=()=>medics.crews.find(c=>c.lead&&c.phase!==c.leaving)
  // Play on until this holds for some crew that is out, and a little longer.
  run.play=(holds,more=0,most=4200)=>{
    let n=0,c=null
    while(n++<most&&!(c=medics.crews.find(c=>c.lead&&c.phase!==c.leaving&&holds(c))))lab.tick(1)
    run.seen=c??run.crew()
    lab.tick(more)
    return [!!c,n,arena.time.toFixed(1),medics.crews.map(c=>c.phase.name+'/'+c.job.name).join(' '),arena.score.rescued]
  }
  // Seen from beside a place, with the ambulance in the background.
  run.look=(name,p,{back=3.4,aside=1.5,up=1.65,low=.7,past=.6}={})=>{
    const {u}=run.seen,d=vec(u.p.x-p.x,0,u.p.z-p.z).normalize()
    const eye=vec(p.x,0,p.z).addScaledVector(d,-back).add(vec(-d.z*aside,up,d.x*aside))
    run.spots[name]={eye:eye.toArray(),target:vec(p.x,low,p.z).addScaledVector(d,past).toArray()}
  }
  // Seen from behind the open doors. Metres to the right, up and to the rear.
  run.behind=(name,x,y,z,tx=0,ty=1.2,tz=3)=>{
    const {u}=run.seen,at=(x,y,z)=>vec(x,y-1.4,z).applyQuaternion(u.q).add(u.p).toArray()
    run.spots[name]={eye:at(x,y,z),target:at(tx,ty,tz)}
  }
  run.hurt=[stand(8.5,66),stand(9.2,58)]
  run.gone=[stand(8.1,73),stand(9.4,76)]
  lab.tick(20)
  // Enough character to be hit so badly, see severity() in wounded.js.
  run.hurt[0].trait=.9
  run.hurt[1].trait=.2
  wound(run.hurt[0],3.4)
  wound(run.hurt[1],2.4)
  run.hurt[0].injury.dies+=90
  for(const a of run.gone)crowd.kill(a,vec(.4,.1,1),3)
  return crowd.people.length
})()`
const beside=(name,holds,place,more=0,options={},fov=50)=>[
  {eval:`run.play(c=>${holds},${more})`},
  {eval:`(run.look(${JSON.stringify(name)},${place},${JSON.stringify(options)}),1)`},
  {shot:name,spot:name,fov}
]
const behind=(name,holds,more,...where)=>[
  {eval:`run.play(c=>${holds},${more})`},
  {eval:`(run.behind(${JSON.stringify(name)},${where}),1)`},
  {shot:name,spot:name,fov:52}
]
const first='c.patient===run.hurt[0]',last='c.rider===run.hurt[0]'
export const rescue=[
  {tick:20},{aim:[[2,3,130],[2,3,260]]},{eval:casualties},
  ...behind('rescue-arrive','c.job!==c.coming',45,-6.5,1.8,9.5,0,1.2,-1),
  ...beside('rescue-tend',first+'&&c.lead.act===10','run.hurt[0].p',130),
  ...behind('rescue-fetch',first+'&&c.litter&&c.slide<.35',0,3.2,1.75,8.6),
  ...beside('rescue-bring',first+'&&c.job===c.bring','run.seen.litter.p',110),
  ...beside('rescue-lift',last+'&&c.litter.lifted>.45','run.seen.litter.p'),
  ...beside('rescue-lying',last+'&&c.litter.load','run.seen.litter.p',4,{back:-1.2,aside:1.5,up:1.5,low:.5,past:0},56),
  ...beside('rescue-roll',last+'&&c.job===c.roll','run.seen.litter.p',90,{back:3,aside:2.6}),
  ...behind('rescue-load',last+'&&c.job===c.load&&c.slide>.12',0,2.6,1.8,8.8),
  ...behind('rescue-loaded',last+'&&c.job===c.load&&c.slide>.9',0,1.2,1.75,6.4,0,1.2,2),
  ...beside('rescue-walk','c.job===c.walk','run.hurt[1].p',100,{back:-3.2,aside:1.4}),
  ...beside('rescue-veil','c.job===c.veil&&c.lead.act===10','run.seen.lead.p',100,{back:3.2,aside:1.6})
]
