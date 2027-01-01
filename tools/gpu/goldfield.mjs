// Goldfield: the road, the farmyard, the glasshouses and the fields, and what a fire,
// a shot and a spark in the dust make of them. See run.mjs.
const still=(name,eye,target,fov=62)=>({shot:name,eye,target,fov})
const here=steps=>Object.assign(steps,{areas:['goldfield']})
const code=text=>({eval:`(()=>{const {arena}=run,s=arena.structures,find=name=>s.list.find(a=>a.name===name);${text}})()`})
// What smokes, drives or sleeps asks how far away the player is, not the camera.
const player=(x,y,z)=>({eval:`run.player.eye.set(${x},${y},${z}),0`})
// A place beside one of the machines in the fields, in metres from its middle.
const beside=(name,kind,eye,target)=>code(`const {u}=arena.farms.rounds.list.find(t=>t.u.kind==='${kind}'),at=(x,y,z)=>u.p.clone().set(x,y,z).applyQuaternion(u.q).add(u.p).toArray();
  run.spots={...run.spots,'${name}':{eye:at(${eye}),target:at(${target})}};return [u.speed.toFixed(2),u.inside?.length,u.atWork,u.mowing]`)
const spot=(name,fov)=>({shot:name,spot:name,fov})
export const goldfield=here([
  {tick:4},
  still('air',[640,130,-820],[770,0,-1040],72),
  still('air-back',[980,90,-1230],[800,0,-1040],72),
  still('road',[770,2,-1006],[700,8,-1075],66),
  still('yard',[716,1.9,-1040],[699,6,-1078],70),
  still('barn',[708,2.2,-1062],[697,6,-1075],66),
  still('dairy',[842,3,-1046],[862,4,-1080],72),
  still('stalls',[838,2,-1080],[862,2,-1080],70),
  still('gas',[905,4,-1066],[922,6,-1096],70),
  still('store',[690,2.2,-994],[712,12,-958],74),
  still('silos',[722,3,-988],[744,18,-958],74),
  still('mill',[622,3.2,-938],[634,5,-951],70),
  still('shop',[800,2,-1004],[809,3,-980],68),
  still('glass',[831,2.2,-989],[846,2.4,-968],70),
  still('inside',[838,1.7,-934],[838,1.6,-950],72),
  still('hamlet',[790,2.2,-894],[822,3,-914],68),
  still('fields',[770,16,-1170],[770,2,-900],70),
  still('mountains',[720,5,-880],[690,24,-1300],62),
  still('rain',[930,4,-740],[900,3,-790],70),
  still('henyard',[664,2,-1078],[640,1,-1088],66),
  still('lorry',[715.5,2,-1054],[727.5,1.7,-1066],60),
  still('scale',[676,2.2,-997],[689,2.6,-977],66),
  {...still('night',[716,1.9,-1040],[699,6,-1078],70),look:'night'},
  {...still('night-store',[690,2.2,-994],[724,12,-958],74),look:'night'}
])
export const goldfieldFire=here([
  player(738,5,-918),
  {tick:8},
  code(`const m=find('Grain store').ids.get('b4lid');s.strike(m,1000,m.p.clone(),null);return s.wrecks.size`),
  {tick:16},still('dust-1',[738,5,-918],[712,9,-956],72),
  {tick:36},still('dust-2',[738,5,-918],[712,9,-956],72),
  {tick:110},still('dust-3',[738,5,-918],[712,9,-956],72)
])
// A hay barn that burns, a bin that is shot, a shell through the glass.
export const goldtry=here([
  player(716,1.9,-1040),
  {tick:8},
  still('yard-2',[716,1.9,-1040],[699,6,-1078],70),
  code(`const b=find('Hay barn');arena.farms.fire.ignite(b.p.clone().setY(2),9,b);const m=find('Red barn').ids.get('hay0');arena.farms.fire.light(m);return arena.farms.fire.alight.length`),
  {tick:600},still('burn-1',[722,3,-1086],[746,5,-1110],72),
  code(`const f=arena.farms.fire;return {alight:f.alight.length,pools:f.pools.length,burnt:f.burnt,wrecks:s.wrecks.size}`),
  {tick:600},still('burn-2',[716,1.9,-1040],[712,6,-1090],74),
  code(`const f=arena.farms.fire;return {alight:f.alight.length,pools:f.pools.length,burnt:f.burnt,wrecks:s.wrecks.size}`),
  code(`const m=find('Grain store').ids.get('b31');s.strike(m,1000,m.p.clone(),run.eye?null:null);return s.wrecks.size`),
  {tick:20},still('pour-1',[688,3,-932],[699,5,-950],72),
  {tick:70},still('pour-2',[688,3,-932],[699,5,-950],72),
  code(`const m=find('Greenhouse 1').ids.get('w5');s.strike(m,1000,m.p.clone(),m.p.clone().set(1,0,0));return arena.farms.shots.length`),
  {tick:14},still('panes',[828,3,-944],[846,2,-962],74),
  code(`return find('Greenhouse 1').members.concat(find('Greenhouse 4').members,find('Greenhouse 6').members).filter(m=>!m.standing).length`)
])
// A rocket in a stack of bales: they fly and roll with their fire.
export const goldbales=here([
  player(716,1.9,-1052),
  {tick:8},
  code(`const b=arena.farms.fire.bales.find(o=>Math.hypot(o.p.x-727,o.p.z+1069)<4);arena.blast(b.p.clone().setY(.7),5);arena.farms.fire.kindle(b.p,9);return arena.farms.fire.pools.length`),
  {tick:50},still('bales-1',[715,1.9,-1055],[727,1.6,-1068],70),
  {tick:500},still('bales-2',[715,1.9,-1055],[727,1.6,-1068],70)
])
// The ground of the yards from standing height and from above.
export const goldground=here([
  {tick:6},
  still('ground-1',[716,1.9,-1040],[699,6,-1078],70),
  still('ground-2',[706,5,-1036],[712,0,-1052],66),
  still('ground-3',[690,2.2,-994],[712,12,-958],74)
])
// The machines, those to drive and those that stand about.
export const goldmachines=here([
  {eval:`(async()=>{const {stockGarage}=await import('/src/game/garage.js');stockGarage(run.arena);return run.arena.garage.map(e=>e.kind+' '+e.p.toArray().map(n=>n.toFixed(1)).join(' '))})()`},
  {tick:6},
  still('tractor',[713,1.9,-1049],[719,1.3,-1044],58),
  still('tractor-side',[727,2.1,-1046.5],[719,1.3,-1044],56),
  still('combine',[675,2.4,-929],[683,1.9,-937],62),
  still('tools',[739,2.6,-1053],[727,.9,-1042],66),
  still('plane',[938,2.6,-873],[950,1.5,-881.8],66),
  still('strip',[796,3.4,-876],[860,1,-883],68),
  player(800,4,-880),
  {tick:240},
  beside('farmer','combine',[2.6,1.9,-6.6],[0,1.15,-1.6]),
  beside('sprayer','tractor',[-2.9,1.1,-2.6],[0,.75,.5]),
  spot('farmer',46),
  spot('sprayer',46),
  still('harvest',[603,5.8,-717],[614,4.6,-702],60),
  still('spraying',[1011,4.8,-1129],[1000,3.7,-1114],60)
])
