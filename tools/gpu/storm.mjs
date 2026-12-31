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
  ...still('rain-water',[-168,1.9,30],[-230,-3,12],66),
  ...still('rain-bridge',[53,-1.8,-230],[57,-1.4,-280],70),
  ...still('rain-shop',[-10.4,1.8,75.5],[-14.6,2.5,82.5],58),
  {eval:'[run.arena.weather.rain,run.arena.weather.gust,run.arena.weather.wind.toArray()]'}
]
