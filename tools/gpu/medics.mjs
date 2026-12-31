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

// A whole rescue, played by the simulation, with its own casualties: somebody
// who cannot stand up any more, two dead, and later somebody who only limps.
// The block is free of traffic and the ambulance starts in the next one. All
// the way over the bridges would take too long for a few pictures.
const casualties=`(async()=>{
  const {resolveContact}=await import('/src/game/outcomes.js'),{MOOD}=await import('/src/game/crowd-mood.js')
  const {arena}=run,{crowd,response}=arena,{medics}=response
  for(const car of [...arena.cars])if(Math.hypot(car.p.x-2,car.p.z-70)<70)arena.remove(car)
  const deploy=response.deploy.bind(response)
  response.deploy=(kind,...where)=>{
    const {bridges}=arena
    if(kind==='ambulance')arena.bridges=[]
    try{return deploy(kind,...where)}finally{arena.bridges=bridges}
  }
  const stand=(x,z)=>{const a=crowd.add(vec(x,.16,z));a.from=a.dest;a.dest=a.from.links[0];return a}
  // The character decides who gets up again, see severity() in wounded.js.
  const wound=(a,trait,power)=>{
    a.trait=trait
    resolveContact(crowd,{person:a,p:a.p.clone().setY(.5),bodyPart:'leg'},vec(1,0,.2),power,'auto')
  }
  run.spots={}
  run.kneels=a=>a.act===MOOD.TREATING
  // Play on until this holds for some crew, and a little longer. Without one
  // the picture shows the place where it should have been.
  const nobody={u:{p:vec(2,1.4,78),q:run.camera.q.clone().identity()},lead:{p:vec(8.5,0,66)},litter:{p:vec(8.5,0,66)}}
  run.play=(holds,more=0,most=5400)=>{
    let n=0,c=null
    while(n++<most&&!(c=medics.crews.find(holds)))lab.tick(1)
    run.seen=c??nobody
    if(c)lab.tick(more)
    return [c?'reached':'MISSED',n,arena.time.toFixed(1),medics.crews.map(c=>c.phase.name+'/'+c.job.name).join(' '),arena.score.rescued]
  }
  // Seen from beside a place, with the ambulance in the background.
  run.look=(name,p,{back=3.4,aside=1.5,up=1.65,low=.7,past=.6}={})=>{
    const {u}=run.seen,d=vec(u.p.x-p.x,0,u.p.z-p.z).normalize()
    const eye=vec(p.x,0,p.z).addScaledVector(d,-back).add(vec(-d.z*aside,up,d.x*aside))
    run.spots[name]={eye:eye.toArray(),target:vec(p.x,low,p.z).addScaledVector(d,past).toArray()}
  }
  // Seen from the ambulance. Metres to the right, up and to the rear.
  run.behind=(name,x,y,z,tx=0,ty=1.2,tz=3)=>{
    const {u}=run.seen,at=(x,y,z)=>vec(x,y-1.4,z).applyQuaternion(u.q).add(u.p).toArray()
    run.spots[name]={eye:at(x,y,z),target:at(tx,ty,tz)}
  }
  run.hurt=[stand(8.5,66)]
  run.gone=[stand(8.1,52),stand(9.4,49)]
  lab.tick(20)
  wound(run.hurt[0],.9,3.4)
  run.hurt[0].injury.dies+=90
  for(const a of run.gone)crowd.kill(a,vec(.4,.1,1),3)
  // Close to the rear doors, while the first one is still on the stretcher.
  run.limps=()=>{
    const {u}=run.seen,a=stand(u.p.x+5.5,u.p.z+7)
    run.hurt.push(a)
    lab.tick(2)
    wound(a,.2,1.4)
    a.panic=0
    return [a.injury?.severity,a.p.x.toFixed(1),a.p.z.toFixed(1)]
  }
  return [run.hurt[0].injury.severity,crowd.people.length]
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
  {tick:20},{aim:[[-9,1.8,84],[-30,2,84]]},{eval:casualties},
  ...behind('rescue-drive','c.phase===c.coming&&c.u.speed<9&&c.u.p.distanceTo(run.hurt[0].p)<45',0,-4.5,1.7,-10,0,1.2,-1),
  ...behind('rescue-arrive','c.phase===c.working',45,-6.5,1.8,9.5,0,1.2,-1),
  ...beside('rescue-tend',first+'&&run.kneels(c.lead)','run.hurt[0].p',130),
  ...behind('rescue-fetch',first+'&&c.litter&&c.slide<.35',0,3.2,1.75,8.6),
  ...beside('rescue-bring',first+'&&c.job===c.bring','run.seen.litter.p',110),
  ...beside('rescue-lift',last+'&&c.litter.lifted>.45','run.seen.litter.p'),
  ...beside('rescue-lying',last+'&&c.litter.load','run.seen.litter.p',50,{back:-.7,aside:1.1,up:2.5,low:.5,past:0},56),
  ...beside('rescue-roll',last+'&&c.job===c.roll','run.seen.litter.p',90,{back:3,aside:2.6}),
  {eval:'run.limps()'},
  ...beside('rescue-wait','run.hurt[1].act&&!run.hurt[1].partner','run.hurt[1].p',70,{back:-2.3,aside:1.3,up:1.35,low:.6,past:0}),
  ...behind('rescue-load',last+'&&c.job===c.load&&c.slide>.12',0,2.6,1.8,8.8),
  ...behind('rescue-loaded',last+'&&c.job===c.load&&c.slide>.9',0,1.2,1.75,6.4,0,1.2,2),
  ...beside('rescue-walk','c.job===c.walk&&c.guest===run.hurt[1]','run.hurt[1].p',60,{back:-3.2,aside:1.4}),
  ...behind('rescue-leave','c.phase===c.leaving&&c.u.speed>2.5',20,-5.5,1.8,-9,0,1.3,0),
  ...beside('rescue-veil','c.job===c.veil&&run.kneels(c.lead)','run.seen.lead.p',60,{back:3.2,aside:1.6})
]
