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
  still('promenade',[489,2.1,440],[474,9,482],66),still('face',[498,2.2,262],[516,7,266.5],72)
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
