// Dynamo Flats, the nuclear power station: from the island, from the air and from its
// yards, the fall of a cooling tower, and a short circuit in the switchyard. What the
// reactors do is in reactor.mjs.
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
const group=steps=>Object.assign(steps,{areas:['power']})

export const areaPower=group([
  {aim:[[480,30,-330],[640,20,-330]]},{tick:900},
  still('power-skyline',[214,16,-226],[640,40,-330],52),
  still('power-air',[430,150,-120],[640,10,-350],62),
  still('power-foot',[697,1.7,-414],[728,24,-456],74),
  still('power-yard',[690.5,1.7,-222],[728,6,-262],70),
  still('power-block',[504,1.8,-360],[560,22,-440],70),
  still('power-south',[499,9,-206],[566,12,-330],70)
])
export const areaPowerNear=group([
  {aim:[[480,30,-330],[640,20,-330]]},{tick:900},
  still('power-pier',[430,8,-206],[480,16,-280],60),
  still('power-pylons',[506,1.7,-300],[470,28,-196],66),
  still('power-north',[560,2,-505],[640,20,-530],70),
  still('power-casks',[571,2,-325],[592,2.6,-300],66),
  still('power-gate',[600,2.4,-328],[597,7,-352],66),
  still('power-sun',[498,2,-470],[478,2,-440],68)
])

// Five legs side by side are blown away. The tower after 1, 3, 6 and 14 seconds
// and when the dust has gone, from the street and from above the turbine hall.
const cut={eval:`(()=>{const {arena}=run,s=arena.plant.find('cooling1')
  for(const k of [8,9,10,11,12])arena.structures.strike(s.ids.get('leg'+k),1e4,s.ids.get('leg'+k).p.clone(),vec(1))
  return s.members.filter(m=>m.standing).length})()`}
const fall=n=>[still('power-fall-near-'+n,[655,1.8,-372],[728,27,-393],74),still('power-fall-air-'+n,[600,74,-330],[728,22,-393],62)]
export const powerFall=group([
  {aim:[[655,1.8,-372],[728,27,-393]]},{tick:120},cut,
  {tick:60},...fall(1),{tick:120},...fall(3),{tick:180},...fall(6),{tick:480},...fall(14),{tick:2400},...fall('after')
])
// A breaker is hit, the arc runs on, and the yard goes up.
const arc={eval:`(()=>{const {structures,plant}=run.arena,m=plant.find('row1').ids.get('switch2')
  structures.strike(m,1e4,m.p.clone(),vec(0,0,-1))
  return plant.arcs.length})()`}
const yard=n=>still('power-arc-'+n,[692,2.2,-224],[728,5,-262],70)
export const powerArc=group([{aim:[[692,2.2,-224],[728,5,-262]]},{tick:60},arc,{tick:3},yard('a'),{tick:24},yard('b'),{tick:60},yard('c')])
// A pylon on the quay goes over with its wires, and a wind turbine is cut at its
// foot. Both after 2 and after 9 seconds.
const fell={eval:`(()=>{const {structures,plant}=run.arena
  structures.fell(plant.find('slip'),vec(-1,0,.3).normalize())
  const m=plant.find('wind1').ids.get('tube0')
  structures.strike(m,1e4,m.p.clone(),vec(1,0,0))
  return [plant.lines.moving,structures.wrecks.size]})()`}
const down=n=>[still('power-line-'+n,[505,2,-318],[486,16,-352],74),still('power-rotor-'+n,[600,3,-512],[650,24,-527],74)]
export const powerLine=group([{aim:[[505,2,-318],[486,16,-352]]},{tick:60},fell,{tick:120},...down(2),{tick:420},...down(9)])
