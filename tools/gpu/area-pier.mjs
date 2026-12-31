// Brightwater Pier: stills of its places, and the big wheel on its way north.
// See run.mjs. `lab.reset` builds the district because of `areas`.
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
const views=[
  still('air',[430,150,470],[620,0,300],62),still('air-north',[640,95,130],[660,0,270],66),
  still('boardwalk',[490,2.1,190],[486,3.6,262],64),still('beach',[466,2,196],[480,2.4,262],66),still('pier',[486,2.1,275],[436,3.4,262],62),
  still('wheel-foot',[560,1.8,343],[560,24,382],78),still('wheel',[508,2,330],[560,24,382],70),
  still('midway',[569,2,240],[606,7,236],70),still('carousel',[582,2.1,214],[596,4,208],64),
  still('coaster',[652,2,300],[712,12,240],72),still('coaster-high',[742,27,300],[690,8,215],70),still('station',[684,3,287],[664,4.6,273],60),
  still('stadium',[640,4,421],[720,8,410],78),still('stadium-air',[610,60,500],[694,0,418],62),still('gate',[590,2,425],[614,6,419],70),
  still('promenade',[489,2.1,440],[474,9,482],66),still('face',[498,2.2,262],[516,7,266.5],72),
  still('court',[584,2.2,356],[601,2.6,378],70),still('cups',[588,2.6,257],[606,2.4,274],66),still('helter',[606,3,214],[622,7,195],70),
  still('wheel-night',[508,2,330],[556,22,382],74,{look:'night'}),still('fair-night',[574,2.2,250],[606,6,212],72,{look:'night'})
]
export const areaPier=Object.assign([{tick:6},...views],{areas:['pier']})

// Both bearings are told to fall. `film` follows the wheel from its side.
const loose=`(()=>{const w=run.arena.rides.wheel;run.wheel=w;run.arena.rides.wheel.release(0);run.spots??={};return w.state})()`
const follow=`(()=>{const w=run.wheel,p=w.gone?w.pieces[0].p:w.p,r=w.roll
  run.spots.side={eye:[p.x+46,16,p.z-40],target:[p.x,13,p.z]};run.spots.front={eye:[566,2.2,p.z-60],target:[p.x,16,p.z]}
  return {state:w.state,phase:r.phase,x:+p.x.toFixed(1),z:+p.z.toFixed(1),v:+r.speed.toFixed(1),lean:+(r.lean*57.3).toFixed(1),tubs:w.tubs.filter(o=>o.on).length,cars:run.arena.cars.filter(c=>c.squeeze).length}})()`
const film=(name,spot,fov=66)=>({shot:name,spot,fov})
export const wheelRun=Object.assign([
  {aim:[[590,40,300],[560,10,380]]},{tick:4},{eval:loose},
  {tick:120},{eval:follow},film('loose-2','side'),film('loose-2f','front'),{tick:180},{eval:follow},film('loose-5','side'),
  {tick:240},{eval:follow},film('loose-9','side'),film('loose-9f','front'),{tick:480},{eval:follow},film('loose-17','side'),{tick:900},{eval:follow},film('loose-32','side'),
  {tick:900},{eval:follow},film('loose-47','side')
],{areas:['pier']})

// A trestle goes under the train, and a stand loses one of its frames.
const cut=(name,id,index=0)=>`(()=>{const a=run.arena,s=a.structures.list.filter(s=>s.name==='${name}'&&s.ids.has('${id}'))[${index}],m=s.ids.get('${id}')
  a.structures.strike(m,1000,m.p.clone(),m.p.clone().set(0,0,1));return [m.id,m.standing]})()`
const send=`(()=>{const t=run.arena.rides.train;Object.assign(t,{at:153,v:18,wait:0});return t.at})()`
const told=`(()=>{const t=run.arena.rides.train;return {gone:t.gone,at:+t.at.toFixed(1),v:+t.v.toFixed(1)}})()`
export const pierBreak=Object.assign([
  {aim:[[727,5,226],[752,12,196]]},{tick:4},{eval:cut('Wild Heron','bent17')},{tick:50},{eval:send},
  {tick:110},{eval:told},still('break-train',[727,5,226],[751,12,196],62),{tick:40},{eval:told},still('break-train-2',[727,5,226],[748,10,194],62),
  {tick:90},{eval:told},still('break-train-3',[727,5,226],[745,5,194],62),
  {aim:[[700,3,434],[709,7,474]]},{tick:4},{eval:cut('Stadium stand','frame5',2)},{tick:55},still('break-stand',[698,3,436],[709,7,474],66),
  {tick:200},still('break-stand-2',[698,3,436],[709,6,474],66)
],{areas:['pier']})
