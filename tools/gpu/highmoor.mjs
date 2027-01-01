// Highmoor: the village from the pass road, from the square and from the cable
// car, then what a bolt, a tank and a fire leave of it. See run.mjs.
const still=(name,eye,target,fov=62,more)=>({shot:name,eye,target,fov,...more}),night={look:'night'}
const here=steps=>Object.assign(steps,{areas:['highmoor']})
export const highmoor=here([
  {eval:`(async()=>{const {stockGarage}=await import('/src/game/garage.js');stockGarage(run.arena);return 1})()`},{tick:4},
  still('air',[60,150,-1230],[40,0,-1470],66),
  still('pass',[171,3.2,-1322],[112,16,-1480],62),
  still('hotel',[112,1.75,-1440],[112,14,-1492],72),
  still('square',[84,1.75,-1438],[118,5,-1400],72),
  still('shops',[106,1.75,-1396],[88,6,-1376],72),
  still('stalls',[92,1.75,-1418],[80,1.6,-1424],66),
  still('fountain',[104,1.75,-1424],[112,1.8,-1414],62),
  still('garden',[96,1.75,-1466],[118,5,-1489],72),
  still('rescue',[222,1.75,-1466],[222,3,-1489],76),
  still('jump',[240,1.75,-1462],[262,12,-1530],72),
  still('rink',[50,1.75,-1476],[28,2,-1500],72),
  still('brewery',[186,1.75,-1508],[208,8,-1532],72),
  still('school',[190,1.75,-1452],[208,4,-1426],72),
  still('chapel',[56,1.75,-1412],[30,11,-1430],72),
  still('veranda',[126,1.75,-1478],[112,4,-1489],66),
  still('height',[86,46,-1430],[112,14,-1496],62),
  still('lane',[-64,1.75,-1456],[-20,4,-1470],66),
  still('chalet',[-52,1.75,-1379],[-61,4,-1396],62),
  still('near',[-57.5,1.75,-1387],[-61.5,2.6,-1393],62),
  still('roofs',[-30,18,-1440],[-62,3,-1512],62),
  still('back',[-76,1.75,-1412],[-62,3,-1400],66),
  still('cable',[57,64,-1664],[72,0,-1470],60),
  still('station',[44,1.75,-1540],[57,5,-1589],72),
  still('street',[56,1.75,-1540],[56,5,-1420],66),
  still('avenue',[59,1.75,-1463],[55,5,-1560],66),
  still('yard',[-24,1.75,-1528.6],[-62,1,-1524],66),
  still('snowman',[-36,1.6,-1463],[-30,1.2,-1470],60),
  still('ballroom',[129,1.75,-1513],[110,2.6,-1531],70),
  still('ballroom-in',[119.5,1.9,-1526],[107,2.1,-1537],74),
  still('ballroom-night',[129,1.75,-1513],[110,2.6,-1531],70,night),
  still('pass-night',[171,3.2,-1322],[112,16,-1480],62,night),
  still('lane-night',[-64,1.75,-1456],[-20,4,-1470],66,night),
  still('square-night',[84,1.75,-1438],[118,5,-1400],72,night),
  still('groomer',[245,1.75,-1479],[253,1.4,-1488],66),
  still('bell',[52,9,-1414],[33,13.4,-1428],40)
])
// A chalet burns: half a minute later its neighbours, the bell and the people.
const run=`(()=>{const {arena}=run;run.fire=()=>{for(const k of [9,10,5]){const s=arena.highmoor.homes[k];arena.timber.ignite(s.p.clone().setY(5),6)}return arena.timber.list.length}
run.say=()=>({alight:arena.highmoor.alight.length,alarm:arena.highmoor.alarm,there:arena.highmoor.gathering.count,angle:arena.highmoor.bell.angle})})()`
export const highmoorFire=here([
  {eval:run},{tick:30},{eval:'run.fire()'},{tick:60*17},{eval:'run.say()'},
  still('fire',[-44,1.75,-1452],[-62,5,-1480],70),still('fire-lane',[20,1.75,-1452],[-60,8,-1478],50),
  still('fire-night',[-44,1.75,-1452],[-62,5,-1480],70,night),
  {tick:60*16},{eval:'run.say()'},
  still('fire-late',[-44,1.75,-1452],[-62,5,-1480],70),still('gather',[84,2.6,-1436],[104,1.5,-1408],70),
  {tick:60*30},still('burnt',[-44,1.75,-1452],[-62,3,-1480],70)
])
