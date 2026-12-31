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
  {eval:'[run.arena.weather.rain,run.arena.weather.gust,run.arena.weather.wind.toArray()]'}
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
