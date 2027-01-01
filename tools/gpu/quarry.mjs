// Greyrock Quarry: from the rim, in the pit, at the foot of the excavator, the works,
// and what a blast does to the face.
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
const parked={eval:"import('/src/game/garage.js').then(m=>{m.stockGarage(run.arena);return run.arena.garage.length})"}
const group=steps=>Object.assign([parked,...steps],{areas:['quarry']})

export const quarryPit=group([
  {aim:[[930,30,-1500],[900,5,-1560]]},{tick:240},
  still('quarry-rim',[997,18,-1607],[880,4,-1520],66),
  still('quarry-air',[1010,60,-1430],[905,6,-1570],62),
  still('quarry-pit',[944,3.2,-1536],[930,8,-1640],72),
  still('quarry-digger',[927.5,1.8,-1598],[941,4.4,-1587],78),
  still('quarry-crusher',[902,8,-1476],[872,12,-1548],70),
  still('quarry-face',[902,2,-1626],[1010,12,-1642],66)
])

export const quarryWorks=group([
  {aim:[[815,20,-1500],[785,20,-1560]]},{tick:120},
  still('quarry-cement',[838,16,-1456],[786,20,-1560],66),
  still('quarry-kiln',[798,3,-1528],[784,9,-1560],74),
  still('quarry-silos',[826,2.4,-1424],[806,14,-1480],72),
  still('quarry-street',[846,2.2,-1470],[822,20,-1560],70)
])
export const quarryYard=group([
  {aim:[[944,3,-1500],[980,3,-1470]]},{tick:120},
  still('quarry-store',[968,2.4,-1463],[986,1.4,-1470],66),
  still('quarry-shelter',[960,2,-1530],[953,1.6,-1517],70),
  still('quarry-dozer',[951.5,2.1,-1488],[959.5,1.5,-1482],66),
  still('quarry-ramp',[958,2.4,-1556],[915,4,-1520],66),
  still('quarry-loader',[893.5,2.2,-1598],[902,1.8,-1591],66),
  still('quarry-blocks',[982.5,1.9,-1519],[972,1.1,-1532],66),still('quarry-bays',[869,2.2,-1438],[884,1.3,-1457],70),
  still('quarry-drill',[964,12,-1598],[973,14,-1589],70)
])

// What breaks when somebody takes the legs away: preheater, kiln, a silo, a belt.
const hit=(role,...ids)=>({eval:`(()=>{const {arena}=run,s=arena.structures.list.find(s=>s.area==='quarry'&&s.def.role==='${role}');for(const id of ${JSON.stringify(ids)}){const m=s.ids.get(id);if(m?.standing)arena.structures.strike(m,1e5,m.p.clone())}return s.members.filter(m=>m.standing).length})()`})
export const quarryBreak=group([
  {aim:[[801,3,-1600],[785,24,-1586]]},{tick:60},hit('preheater','leg1-1','leg1-2'),hit('kiln','pier2'),{tick:110},
  still('quarry-break-1',[836,5,-1606],[787,27,-1582],74),{tick:130},
  still('quarry-break-2',[836,5,-1606],[787,22,-1582],74),{tick:400},
  still('quarry-break-3',[836,5,-1606],[787,14,-1582],74),hit('silos','foot1-1','foot1-2'),{tick:120},
  still('quarry-break-4',[846,5,-1440],[812,16,-1490],74)
])

// The siren has sounded: the row of charges runs along the tongue of rock.
const soon={eval:'(()=>{const {arena}=run,b=arena.quarry.blasting;arena.quarry.busy=true;b.at=0;b.step(.01,true);b.left=.05;return b.charges.length})()'}
// Halfway through the siren: whoever worked in the pit is behind the shelter.
export const quarrySiren=group([
  {aim:[[938,3,-1524],[956,2,-1520]]},{tick:300},{eval:'(()=>{const b=run.arena.quarry.blasting;b.at=0;return b.state})()'},{tick:840},
  still('quarry-siren',[949.5,2.5,-1508.5],[959,5.5,-1540],70),{tick:500},
  still('quarry-cover',[949.5,2.5,-1508.5],[959,5.5,-1540],70)
])
export const quarryShot=group([
  {aim:[[916,3,-1560],[962,6,-1590]]},{tick:300},soon,{tick:26},
  still('quarry-blast-1',[912,3.4,-1556],[960,7,-1592],62),{tick:36},
  still('quarry-blast-2',[912,3.4,-1556],[960,7,-1592],62),{tick:70},
  still('quarry-blast-3',[912,3.4,-1556],[960,7,-1592],62),{tick:900},
  still('quarry-blast-4',[912,3.4,-1556],[960,7,-1592],62),
  still('quarry-truck',[921,2,-1592],[933,3.4,-1580],70)
])
