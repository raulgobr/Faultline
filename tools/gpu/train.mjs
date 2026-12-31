// The elevated railway: the line in its streets, a train from near by, by day
// and by night, and a derailment. `run.rail` holds helpers for the steps.
const setup=`(async()=>{
  const {arena,player}=run,{viaduct}=await import('/src/game/viaduct.js')
  const {createSystems,hearSystems}=await import('/src/game/systems.js')
  const {carShell,carRiders,SPACING,MIDDLE}=await import('/src/game/train-model.js')
  const {along,heading,RAIL,STATIONS}=await import('/src/game/viaduct-route.js'),{rot,placed}=await import('/src/game/common.js')
  viaduct(arena.city)
  const list=arena.city.structures[0].members
  for(const m of list)arena.city.fixed.push(...m.parts)
  const place=(s,livery,glow)=>{for(let i=0;i<4;i++){
    const p=along(s-i*SPACING),q=rot(0,heading(p.dx,p.dz)),at=vec(p.x,RAIL+MIDDLE,p.z),m=carShell(livery,glow)
    for(const a of [m.shell,...m.leaves,carRiders(i+7).parts,...i===0?[m.front]:[],...i===3?[m.rear]:[]])arena.city.fixed.push(...placed(a,at,q))
  }}
  place(STATIONS[1].s+22,0,globalThis.glow??false)
  place(150,1,globalThis.glow??false)
  player.arrival=0
  return list.length
})()`
const views=[
  {shot:'start',eye:[3,66,96],target:[25.5,37.5,31.4],fov:72},
  {shot:'plaza',eye:[30,1.7,84],target:[30,7,112],fov:72},
  {shot:'under',eye:[2,1.7,60],target:[0,6,0],fov:66},
  {shot:'curve',eye:[26,4,92],target:[4,7,104],fov:72},
  {shot:'roof',eye:[24,24,86],target:[66,8,116],fov:60},
  {shot:'station',eye:[42,9.9,117],target:[70,9,113.5],fov:66},
  {shot:'close',eye:[50,10,104],target:[58,9,112],fov:60},
  {shot:'stairs',eye:[14,1.7,121],target:[28,5,118],fov:66},
  {shot:'avenue',eye:[-7,1.7,-38],target:[0,8,-100],fov:66}
]
export const rail=[{eval:setup},{tick:4},...views]
export const railnight=[{eval:'globalThis.glow=true'},{eval:setup},{tick:4},...views.map(a=>({...a,shot:'n-'+a.shot}))]
