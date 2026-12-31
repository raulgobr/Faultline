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
