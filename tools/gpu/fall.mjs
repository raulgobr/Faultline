// How people go down: one row of people per cause, seen from the side at
// eight moments. Every cause starts on the empty avenue before the plaza.
const south=100
const setup=`(async()=>{
  const {resolveContact}=await import('/src/game/outcomes.js')
  const {arena}=run,{crowd}=arena,mid=vec(0,0,80)
  const near=o=>o.p.distanceTo(mid)<62
  for(const list of [arena.objects,arena.cars])for(let i=list.length-1;i>=0;i--)if(list[i].vehicle&&near(list[i]))list.splice(i,1)
  const empty=()=>{for(let i=crowd.people.length-1;i>=0;i--)if(near(crowd.people[i])||crowd.people[i].dead)crowd.remove(i)}
  empty()
  run.player.eye.set(3,1.67,${south}+6)
  run.dressing=seed=>{let s=seed*7919;return ()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296}
  // A row of people on the crosswalk line, facing the way they are told.
  run.row=(turns,{z=${south-7},x=0,gap=1.9,y=.02,speed=0,seed=1,role='civilian'}={})=>{
    empty()
    for(let i=arena.cars.length-1;i>=0;i--)if(arena.cars[i].p.distanceTo(mid)<140)arena.cars.splice(i,1)
    if(arena.blood)arena.blood.clear?.()
    run.cast=turns.map((turn,i)=>{
      const a=crowd.add(vec(x+(i-(turns.length-1)/2)*gap,y,z),role,null,run.dressing(seed+i*7)),yaw=turn*Math.PI/180
      a.style.size=1
      a.face.set(Math.sin(yaw),0,Math.cos(yaw))
      a.phase=i*1.9
      a.speed=speed
      a.v.copy(a.face).multiplyScalar(speed)
      return a
    })
    return run.cast.length
  }
  // A shot that lands at this height and offset, from this direction.
  run.shoot=(i,dir,power,weapon,{height=1.15,side=0,part='torso',variant}={})=>{
    const a=run.cast[i],d=vec(...dir).normalize()
    const p=a.p.clone().add(vec(d.z*side,height,-d.x*side)).addScaledVector(d,-.14)
    return resolveContact(crowd,{person:a,p,bodyPart:part},d,power,weapon,variant)
  }
  run.each=work=>{run.cast.forEach((a,i)=>work(a,i));return run.cast.filter(a=>a.dead).length}
  return crowd.people.length
})()`
const at=[4,8,10,12,14,18,30,60]
// Ticks before each picture, so the moments follow the usual course of a fall.
const film=(name,{moments=at,eye=[0,1.5,south],target=[0,.62,south-7],fov=33}={})=>
  moments.flatMap((n,i)=>[...(n?[{tick:n}]:[]),{shot:'fall-'+name+'-'+i,eye,target,fov}])
const act=code=>({eval:`(()=>{${code};return run.cast.filter(a=>a.dead).length})()`})
// Those who live, over a longer time.
const long=[30,60,90,120,120,150,210,300]
const brave="run.cast.forEach((a,i)=>{a.trait=.47+i*.11})"
export const fall=[
  {tick:4},{eval:setup},
  act(`run.row([90,-90,20,180,60]);run.each((a,i)=>run.shoot(i,[.96,-.05,.1],3.8,'auto'))`),...film('bullet'),
  // Chest, belly, back, shoulder and flank, all by rounds that fly to the right.
  act(`run.row([-90,-90,90,-90,180],{seed:33,gap:2.3});const at=[[1.33],[1.02],[1.3],[1.4,.17],[1.2]];run.each((a,i)=>run.shoot(i,[1,-.04,.02],3.8,'auto',{height:at[i][0],side:at[i][1]??0}))`),...film('places',{fov:38}),
  act(`run.row([-90,-90,-90,-90,-90],{seed:52,gap:2.3});run.each((a,i)=>run.shoot(i,[1,-.04,.02],3.8,'auto',{height:1.34}))`),...film('front',{fov:38}),
  act(`run.row([90,-90,20,180,60],{seed:40});run.each((a,i)=>run.shoot(i,[-.96,-.05,.1],3.8,'auto',{height:1.6,part:'head'}))`),...film('head'),
  act(`run.row([90,-90,20,180,60],{seed:80});run.each((a,i)=>run.shoot(i,[.96,0,.1],7,'shotgun'))`),...film('shotgun'),
  act(`run.row([90,-90,20,180,60],{seed:120});arena.crowd.impact(vec(-7,.4,${south-7}),14,14)`.replace('arena.crowd','run.arena.crowd')),...film('blast',{eye:[1.5,1.9,south+4],target:[1.5,.9,south-7]}),
  act(`run.row([90,-90,20,180,60],{seed:20});run.each((a,i)=>run.shoot(i,[.7,0,.3],2.4,'katana',{variant:i%2?'slash':'reverse'}))`),...film('katana'),
  act(`run.row([-90,-60,-120,-90,90],{seed:90,gap:2.1});run.each((a,i)=>i<3?run.shoot(i,[.8,-.66,.1],4.1,'axe',{height:1.45,side:i===1?.15:-.12,variant:'heavy'}):run.shoot(i,[1,-.05,0],1.65,'chainsaw',{height:1.05,variant:'thrust'}))`),...film('axe',{fov:36}),
  act(`run.row([90,-90,20,180,60],{seed:60});run.each((a,i)=>run.shoot(i,[.96,0,.1],3.8,'auto',{height:.5,side:.09,part:'leg'}))`),...film('leg'),
  act(`run.row([90,-90,20,180,60],{seed:60});${brave};run.each((a,i)=>run.shoot(i,[.96,0,.1],3.8,'auto',{height:.62,side:.09,part:i===1?'arm':'leg'}))`),
  ...film('wounded',{moments:long,eye:[0,2.3,south],target:[0,.3,south-7.2],fov:36}),
  // In front of a shop: two die against the wall, three drag themselves to it.
  act(`run.row([90,60,120,90,90],{seed:60,x:-13.4,z:84,gap:0,y:.22});run.cast.forEach((a,i)=>{a.p.z=79.6+i*2.2;a.trait=.47+i*.11});run.each((a,i)=>i%3?run.shoot(i,[-1,-.05,.1],3.8,'auto',{height:.62,side:.09,part:i===4?'arm':'leg'}):run.shoot(i,[-1,-.04,.05],3.8,'auto',{height:1.2}))`),
  ...film('wall',{moments:long,eye:[-6.6,1.75,84],target:[-14.6,.55,84],fov:50}),
  act(`run.row([90,200],{seed:20,gap:1.8,z:97});run.each((a,i)=>run.shoot(i,[.8,-.05,-.6],3.8,'auto',{height:i?1.35:1.1}))`),
  ...film('close',{moments:[2,3,10,30,60,180,300,600],eye:[.3,1.7,south],target:[.4,.35,96.6],fov:46})
]
