// Lantern Quarter, the old town behind the east bridge: arriving, the market
// square, a lane, the landmarks and the quarter from the air. See run.mjs.
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
const steps=[
  {tick:3},
  still('bridge',[452,3.4,-57.8],[520,9,-52],66),
  still('street',[509,1.9,-54],[600,7,-58],70),
  still('square',[588,2.1,-52],[588,8,0],74),
  still('market',[571,1.9,-43],[571,2,-14],68),
  still('church',[594,1.9,-15],[588,12,12],78),
  still('lane',[517,1.8,-81.9],[600,4.4,-81.9],66),
  still('court',[632,2.2,-109],[606,5,-80],70),
  still('air',[520,72,-190],[600,0,-50],62),
  still('whole',[436,118,-70],[650,0,8],64),
  still('east',[812,64,176],[700,0,20],66),
  still('south',[640,58,150],[570,0,10],62),
  still('roofs',[646,34,-14],[570,12,-84],62),
  still('halls',[694,2.4,-50],[655,9,-72],70),
  still('courthouse',[726,2.4,-60],[728,8.5,-30],74),
  still('theatre',[641,1.9,-50],[646,6,-72],72),
  still('quay',[467,2.1,48],[484,6,-30],68),
  still('cottages',[566,2.4,53],[530,4.5,68],66),
  still('garden',[590,2.2,84],[584,3,118],72),
  still('yards',[709,8.5,106],[726,1,78],72),
  still('brewery',[655,2.2,-103],[640,15,-128],70)
]
export const oldtown=Object.assign(steps,{areas:['oldtown']})

// A closed row under fire: one bolt after the other into the same two houses, then
// into those behind the next door. The street is south of it.
const code=text=>({eval:`(()=>{const {arena}=run,row=arena.structures.list.filter(s=>s.name==='OLD TERRACE').sort((a,b)=>Math.hypot(a.p.x-540.5,a.p.z-40.4)-Math.hypot(b.p.x-540.5,b.p.z-40.4))[0];${text}})()`})
const bolt=(x,y,z)=>code(`arena.blast(vec(${x},${y},${z}),9.65);return 1`)
const left=code(`return {left:row.members.filter(m=>m.standing).map(m=>m.id).join(' '),hp:row.members.filter(m=>m.standing).map(m=>Math.round(m.hp)).join(' '),pieces:arena.structures.wrecks.size,rubble:arena.rubble.size}`)
const across=name=>still(name,[556,2.4,68],[540,5,42],66)
export const oldtownFall=Object.assign([
  {tick:10},left,across('row-0'),
  bolt(540.5,2.5,44.1),{tick:12},bolt(540.5,2.5,44.1),{tick:120},left,across('row-1'),
  bolt(536,5,43),{tick:12},bolt(545,5,43),{tick:150},left,across('row-2'),
  bolt(540.5,3,38),{tick:12},bolt(540.5,3,36),{tick:200},left,across('row-3'),
  still('row-air',[556,22,66],[540,3,40],62)
],{areas:['oldtown']})
