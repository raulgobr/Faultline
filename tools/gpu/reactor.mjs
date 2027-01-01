import {open,spot} from './rooms.mjs'
// The nuclear power station of Dynamo Flats: from the Lantern Quarter, from the air,
// from its yards, inside of a turbine hall and through a hole in a dome.
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
const group=steps=>Object.assign(steps,{areas:['power']})
const start=[{aim:[[500,40,-300],[590,25,-430]]},{tick:900}]

export const reactorFar=group([...start,
  still('re-lantern',[505,18,-118],[612,32,-420],56),
  still('re-air',[470,95,-300],[600,10,-420],60),
  still('re-quay',[440,9,-250],[560,20,-400],62),
  still('re-street',[553,1.8,-346],[580,24,-410],74)
])
// Bolts open the dome on the side of the road, and what they leave.
const breach={eval:`(()=>{const {structures,plant}=run.arena,s=plant.domes[1].s
  for(const id of ['wall3-7','wall2-7','wall3-6'])structures.strike(s.ids.get(id),1e4,s.ids.get(id).p.clone(),run.vec?.(1)??null)
  return s.members.filter(m=>m.standing).length})()`}
export const reactorHole=group([...start,breach,{tick:420},still('re-hole-view',[548,43,-420],[586,15,-404],62),
  still('re-hole',[540,42,-398],[582,24,-408],62),
  still('re-hole-near',[561,33,-404],[584,10,-406],74)
])
export const reactorInside=group([...start,
  still('re-gate',[588,1.8,-433.5],[578,9,-459],78),
  {aim:[[580,2,-443.4],[579,14,-466]]},{tick:30},
  still('re-inside',[580,2,-443.4],[579,14,-466],86),
  // From the deck of the operators, up the stairs from the gate.
  still('re-deck',[580.5,10.1,-453.5],[589,13,-467],82),
  still('re-pool',[620.4,2.4,-459.5],[628,-1,-470],78),
  still('re-pumps',[486,2.4,-262],[471,3.4,-281],70)
])

// Three segments side by side at the foot are blown away: the dome after 1, 3 and 6 seconds.
const cutFoot={eval:`(()=>{const {structures,plant}=run.arena,s=plant.domes[0].s
  for(const id of ['wall0-7','wall0-8','wall0-6'])structures.strike(s.ids.get(id),1e4,s.ids.get(id).p.clone(),null)
  return s.members.filter(m=>m.standing).length})()`}
const falls=n=>[still('re-fall-'+n,[518,30,-500],[584,22,-456],66)]
export const reactorFall=group([...start,cutFoot,{tick:75},...falls(1),{tick:100},...falls(3),{tick:180},...falls(6),{tick:900},...falls('after')])
// Six bolts into one segment: cracks, then the hole.
const bolt=n=>({eval:`(()=>{const {structures,plant,time}=run.arena,s=plant.domes[1].s,m=s.ids.get('wall1-7'),p=m.p.clone()
  p.set(s.p.x-19.6,s.p.y+15,s.p.z+4.6)
  for(let i=0;i<${n};i++)structures.strike(m,100,p.clone(),null)
  run.arena.plant.tested=1
  return [m.hp,m.standing]})()`})
export const reactorCrack=group([...start,bolt(2),{tick:5},still('re-crack-2',[545,17,-398],[565,15,-402],60),bolt(1),{tick:5},still('re-crack-3',[545,17,-398],[565,15,-402],60),bolt(1),{tick:5},still('re-crack-4',[545,17,-398],[565,15,-402],60)])

// Behind the fences and in front of them.
export const reactorSite=group([...start,
  still('rs-gate',[590,2.4,-322],[605,5,-352],70),
  still('rs-casks',[570,3.4,-318],[592,3,-300],68),
  still('rs-guests',[533,2.2,-272],[538,4,-300],72),
  still('rs-ring',[546,12,-506],[600,8,-440],66),
  still('rs-lane',[658.3,1.8,-351],[658,3.4,-420],70),
  still('rs-brigade',[574,5,-256],[556,6,-218],68),
  still('rs-clear',[634,3.4,-349],[640,.4,-366],70),
  still('rs-basin',[692,6,-420],[718,1,-396],66),
  still('rs-quayhouse',[498,6,-262],[474,4,-238],72)
])

// The halls from inside. The two turbine halls at the ends are open to the third.
const hall=(works,f)=>({eval:open(`(run.arena.city.towers.find(b=>b.works==='${works}').index)`,f)})
export const reactorHalls=group([{aim:[[540,3,-433],[520,3,-433]]},{tick:60},
  hall('turbine',0),spot('rh-turbine','works'),spot('rh-turbine-back','works-back'),
  hall('control',1),still('rh-control',[531.2,5.9,-354.2],[543,5.6,-358.5],72),still('rh-control-desk',[538.2,5.7,-359.8],[543,5.9,-357],70),
  hall('turbine',1),spot('rh-pumps','works'),hall('visitors',0),spot('rh-visitors','works-back'),
  hall('brigade',0),spot('rh-brigade','works')
])

// The station in trouble: its pumps are gone, so the cores heat up and red lamps turn.
// Then a core is lost, every valve stands wide open, and after the countdown nothing
// is left of the block.
const pumps={eval:`(()=>{const {plant,structures,reactor}=run.arena
  for(const s of plant.pumps)for(const m of [...s.members])if(m.standing)structures.strike(m,1e5,m.p.clone(),vec(1))
  return [plant.works('pumps'),reactor.state]})()`}
const lost={eval:`(()=>{const {reactor}=run.arena,was=reactor.state;reactor.lose(null);return [was,reactor.state]})()`}
export const reactorAlarm=group([...start,pumps,{tick:900},
  still('ra-alarm',[545,10,-372],[580,22,-410],70),still('ra-alarm-night',[545,10,-372],[580,22,-410],70,{look:'night'}),
  hall('control',1),still('ra-control',[531.2,5.9,-354.2],[543,5.6,-358.5],72),
  lost,{tick:110},still('ra-critical',[520,24,-500],[575,26,-420],70),still('ra-critical-far',[470,40,-250],[590,25,-430],60),
  {tick:2600},still('ra-after',[470,40,-250],[590,25,-430],60)
])
