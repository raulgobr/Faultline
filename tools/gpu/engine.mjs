// The fire engine from two or three metres: its face, the pump panel, the rear,
// the roof, with the ladder up and as a burnt wreck.
//   node tools/gpu/run.mjs engine --only=engine-face,engine-pump [--look=night]
const stage=[224,0,40]
const at=(name,eye,target,fov=52)=>({shot:'engine-'+name,eye:[stage[0]+eye[0],eye[1],stage[2]+eye[2]],
  target:[stage[0]+target[0],target[1],stage[2]+target[2]],fov})
const put=`(async()=>{
  const {arena}=run,here=o=>Math.hypot(o.p.x-${stage[0]},o.p.z-${stage[2]})<75
  const {buildUnit,updateUnit}=await import('/src/game/fleet.js')
  arena.objects=arena.objects.filter(o=>!o.vehicle&&!o.military||!here(o))
  arena.cars=arena.cars.filter(o=>!here(o))
  const u=buildUnit('engine'),q=run.camera.q.clone().identity()
  Object.assign(u,{hp:100,military:true,active:false,viewDistance:5,p:vec(${stage[0]},u.s.y*.5+.035,${stage[2]}),q})
  run.pose=(dir,frames)=>{for(let i=0;i<frames;i++)updateUnit(u,1/60,i/60,dir)}
  run.pose(undefined,8)
  arena.objects.push(u)
  run.engine=u
  return [u.full.length,u.distant.length]
})()`
const burn=`(async()=>{
  const {MAT}=await import('/src/game/common.js'),{CHARRED}=await import('/src/game/car-wreck.js')
  for(const a of run.engine.full){a.color=((a.color&0xfcfcfc)>>>2)+0x110d09;a.coverage=CHARRED;if(a.mat===MAT.GLOW)a.mat=MAT.PLAIN}
  run.engine.hp=0
})()`
export const engine=[
  {tick:1},{eval:put},
  at('face',[-2.7,1.7,-7.7],[-.35,1.25,-4.9],54),
  at('pump',[-3.9,1.7,-1.9],[-1.2,1.55,-.7],56),
  at('tail',[-2.7,1.75,8.1],[-.1,1.55,5],54),
  at('roof',[-4.4,5.3,7.6],[-.2,2.6,1.2],50),
  {eval:'run.pose(vec(0,.8,-1).normalize(),120)'},
  at('ladder',[-8.6,1.9,-8.4],[0,3.6,-.8],56),
  {eval:burn},
  at('burnt',[-4.6,1.8,-8],[0,1.45,-2.4],52)
]
