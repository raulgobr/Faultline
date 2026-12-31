// People as smooth bodies, from close by: walking, running, sitting, hiding,
// shooting and on the ground, at 2, 6 and 25 m, in the sun, in the shade and
// against the light.
//   node tools/gpu/run.mjs skin [--only=skin-walk-sun,...] --out=dir
// The camera looks along `heading` from `south` metres in front of the cast.
const places={sun:{x:0,z:72,heading:180},shade:{x:0,z:100,heading:180},back:{x:224,z:40,heading:58}}
const setup=`(async()=>{
  const {nozzle}=await import('/src/game/crowd-crews.js')
  const {arena}=run,{crowd}=arena,spots=${JSON.stringify(Object.values(places))}
  const away=o=>!o.vehicle||spots.every(s=>Math.hypot(o.p.x-s.x,o.p.z-s.z)>62)
  for(const list of [arena.objects,arena.cars])for(let i=list.length-1;i>=0;i--)if(!away(list[i]))list.splice(i,1)
  for(let i=crowd.people.length-1;i>=0;i--)if(spots.some(s=>Math.hypot(crowd.people[i].p.x-s.x,crowd.people[i].p.z-s.z)<60))crowd.remove(i)
  run.cast=[]
  run.dressing=seed=>{let s=seed*7919;return ()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296}
  // [x, distance, heading against the camera in degrees, state, phase, more]
  run.place=(spot,rows)=>{
    for(const a of run.cast){const i=crowd.people.indexOf(a);if(i>=0)crowd.remove(i)}
    const h=spot.heading*Math.PI/180,ahead=vec(Math.sin(h),0,Math.cos(h)),side=vec(-ahead.z,0,ahead.x)
    run.cast=rows.map(([x,d,turn,state='walk',phase=0,extra={}],i)=>{
      const {role='civilian',style,...rest}=extra,yaw=h+Math.PI+turn*Math.PI/180
      const p=vec(spot.x,.02,spot.z).addScaledVector(ahead,d).addScaledVector(side,x)
      const a=crowd.add(p,role,null,run.dressing(1+i*7+(extra.seed||0)))
      Object.assign(a.style,style)
      a.face.set(Math.sin(yaw),0,Math.cos(yaw))
      const speed={walk:1.36,run:4.7}[state]||0
      Object.assign(a,{speed,phase:phase*Math.PI*2,panic:state==='run'||state==='cower'?5:0,motion:null},rest)
      a.v.copy(a.face).multiplyScalar(speed)
      a.threat.copy(p).addScaledVector(ahead,12).setY(9)
      if(state==='cower')a.figure=Object.assign(a.figure||{},{lod:-1,brace:1,look:0,yaw:0,lift:0})
      if(state==='aim'){a.aiming=true;a.figure=Object.assign(a.figure||{},{lod:-1,brace:0,look:0,yaw:0,lift:0,raise:1});a.aim.copy(a.face).add(vec(0,.06,0)).normalize();nozzle(a)}
      if(state==='fallen')Object.assign(a,{dead:true,deathAge:rest.deathAge??3,deathGroundAge:2.4,fallDir:a.face.clone().multiplyScalar(rest.back?-1:1),coverage:1})
      return a
    })
    return run.cast.length
  }
  run.hurt=()=>{for(const [i,a] of run.cast.entries())a.wounds=[
    {bone:2,x:.05,y:.06,z:.13,r:.07,at:crowd.time-[1.5,8,30,140][i%4]},{bone:[11,5,1,12][i%4],x:0,y:-.14,z:.06,r:.06,at:crowd.time-[.6,14,50,90][i%4]}]}
  return crowd.people.length
})()`
const stage=(place,rows)=>({eval:`run.place(${JSON.stringify(places[place])},${JSON.stringify(rows)})`})
const shot=(name,place,distance,{fov=58,height=1.55,aim=1,x=0}={})=>{
  const {x:px,z:pz,heading}=places[place],h=heading*Math.PI/180
  return {shot:'skin-'+name+'-'+place,eye:[px-Math.cos(h)*x,height,pz+Math.sin(h)*x],target:[px+Math.sin(h)*distance-Math.cos(h)*x,aim,pz+Math.cos(h)*distance+Math.sin(h)*x],fov}
}
const facing=[18,62,-35,150,-78,8,115,-14]
const line=(n,span,distance,state,extra={})=>Array.from({length:n},(_,i)=>
  [(i/(n-1)-.5)*span,distance+(i%2)*.1*distance/6,facing[i%8],state,(i*.37)%1,{seed:i*3,...extra}])
const both=make=>Object.keys(places).flatMap(make)
export const skin=[
  {tick:16},{eval:setup},
  ...both(place=>[
    stage(place,line(4,2.7,2.2,'walk')),shot('walk',place,2.2),
    stage(place,line(4,3,2.4,'run')),shot('run',place,2.4),
    stage(place,[[-.75,1.15,12,'stand',0,{seed:2}],[-.25,1.15,-28,'stand',0,{seed:9}],[.25,1.15,50,'stand',0,{seed:17}],[.75,1.15,-8,'stand',0,{seed:33}]]),
    shot('faces',place,1.15,{height:1.62,aim:1.52}),
    stage(place,[[-1.2,2,70,'stand',0,{seed:5,seated:1}],[-.3,2,-15,'stand',0,{seed:12,seated:1}],[.6,2,30,'stand',0,{seed:21,seated:1}],[1.5,2,-100,'stand',0,{seed:33,seated:1}]]),
    shot('sit',place,2,{height:1.25,aim:.75}),
    stage(place,line(7,8,6,'walk')),shot('walk6',place,6),
    stage(place,line(12,16,25,'walk')),shot('walk25',place,25,{fov:22}),
    stage(place,[[-2.4,3,20,'aim',0,{role:'patrol'}],[-1.2,3,-34,'aim',0,{role:'apc'}],[0,3,62,'aim',0,{role:'truck'}],[1.2,3,10,'stand',0,{role:'engine'}],[2.4,3,-20,'stand',0,{role:'ambulance'}]]),
    shot('crews',place,3.2,{fov:64}),
    stage(place,[[-1.5,2.1,-78,'aim',0,{role:'apc'}],[-.5,2.1,-20,'aim',0,{role:'truck'}],[.6,2.1,30,'stand',0,{role:'apc',seed:3}],[1.6,2.1,-50,'run',.3,{role:'truck'}]]),
    shot('rifles',place,2.2,{fov:62,aim:1.15}),
    stage(place,[[-1.4,2,-80,'aim',0,{role:'patrol',seed:1}],[-.4,2,-25,'aim',0,{role:'patrol',seed:4}],[.6,2,-30,'aim',0,{role:'engine'}],[1.5,2,20,'walk',.2,{role:'patrol',seed:9}]]),
    shot('police',place,2.2,{fov:62,aim:1.15}),
    stage(place,[[-1.5,2.4,80,'fallen',0,{seed:4}],[.2,3,100,'fallen',0,{seed:11,back:true}],[1.7,2.5,-60,'fallen',0,{seed:23,back:true}],[-.4,4.3,200,'fallen',0,{seed:30,deathAge:.3}]]),
    {eval:'run.hurt()'},shot('fallen',place,2.7,{height:1.7,aim:.2}),
    stage(place,line(4,2.8,2.2,'stand')),{eval:'run.hurt()'},shot('wounds',place,2.2,{height:1.5,aim:1.05})
  ])
]
