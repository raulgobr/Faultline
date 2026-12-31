// The elevated railway: the line in its streets, a train from near by (also with
// --look=night) and a derailment. `run.rail` holds helpers for the steps.
const setup=`(async()=>{
  const {arena,player}=run,{createSystems,hearSystems}=await import('/src/game/systems.js')
  const {ahead,spanAt}=await import('/src/game/viaduct-route.js'),say=arena.emit
  createSystems(arena,player)
  arena.emit=(...a)=>{say(...a);hearSystems(arena,...a)}
  player.arrival=0
  const line=arena.train
  // Lets the trains drive alone until the first one is at s.
  const reach=(s,v)=>{
    const [rake]=line.rakes
    for(let i=0;i<30000&&ahead(s,rake.s)>1;i++)line.step(1/60)
    if(v)rake.v=v
    return rake.s
  }
  const cut=s=>{
    const {i}=spanAt(s),steel=arena.structures.list.find(a=>a.name==='viaduct'&&a.def.block===Math.floor(i/4)),m=steel.ids.get('r'+i)
    arena.structures.strike(m,900,m.p.clone(),vec(-1,0,0))
    return {i,gone:[...line.gone].reduce((a,b)=>a+b,0)}
  }
  const state=()=>({broken:line.broken,derailed:line.derailed,cars:line.trains[0].cars.map(c=>[c.p.x,c.p.y,c.p.z].map(a=>+a.toFixed(1)).join(' ')+(c.rail?' rail':'')),
    dead:arena.score.fatalities.civilian})
  run.rail={line,reach,cut,state}
  return arena.structures.list.length
})()`
const group=(...steps)=>Object.assign([{eval:setup},...steps],{areas:['rail']})
const views=[
  {shot:'start',eye:[3,66,96],target:[25.5,37.5,31.4],fov:72},
  {shot:'plaza',eye:[30,1.7,84],target:[30,7,112],fov:72},
  {shot:'under',eye:[2,1.7,60],target:[0,6,0],fov:66},
  {shot:'roof',eye:[24,24,86],target:[66,8,116],fov:60},
  {shot:'close',eye:[50,10,104],target:[58,9,112],fov:60},
  {shot:'door',eye:[52.9,9.7,107.2],target:[52.6,9.5,112],fov:62},
  {shot:'stairs',eye:[14,1.7,121],target:[28,5,118],fov:66},
  {shot:'avenue',eye:[-7,1.7,-38],target:[0,8,-100],fov:66},
  // The first car from near by: its front, a window, a bogie, the gap to the next one,
  // and what the street sees of all that.
  {shot:'nose',eye:[91,9.3,108.4],target:[84.4,8.7,112],fov:50},
  {shot:'side',eye:[75.4,9.6,106.6],target:[75.4,9,112],fov:62},
  {shot:'window',eye:[73.6,9.6,109.2],target:[74.6,9.4,112],fov:62},
  {shot:'bogie',eye:[70.6,8.0,108.4],target:[72.6,7.6,112],fov:56},
  {shot:'gap',eye:[67.2,9.4,107.4],target:[70.4,8.6,112],fov:56},
  {shot:'street',eye:[66,1.7,104],target:[74.5,7.4,112],fov:62},
  {shot:'column',eye:[37.5,1.7,100.8],target:[43.6,3.4,104.6],fov:58},
  {shot:'below',eye:[70,1.7,112.6],target:[76,7,111.8],fov:70}
]
const station={eval:'run.rail.reach(322)'}
export const rail=group(station,{tick:20},...views)

// A column goes while the train is thirty metres away.
const street={eye:[5.4,1.8,83],target:[-1,4.2,56],fov:74},above={eye:[30,26,92],target:[0,3,54],fov:62}
const seen=n=>[{...street,shot:'d-street-'+n},{...above,shot:'d-above-'+n},{eval:'run.rail.state()'}]
export const derail=group({eval:'run.rail.reach(172,13)'},{tick:4},{eval:'run.rail.cut(203)'},
  {tick:120},...seen(1),{tick:120},...seen(3),{tick:180},...seen(6),{tick:300},...seen(11))
