// Weather: rain in the streets, over the water, under a bridge and on a roof,
// and lightning. Draw it with --look=storm (or rain for the drizzle, night for
// rain in the light of the lamps). The systems of the game are not part of the
// lab, so the weather is made here.
const setup=(look='storm')=>`(async()=>{
  const {looks}=await import('/src/game/looks.js'),{createWeather}=await import('/src/game/weather.js')
  const {arena,player}=run
  if(!looks.some(a=>a.id==='storm'))looks.push({id:'storm',name:'Storm',sun:[.36,.62,.7],climate:[.3,1,1,.06],night:.6,storm:1})
  arena.look='${look}'
  const w=arena.weather=createWeather(arena,player)
  arena.systems=[...arena.systems??[],w];arena.listeners??=[]
  player.arrival=0
  return [w.name,arena.look]
})()`
const at=(eye,step=1)=>({aim:[eye,[eye[0],eye[1],eye[2]-20]]})
const still=(name,eye,target,fov=66,extra={})=>[at(eye),{tick:2},{shot:name,eye,target,fov,settle:20,...extra}]
// Somebody stands in the road and sees a car come with its head lamps on.
const oncoming=`(()=>{
  const near=run.arena.cars.filter(c=>c.velocity>5&&!c.active&&Math.abs(c.p.y)<3).sort((a,b)=>Math.hypot(a.p.x,a.p.z-40)-Math.hypot(b.p.x,b.p.z-40))
  const {p,q}=near[0],x=-2*(q.x*q.z+q.w*q.y),z=2*(q.x*q.x+q.y*q.y)-1
  run.spots??={}
  run.spots.lamps={eye:[p.x+x*11-z*1.4,1.7,p.z+z*11+x*1.4],target:[p.x,1.1,p.z]}
  return near.length
})()`
// People on the pavement, those with an umbrella first.
const walkers=`(()=>{
  const people=run.arena.crowd.people.filter(a=>a.figure?.brolly>.9&&a.speed>.6)
    .sort((a,b)=>a.p.distanceToSquared(run.player.eye)-b.p.distanceToSquared(run.player.eye))
  const a=people[0]
  if(!a)return 'nobody'
  run.spots??={}
  run.spots.people={eye:[a.p.x+a.face.x*3.6+a.face.z*1.2,a.p.y+1.75,a.p.z+a.face.z*3.6-a.face.x*1.2],target:[a.p.x,a.p.y+1.35,a.p.z]}
  return people.length
})()`
// Milliseconds of the processor for one step and for the parts of one picture.
const cost=`(async()=>{
  const w=run.arena.weather,{rain,lightning}=renderer,spent={},undo=[],n=90
  const time=(o,name,key,times)=>{
    const old=o[name]
    spent[key]=0
    o[name]=function(...a){const t=performance.now(),r=old.apply(this,a);spent[key]+=(performance.now()-t)/times;return r}
    undo.push(()=>{o[name]=old})
  }
  time(w,'step','step',n+600)
  for(const name of ['shelter','geometry','wet','render'])time(rain,name,name,n)
  time(rain.spray,'gather','cars',n)
  time(lightning,'render','bolt',n)
  for(let i=0;i<n;i++){lab.tick(1);await lab.shot({eye:[4.5,1.86,82],target:[-.8,3.8,40],look:run.arena.look,settle:1,w:640,h:360})}
  lab.tick(600)
  undo.forEach(f=>f())
  for(const k in spent)spent[k]=+spent[k].toFixed(4)
  return spent
})()`
export const weather=[
  {eval:setup()},{tick:420},
  ...still('rain-street',[4.5,1.86,82],[-.8,3.8,40]),
  ...still('rain-down',[2.6,1.8,76],[1.2,0,71.5],62),
  ...still('rain-roof',[3,66,96],[25.5,43.2,31.4],72,{gun:true}),
  ...still('rain-up',[4,1.8,62],[13,34,44],74),
  ...still('rain-water',[-60,2.6,206],[-140,-4,262],66),
  ...still('rain-bridge',[49,-1.9,-262],[60,-1.2,-330],74),
  ...still('rain-quay',[-226,2.1,8],[-300,-3,-24],66),
  ...still('rain-shop',[-10.4,1.8,75.5],[-14.6,2.5,82.5],58),
  {eval:walkers},{shot:'rain-people',spot:'people',fov:66,settle:20},
  {eval:oncoming},{shot:'rain-lamps',spot:'lamps',fov:58,settle:20},
  {eval:'[run.arena.weather.rain,run.arena.weather.gust,run.arena.weather.wind.toArray()]'},
  {eval:cost}
]
// A bolt at the highest thing near a place, seen after so many steps.
const bolt=(x,z,steps)=>[{eval:`(()=>{const w=run.arena.weather;w.strike(${x},${z});lab.tick(${steps});
  return [w.bolt.to.toArray().map(v=>+v.toFixed(1)),w.bolt.age,w.flash]})()`}]
const lit=(name,eye,target,fov,x,z,steps=3)=>[at(eye),{tick:200},...bolt(x,z,steps),{shot:name,eye,target,fov,settle:20}]
export const lightning=[
  {eval:setup()},{tick:420},
  ...lit('bolt-avenue',[4.5,1.86,82],[2,26,-40],70,20,-150),
  ...lit('bolt-roofs',[3,66,96],[40,70,-60],72,60,-90),
  ...lit('bolt-late',[3,66,96],[40,70,-60],72,60,-90,12),
  ...lit('bolt-water',[-226,2.1,8],[-330,40,-40],74,-420,-60),
  ...lit('bolt-shop',[-10.4,1.8,75.5],[-14.6,2.5,82.5],58,-60,150)
]
