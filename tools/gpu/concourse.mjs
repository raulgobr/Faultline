// Breakwater International: from the road, inside the hall, along a pier, from the air.
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
export const concourse=Object.assign([
  {tick:4},
  still('road',[560,2,604],[640,14,640],72),
  still('hall',[610,1.95,642],[560,11,668],78),
  still('pier',[482.6,7.4,712],[478,6.6,800],74),
  still('air',[420,120,520],[600,0,690],62),
  still('gallery',[660,7.4,684],[590,9,650],78),
  still('wing',[455,7.4,650],[530,9,668],76),
  still('arrivals',[440,1.95,650],[500,2.5,668],76),
  still('apron',[540,2,730],[500,6,690],70),
  still('front',[610,2,560],[610,12,640],70),
  still('drive',[470,7.4,630],[600,9,634],70),
  still('entrance',[610,2,634],[610,8,672],80),
  still('desks',[469,7.4,644],[440,8.2,662],74),
  still('security',[480,7.4,660],[480,9,690],80),
  still('belts',[455,1.95,669],[447,1.0,675],74),
  still('board',[603,7.4,640],[588,10.4,658],70),
  still('gate',[484,7.4,738],[492,7.0,750],78),
  still('shops',[590,7.4,670],[632,7.6,684],74),
  still('climb',[575,2,651],[566,5,672],70),
  still('square',[784,9,548],[612,6,612],62),
  still('name',[636,3,560],[600,7,600],70),
  still('station',[768,4.2,574],[712,2.4,554],66),
  still('saloon',[737.5,3,551.7],[722,2.4,551.5],80),
  still('carpark',[474,2.2,604],[424,7,566],66),
  still('deck2',[446,8.2,590],[414,7.4,560],72),
  still('kerb',[548,1.9,620],[612,3.2,632],66),
  still('hotel',[612,2,552],[556,26,566],72),
  still('exit',[500,1.95,893],[482,4.5,880],72),
  still('title',[618,2.2,584],[606,9,626],66),
  still('lower',[560,1.95,662],[612,2.6,690],78),
  still('hall-night',[610,1.95,642],[560,11,668],78,{look:'night'}),
  still('front-night',[640,3,585],[596,10,640],72,{look:'night'}),
  still('pier-night',[482.6,7.4,712],[478,6.6,800],74,{look:'night'}),
  still('guard',[330,2.2,632],[313,2,658],68),
  still('longstay',[846,3,600],[900,2,568],70),
  still('landside',[500,60,520],[620,2,610],66),
],{areas:['concourse']})

// What is left of it: trees of steel that were cut, legs, walls and columns shot away.
const act=code=>({eval:`(()=>{const {arena}=run,{structures}=arena,{list}=structures,named=n=>list.filter(s=>s.name===n),hall=named('Breakwater International')
  const cut=(s,...ids)=>{for(const id of ids){const m=s.ids.get(id);if(m?.standing)structures.strike(m,m.maxHp+60,m.p.clone(),m.p.clone().set(.6,0,.8))}}
  ${code};return structures.wrecks.size})()`})
export const concourseFall=Object.assign([
  {tick:4},
  act(`cut(hall[8],'trunk0','trunk1');cut(hall[9],'trunk1')`),{tick:80},
  still('falling',[640,1.95,646],[585,9,662],76),{tick:260},
  still('fallen',[640,1.95,646],[585,6,662],76),
  still('fallen-road',[640,3,606],[580,10,650],70),
  act(`cut(hall[11],'legs2');cut(named('Car park 2')[0],'columns1');cut(named('Pier A')[1],'base4L','base4R')`),{tick:50},
  still('park-falling',[474,2.2,604],[424,7,566],66),{tick:260},
  still('park-fallen',[474,2.2,604],[424,5,566],66),
  still('pier-fallen',[538,7,772],[480,4,746],66),
  still('gallery-fallen',[632,1.95,648],[654,4,678],74),
],{areas:['concourse','airfield']})
