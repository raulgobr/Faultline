// Staged close-ups of the crowd. The avenue in front of the plaza is cleared
// and a fixed cast is posed on it, so two builds can be compared directly.
// The camera stands at the south end. Everyone is lit from behind the lens.
const south=100
export const clear=`(async()=>{
  const {nozzle}=await import('/src/game/crowd-crews.js')
  const {arena}=run,{crowd}=arena,mid=vec(0,0,72)
  const away=o=>!o.vehicle||o.p.distanceTo(mid)>62
  for(const list of [arena.objects,arena.cars])for(let i=list.length-1;i>=0;i--)if(!away(list[i]))list.splice(i,1)
  for(let i=crowd.people.length-1;i>=0;i--)if(crowd.people[i].p.distanceTo(mid)<60)crowd.remove(i)
  run.cast=[]
  // [x, distance, heading in degrees, state, phase, extra fields]
  run.stage=rows=>{
    for(const a of run.cast){const i=crowd.people.indexOf(a);if(i>=0)crowd.remove(i)}
    run.cast=rows.map(([x,d,turn,state='walk',phase=0,extra={}],i)=>{
      const {role='civilian',style,...rest}=extra,yaw=turn*Math.PI/180
      const a=crowd.add(vec(x,.02,${south}-d),'civilian',null,run.dressing(1+i*7+(extra.seed||0)))
      if(role!=='civilian')Object.assign(a,{role,occupation:role,style:run.uniform(role,i)})
      Object.assign(a.style,style)
      a.face.set(Math.sin(yaw),0,Math.cos(yaw))
      const speed={walk:1.36,run:4.7,limp:.62}[state]||0
      Object.assign(a,{speed,phase:phase*Math.PI*2,panic:state==='run'||state==='cower'?5:0},rest)
      a.v.copy(a.face).multiplyScalar(speed)
      a.threat.set(x+3,9,${south}-d-12)
      if(state==='cower')a.figure={lod:-1,brace:1,look:0,yaw:0,lift:0}
      if(state==='limp')a.injury={down:false,bodyPart:'leg',side:1,duration:6,remaining:3,pause:-1}
      if(state==='aim')Object.assign(a,{aiming:true}),a.aim.set(.2,.12,1).normalize(),nozzle(a)
      return a
    })
    return run.cast.length
  }
  run.dressing=seed=>{let s=seed*7919;return ()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296}
  run.uniform=(role,i)=>{const a=crowd.add(vec(0,.02,30),role,null,run.dressing(31+i*5));crowd.remove(crowd.people.indexOf(a));return a.style}
  return crowd.people.length
})()`
const stage=rows=>({eval:`run.stage(${JSON.stringify(rows)})`})
const shot=(name,distance,fov=60,height=1.5,target=1.02,x=0)=>
  ({shot:name,eye:[x,height,south],target:[x,target,south-distance],fov})
const line=(n,span,distance,state,turns)=>Array.from({length:n},(_,i)=>
  [(i/(n-1)-.5)*span,distance+(i%2)*.12*distance/6,turns[i%turns.length],state,(i*.37)%1,{seed:i*3}])
const facing=[18,62,-35,150,-78,8,115,-14]
const cycle=(state,distance)=>Array.from({length:8},(_,i)=>[(i-3.5)*1.28,distance,90,state,i/8,{seed:4}])
export const people=[
  {tick:16},{eval:clear},
  stage(line(5,3.5,2.5,'walk',facing)),shot('people-walk-02',2.5,58,1.55,1),
  stage(line(5,3.7,2.5,'run',facing)),shot('people-run-02',2.5,58,1.55,.98),
  stage(line(5,3.5,2.5,'cower',facing)),shot('people-cower-02',2.5,58,1.6,.74),
  stage(line(7,8,6,'walk',facing)),shot('people-walk-06',6,58,1.6),
  stage(line(7,8.4,6,'run',facing)),shot('people-run-06',6,58,1.6),
  stage(line(7,8,6,'cower',facing)),shot('people-cower-06',6,58,1.6,.8),
  stage(line(12,10.6,15,'walk',facing)),shot('people-walk-15',15,30,1.6),
  stage(line(12,10.6,15,'run',facing)),shot('people-run-15',15,30,1.6),
  stage(line(12,10.6,15,'cower',facing)),shot('people-cower-15',15,30,1.6),
  stage(line(14,11,40,'walk',facing)),shot('people-walk-40',40,13,1.6),
  stage(line(14,11,40,'run',facing)),shot('people-run-40',40,13,1.6),
  stage(line(14,11,40,'cower',facing)),shot('people-cower-40',40,13,1.6),
  // The coarsest models only appear through the normal lens. Crop to compare.
  stage(line(16,30,46,'walk',facing)),shot('people-walk-far',46,72,1.6),
  stage(line(16,30,46,'run',facing)),shot('people-run-far',46,72,1.6),
  // The same person at eight moments of one stride, seen from the side.
  stage(cycle('walk',7.4)),shot('people-stride',7.4,44,1.35,.98),
  stage(cycle('run',7.4)),shot('people-sprint',7.4,44,1.35,.98),
  stage([[-3.3,5,20,'aim',0,{role:'patrol'}],[-2.2,5,-30,'walk',.2,{role:'patrol'}],[-1.1,5,15,'aim',0,{role:'apc'}],
    [0,5,-60,'walk',.6,{role:'apc'}],[1.1,5,10,'stand',0,{role:'engine'}],[2.2,5,140,'walk',.1,{role:'engine'}],[3.3,5,-20,'limp',.3]]),
  shot('people-crews',5,52,1.55),
  stage([[-1.2,1.35,8,'stand',0,{seed:2}],[-.4,1.35,-24,'stand',0,{seed:9}],[.4,1.35,48,'stand',0,{seed:17}],[1.2,1.35,-8,'stand',0,{seed:31}]]),
  shot('people-faces',1.35,58,1.62,1.5)
]
