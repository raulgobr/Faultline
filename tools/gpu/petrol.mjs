// Petrol stations: the whole place, close views, and what is left of it. The
// cameras are given in the space of the lot, so they fit every station.
const setup=`(()=>{
  const {arena,player}=run,round=v=>v.toArray().map(x=>+x.toFixed(2))
  player.arrival=0
  run.spots={}
  const views={
    whole:[[-3,5.5,31],[0,2.2,0]],above:[[-20,24,34],[0,0,-1]],street:[[14,1.7,24],[-1,2.6,2]],
    pump:[[1.9,1.65,13.4],[-1.4,1.25,8]],under:[[10.2,1.7,11.5],[-3,3.1,1]],shop:[[1.8,1.7,.6],[-3.4,1.6,-9]],
    board:[[-7.5,1.7,17.5],[-14.2,3.4,13.4]],inside:[[-2.4,1.75,-8.2],[-5.4,1.2,-13]],
    // Close by: 2 to 4 metres from the thing.
    face:[[-.1,1.62,10.9],[-1.05,1.2,8.4]],nozzle:[[-1.75,1.5,9.75],[-1.1,1.12,8.4]],island:[[-5.7,1.7,11],[-1.4,1,8.2]],column:[[-4.6,1.65,10.6],[-2.9,1.25,8.4]],
    ceiling:[[-5.4,1.7,9.6],[2.2,4.6,4.6]],door:[[-1.4,1.7,-3.6],[-2.7,1.5,-7.6]],window:[[1.9,1.65,-4.6],[-.2,1.2,-7.6]],porch:[[-7.4,1.6,-4.4],[-5.3,.7,-7]],
    cage:[[4.2,1.6,-5.6],[5,.8,-8.6]],air:[[-12.6,1.6,.3],[-13.9,.8,-2.2]],digits:[[-10.6,1.7,15.2],[-14.2,3.1,13.6]],lids:[[10.2,1.75,-.6],[12.3,0,-3.6]],aisle:[[-2.6,1.7,-8.4],[-4.6,1.1,-12.6]],till:[[-.4,1.7,-8.6],[1.2,1,-10.4]],fill:[[15.4,2.1,3.4],[11,.6,-4.6]],back:[[15,6,-23],[0,2,-4]]
  }
  arena.petrol.forEach((s,k)=>{
    const lot=s.pieces.find(o=>o.role==='board'),q=lot.q
    run.stations??=[];run.stations.push(s)
    // The canopy stands 1.2 m right and 4.9 m in front of the middle of a block.
    const strip=k===2,mid=s.p.clone().sub(vec(strip?2.4:1.2,0,strip?2.8:4.9).applyQuaternion(q))
    const at=v=>vec(...v).applyQuaternion(q).add(mid)
    s.at=at
    for(const [name,[eye,target]] of Object.entries(views))run.spots[name+k]={eye:round(at(eye)),target:round(at(target))}
  })
  return arena.petrol.map(s=>[s.name,round(s.p),s.pieces.length])
})()`
const shot=(name,k,fov=60,extra={})=>({shot:name+k,spot:name+k,fov,...extra})
export const petrol=[
  {eval:setup},{tick:4},
  shot('whole',0),shot('above',0,50),shot('street',0),shot('under',0,66),shot('pump',0,52),shot('shop',0,60),shot('board',0,56),
  shot('inside',0,70),shot('fill',0,60),shot('back',0,58),
  shot('whole',1),shot('above',1,50),shot('street',1),shot('above',2,50),shot('whole',2),shot('street',2)
]

export const petrolnear=[{eval:setup},{tick:4},
  shot('face',0,50),shot('nozzle',0,46),shot('island',0,58),shot('column',0,52),shot('ceiling',0,66),shot('door',0,60),shot('window',0,58),shot('porch',0,54),
  shot('cage',0,54),shot('air',0,52),shot('digits',0,52),shot('lids',0,54),shot('aisle',0,64),shot('till',0,62),
  shot('face',1,50),shot('island',1,58),shot('island',2,58),shot('digits',1,52)
]

// One pump is torn off, burns, and takes the tanks along. `k` picks the station.
const step=code=>({eval:`(()=>{const {arena}=run,s=run.stations[run.k??0];${code}})()`})
const report='return {time:+arena.time.toFixed(2),active:arena.active.size,rubble:arena.rubble.size,fires:run.fx.fires.length,sprites:run.fx.sprites.length,alive:s.alive}'
const film=(name,spot,fov)=>({shot:name+'-'+spot.replace(/\d/,''),spot,fov})
const eyes=`run.k=K;const s0=run.stations[K],put=(n,e,t)=>run.spots[n]={eye:s0.at(e).toArray(),target:s0.at(t).toArray()};
  put('near'+K,[-26,3,40],[3,7.5,0]);put('high'+K,[-28,31,50],[4,7,-2]);put('jet'+K,[-7,1.7,14.6],[-.6,2.6,7]);
  put('wide'+K,[-26,3,63],[6,17,-2]);put('back'+K,[34,9,-34],[2,6,2]);put('quay'+K,[-125,26,-50],[4,22,0]);run.spots['start'+K]={eye:[3,66,96],target:s0.at([4,12,0]).toArray()};
  s0.at(e=>e);return 1`
const blow=(K,moments,extra=[])=>[
  {eval:setup},{eval:`(()=>{const {arena}=run;${eyes.replaceAll('K',K).replace('s0.at(e=>e);','')}})()`},{tick:4},
  step(`const pump=s.pieces.filter(o=>o.role==='pump')[2];arena.activate(pump);arena.kick(pump,vec(.6,1.4,.9),pump.p.clone().setY(pump.p.y-.5));s.due=arena.time+4;return s.jets.length`),
  {tick:45},film('t-burn1','jet'+K,58),film('t-burn1','near'+K,60),
  {tick:130},film('t-burn2','jet'+K,58),film('t-burn2','near'+K,60),
  step(`while(s.alive)lab.tick(1);${report}`),
  ...moments.flatMap(([name,ticks])=>[...ticks?[{tick:ticks}]:[],step(report),film(name,'near'+K,66),film(name,'high'+K,56),film(name,'quay'+K,50),film(name,'back'+K,64)]),
  ...extra
]
export const petrolfire=blow(0,[['t00.0',0],['t00.1',6],['t00.3',12],['t00.8',30],['t02.0',72],['t05.0',180],['t15.0',600]],[
  {eval:`(()=>{const s=run.stations[0],put=(n,e,t)=>run.spots[n]={eye:s.at(e).toArray(),target:s.at(t).toArray()};
    put('pit0',[-9,13,20],[8,-1,-2]);put('rim0',[1,2.2,9],[9,-1,-2]);put('house0',[-10,2,8],[4,11,48]);put('house1',[0,3,-16],[45,9,0]);return 1})()`},
  {tick:1500},shot('pit',0,62),shot('rim',0,70),shot('high',0,56),
  {tick:1500},{shot:'late-pit',spot:'pit0',fov:62},{shot:'late-house',spot:'house0',fov:70},{shot:'late-side',spot:'house1',fov:70},{shot:'late-high',spot:'high0',fov:56}
])
// One look at the forecourt after the fire, from close above.
export const petrolsoot=[...petrolfire.slice(0,3),{eval:`(()=>{const s=run.stations[0];run.spots.pit0={eye:s.at([-9,13,20]).toArray(),target:s.at([8,-1,-2]).toArray()};run.spots.top0={eye:s.at([-30,38,34]).toArray(),target:s.at([6,0,2]).toArray()}
  run.arena.activate(s.pieces.filter(o=>o.role==='pump')[1]);s.due=run.arena.time+.2;return 1})()`},{tick:900},shot('pit',0,62),shot('top',0,60)]
