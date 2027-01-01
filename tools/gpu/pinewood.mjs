// Pinewood: the mill and its yards, the cabins, the camp and the fire watch, and
// what becomes of a pile of trunks once a stake is gone. See run.mjs.
const still=(name,eye,target,fov=62)=>({shot:name,eye,target,fov})
const here=steps=>Object.assign(steps,{areas:['pinewood']})
const code=text=>({eval:`(()=>{const {arena}=run,{city}=arena,s=arena.structures,find=name=>s.list.find(a=>a.name===name);${text}})()`})
export const pinewood=here([
  {tick:4},
  still('air',[-840,95,-930],[-890,0,-1095],66),
  still('gate',[-881,1.8,-1003],[-885,4,-1040],66),
  still('hall',[-866,2.4,-1068],[-886,4.4,-1094],72),
  still('line',[-895,2.3,-1086],[-881,1.6,-1095],70),
  still('inside',[-864,2.2,-1090],[-893,3.4,-1096],72),
  still('logs',[-956,2.2,-1132],[-980,2,-1152],66),
  still('pond',[-962,3.6,-1078],[-985,.5,-1100],66),
  still('silo',[-884,3,-1128],[-866,8,-1116],74),
  still('boards',[-836,1.9,-1146],[-850,2,-1118],66),
  still('shops',[-834,1.9,-1007],[-812,3,-992],70),
  still('store',[-800,1.8,-1003],[-807,2.6,-992],66),
  still('rangers',[-771,1.9,-1006],[-755,3,-986],70),
  still('cabins',[-785,2,-1112],[-766,2,-1138],70),
  still('cabin',[-779,1.75,-1134],[-767,2,-1125],66),
  still('campday',[-953,1.8,-966],[-961,1,-981],72),
  still('stage',[-921,1.8,-970],[-918,2.6,-986],66),
  still('canoes',[-984,1.8,-969],[-991,1,-964],62),
  still('tower',[-868,60,-1306],[-890,69,-1330],62),
  still('watch',[-888.5,75.4,-1324],[-880,40,-1200],80),
  still('road',[-786.4,1.8,-944],[-798,3.4,-980],66)
])
// What only shows after a while: smoke, flames, and the camp by night.
export const pinewoodLife=here([
  {aim:[[-953,1.8,-966],[-961,1,-981]]},{tick:420},
  {...still('fire',[-952.6,1.7,-971.4],[-959,1,-979],66),reset:true},
  {...still('night',[-951,1.7,-968.6],[-959,1.4,-980],70),look:'night'},
  {...still('stars',[-969,1.9,-969],[-955,2.6,-984],74),look:'night'},
  {...still('mainstreet',[-838,1.8,-1003.6],[-806,2.8,-994],68),look:'night'},
  {aim:[[-896,2.2,-1126],[-918,7,-1142]]},{tick:300},
  still('burner',[-893,2.2,-1122],[-918,8,-1142],70)
])
// A cabin burns, and what it leaves.
export const pinewoodFire=here([
  {aim:[[-782,1.8,-1120],[-766,2,-1128]]},{tick:30},
  {eval:`(()=>{const {arena}=run,list=arena.structures.list.filter(s=>s.area==='pinewood'&&/abin|ouse/.test(s.name)),s=list.sort((a,b)=>Math.hypot(a.p.x+766,a.p.z+1128)-Math.hypot(b.p.x+766,b.p.z+1128))[0],m=s.members.find(m=>m.id.startsWith('front'))??s.members[1];run.burning=s;arena.timber.ignite(m.p);return [s.name,s.p.x,s.p.z,arena.timber.list.length]})()`},
  {tick:600},still('burn-0',[-783,1.9,-1118],[-766,3,-1128],64),
  {tick:900},still('burn-1',[-783,1.9,-1118],[-766,3,-1128],64),
  {tick:1500},still('burn-2',[-783,1.9,-1118],[-766,3,-1128],64),
  {eval:`(()=>{const a=run.arena;return {burning:a.timber.list.length,standing:run.burning.members.filter(m=>m.standing).length,of:run.burning.members.length,siren:a.pinewood?.alarm?.on}})()`}
])
// A stake breaks and the trunks roll out.
export const pinewoodRoll=here([
  {tick:20},
  code(`const o=city.logs.reduce((a,b)=>Math.hypot(b.p.x+965,b.p.z+1147)<Math.hypot(a.p.x+965,a.p.z+1147)?b:a);run.pile=o;return o.logs.length`),
  still('roll-0',[-955,3,-1135],[-966,1.5,-1146],66),
  code(`const o=run.pile,a=o.stakes.find(a=>a.side>0);arena.activate(a);return arena.active.size`),
  {tick:20},still('roll-1',[-955,3,-1135],[-966,1.5,-1146],66),
  {tick:60},still('roll-2',[-955,3,-1135],[-966,1.5,-1146],66),
  code(`return {loose:arena.trunks.length,left:run.pile.logs?.length??0,active:arena.active.size}`)
])
