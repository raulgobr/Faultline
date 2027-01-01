// Named cameras and scripted events shared by every capture.
// Group: one fresh seeded city. Steps run in order.
import {damageCars,damageUnits,damageStreet,damageFront,damageFell,damageWall,damageCrush,damageBeside,damageScreen} from './damage.mjs'
import {hillsnear} from './hills-near.mjs'
import {model} from './model.mjs'
import {round} from './round.mjs'
import {busy,grand} from './grand.mjs'
import {heli} from './heli.mjs'
import {people} from './people.mjs'
import {green,greenHills,greenTown} from './green.mjs'
import {crowdTour,crowdNight} from './crowd.mjs'
import {crowdCost,folk,hikers,holds,oldTerminal,terminalFolk} from './crowd-wide.mjs'
import {halls} from './halls.mjs'
import {skin} from './skin.mjs'
import {gait} from './gait.mjs'
import {fighter} from './fighter.mjs'
import {strike} from './strike.mjs'
import {boats,craft,twins} from './boats.mjs'
import {ferry} from './ferry.mjs'
import {smoke} from './smoke.mjs'
import {armyAction,armyStorm,soldierPoses,truckShow} from './army.mjs'
import {fall} from './fall.mjs'
import {tenantHit} from './tenant-hit.mjs'
import {ambulance,rescue} from './medics.mjs'
import {engine} from './engine.mjs'
import {roads} from './roads.mjs'
import {streets} from './streets.mjs'
import {countryRoads} from './country-roads.mjs'
import {petrol,petrolnear,petrolfire,petrolsoot} from './petrol.mjs'
import {doors} from './doors.mjs'
import {lobby,lobbyShut} from './lobby.mjs'
import {blaze} from './blaze.mjs'
import {wildfire,wildfireAir} from './wildfire.mjs'
import {livestock,livestockalm,livestockpets} from './livestock.mjs'
import {avalanche,cableway} from './cableway.mjs'
import {rooms,storeys,residents} from './rooms.mjs'
import {furniture} from './furniture.mjs'
import {roomRocket,roomShells,roomFronts,roomProbe} from './rooms-hit.mjs'
import {shotgun} from './shotgun.mjs'
import {shotpeople} from './shotgun-people.mjs'
import {cutter,tug,tugbreak,tugwreck} from './cutter.mjs'
import {berths,wheel,gunner,losses,spray,track,ram} from './helm.mjs'
import {ships} from './ships.mjs'
import {shotdents,shotwalls} from './shotgun-walls.mjs'
import {mask,heat} from './mask.mjs'
import {wheels,garage,crowns} from './wheels.mjs'
import {trees} from './trees.mjs'
import {conifers,conifersLight,conifersWood} from './conifers.mjs'
import {rimViews} from './rims.mjs'
import {cabin} from './cabin.mjs'
import {tank,tankNarrow,tankRubble} from './tank.mjs'
import {fly,flyfield,flyjet} from './fly.mjs'
import {jet,jetpark} from './jet.mjs'
import {landing,sinking} from './landing.mjs'
import {flood,floodlook,floodforce} from './flood.mjs'
import {land,horizon} from './land.mjs'
import {seams,softedges,roadsout,farview,tunnels,dents,newflood,quays} from './flatland.mjs'
import {country} from './country.mjs'
import {pinewood,pinewoodFire,pinewoodLife,pinewoodRoll} from './pinewood.mjs'
import {scene} from './scene.mjs'
import {undergrowth} from './undergrowth.mjs'
import {reservoir,reservoirbreak} from './reservoir.mjs'
import {airport,airportFire} from './area-airport.mjs'
import {airfield} from './airfield.mjs'
import {runways,runlights,rungear,rundark,runstands} from './runways.mjs'
import {flights} from './flights.mjs'
import {jets,jetsbreak,jetsgate} from './jets.mjs'
import {concourse,concourseFall} from './concourse.mjs'
import {cargo,cargoChain,cargoFall,cargoNight} from './cargo.mjs'
import {ramp,ramppush,rampwide,rampbus,rampfire,rampguide,rampseats,rampbreak,rampyard} from './ramp.mjs'
import {hills,hillstank,hillsfall} from './area-hills.mjs'
import {goldfield,goldfieldFire,goldtry,goldground,goldmachines,goldbales} from './goldfield.mjs'
import {highmoor,highmoorFire} from './highmoor.mjs'
import {oldtown,oldtownFall} from './area-oldtown.mjs'
import {hydrants,mains,gaslines,blackouts} from './utilities.mjs'
import {docks} from './area-docks.mjs'
import {areaFort,areaFortNear} from './area-fort.mjs'
import {west} from './west.mjs'
import {rail,derail} from './train.mjs'
import {platforms} from './platforms.mjs'
import {coachwork} from './coachwork.mjs'
import {charges,chargehand,chargefall,chargeblow} from './charges.mjs'
import {refinery,refineryNear,refineryChain,refineryNight} from './area-refinery.mjs'
import {steelstack,steelcrane,steelfire,steelburst} from './steelwork.mjs'
import {night,nightfight,nightpower,skylight,nightshore} from './night.mjs'
import {weather,lightning} from './storm.mjs'
import {quake,tornado,waterspout} from './quake.mjs'
import {areaPier,wheelRun,pierBreak} from './area-pier.mjs'
import {areaPower,areaPowerNear,powerFall,powerArc,powerLine} from './area-power.mjs'
import {reactorFar,reactorHole,reactorInside,reactorFall,reactorCrack,reactorSite,reactorHalls,reactorAlarm} from './reactor.mjs'
import {meltdown,meltdownAfter,meltdownStreet,meltdownTime} from './meltdown.mjs'
import {boss,bossClose,bossStreet,bossWater,bossFight,bossFall} from './boss.mjs'
import {powerClose} from './power.mjs'
import {meridian,meridianFall,meridianInside,meridianNight} from './meridian.mjs'
import {quarryPit,quarryShot,quarryWorks,quarryYard,quarryBreak,quarrySiren} from './quarry.mjs'
import {missions} from './missions.mjs'
import {masonry} from './masonry.mjs'
import {lorries} from './trucks.mjs'
import {curtain} from './curtain.mjs'
import {swatch} from './swatch.mjs'
import {hospital} from './hospital.mjs'
import {faces} from './face.mjs'
import {escapes} from './escapes.mjs'
import {shops,shopsinside,shopsdoor} from './shops.mjs'
import {roofs} from './roofs.mjs'
import {birds,birdquay,birddusk,birdwild,birdshow} from './birds.mjs'
import {hillside,hillbowl,rockfall,offroad} from './footing.mjs'
import {cloud,cloudLooks,cloudClose,cloudLive,cloudBefore,cloudAsh,cloudFilm,cloudFilmNight,cloudReal} from './cloud.mjs'
import {forest,forestfall} from './forest.mjs'
import {animals} from './animals.mjs'
import {sealife} from './sealife.mjs'
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})

// One vehicle at a time on an open stretch of the east waterfront, in full
// sun, with the rest of the traffic cleared away. The stage is a fixed spot,
// so a camera set in metres means the same thing for every model.
const stage=[224,0,40]
const show=name=>`(async()=>{
  const {arena}=run,{buildUnit,updateUnit}=await import('/src/game/fleet.js')
  const name=${JSON.stringify(name)},[kind,state]=name.split(':')
  const here=o=>Math.hypot(o.p.x-${stage[0]},o.p.z-${stage[2]})<75
  run.fleet??=arena.cars.slice()
  arena.objects=arena.objects.filter(o=>!o.vehicle&&!o.military||!here(o))
  arena.cars=arena.cars.filter(o=>!here(o))
  const unit=['patrol','engine','apc','tank','helicopter'].includes(kind)
  let car
  if(unit){
    car=buildUnit(kind)
    Object.assign(car,{hp:100,military:true,active:false})
  }else{
    const pool=run.fleet.filter(c=>c.kind===kind&&!c.staged)
    car=pool.find(c=>c.occupied&&c.speed)||pool[0]
    if(!car)return 'no '+kind
    car.staged=true
  }
  car.p=vec(${stage[0]},car.s.y*.5+(kind==='helicopter'?1.2:.035),${stage[2]})
  car.q=run.camera.q.clone().identity()
  car.velocity=0
  arena.objects.push(car)
  if(unit)updateUnit(car,1/60,0)
  else arena.cars.push(car)
  if(state){
    const {crumple,updateCar}=await import('/src/game/traffic.js')
    const at=(x,y,z)=>car.p.clone().add(vec(x,y,z)),half=car.s.z*.5
    if(state==='corner')crumple(car,at(car.s.x*.43,-.1,-half),vec(0,0,1),.43)
    if(state==='roof')crumple(car,at(0,car.s.y*.45,.1),vec(0,1,0),.6)
    if(state==='wreck'){
      crumple(car,at(-.3,-.1,-half),vec(0,0,1),.5)
      arena.physics.attach(car)
      Object.assign(car,{active:true})
      // The burnt body on its own, without the fireball in front of it.
      arena.emit=()=>{}
      arena.wreck(car)
      delete arena.emit
      updateCar(car,car.p,1/60)
    }
  }
  return [name,car.parts.length,car.full?.length]
})()`
// Take the dust away at once, to see what it hides. It takes minutes to clear.
const settled='run.arena.dust=new run.arena.dust.constructor(),1'
// Take every bay out of one storey, apart from its corners.
const level=(x,z,f)=>`(async()=>{
  const {breakTile}=await import('/src/game/structure.js'),{arena}=run
  const b=arena.city.towers.find(b=>b.x===${x}&&b.z===${z}),row=b.rows[${f}]
  const gone=row.tiles.filter(t=>t.i%4||t.j%4)
  for(const t of gone)breakTile(row,t)
  arena.wound(b,gone,vec(b.x,b.base+${f*4+2},b.z),'cut')
  return gone.length
})()`
const around=(name,x,y,z,fov=50,aim=.62)=>still(name,
  [stage[0]+x,y,stage[2]+z],[stage[0],aim,stage[2]],fov)
const views=(name,length=4.6)=>{
  const k=length*.5-2.3
  return [
    around(name+'-front5',-3.1,1.65,-4.2-k),
    around(name+'-rear5',-3.1,1.65,4.2+k),
    around(name+'-side5',-5-k,1.5,0),
    around(name+'-front12',-6.4,1.7,-10.2-k,38),
    around(name+'-far40',-19,1.7,-35,16)
  ]
}
const showroom=(names)=>[{tick:1},...names.flatMap(([name,length])=>[{eval:show(name)},...views(name.replace(':','-'),length)])]

// Close-ups of vehicles, people and metalwork. The spots are looked up at run
// time, because traffic and pedestrians move whenever their code changes.
const spots=`(()=>{
  const {cars,crowd,city}=run.arena,round=v=>v.toArray().map(x=>+x.toFixed(2))
  const closest=(list,x,z)=>list.slice().sort((a,b)=>Math.hypot(a.p.x-x,a.p.z-z)-Math.hypot(b.p.x-x,b.p.z-z))[0]
  const on=(o,eye,at)=>({eye:round(vec(...eye).applyQuaternion(o.q).add(o.p)),target:round(vec(...at).applyQuaternion(o.q).add(o.p))})
  const car=closest(cars.filter(c=>c.kind==='car'),1.8,74),suv=closest(cars.filter(c=>c.kind==='suv'),5.5,91)
  const cab=closest(cars.filter(c=>c.kind==='cab'),-1.8,38),people=crowd.people.filter(a=>!a.pending)
  const walker=closest(people,18,66),other=closest(people,10.7,89),lamp=closest(run.arena.lamps,8,65)
  const planter=closest(run.arena.objects.filter(o=>o.kind==='planter'),8,60),above=v=>planter.p.clone().add(vec(...v))
  const coat=closest(people.filter(a=>a.style.drape==='coat'||a.style.longCoat),10,70)??other
  const facing=(a,side,far,up)=>{const turn=Math.atan2(a.face.x,a.face.z)+side,s=Math.sin(turn),c=Math.cos(turn)
    return {eye:round(vec(a.p.x+s*far,a.p.y+up,a.p.z+c*far)),target:round(vec(a.p.x,a.p.y+up-.1,a.p.z))}}
  run.spots={
    'car-rear':on(car,[-2.5,.95,4.3],[0,-.1,.6]),'car-front':on(car,[2.3,.65,-4.5],[0,-.15,-.5]),
    'car-side':on(car,[-4.4,.55,-.5],[0,-.1,0]),'car-wheel':on(car,[-2.3,-.1,-2.3],[-.9,-.35,-1.4]),
    'suv-front':on(suv,[-2.6,.7,-4.6],[0,0,-.5]),'cab-front':on(cab,[2.4,.9,-4.9],[0,0,-.4]),
    'cab-rear':on(cab,[2.7,.9,4.9],[0,0,.4]),
    'person-front':facing(walker,.5,2.3,1.35),'person-face':facing(walker,.35,.95,1.6),
    'person-back':facing(other,2.7,2.4,1.4),'coat-back':facing(coat,2.8,1.9,1.3),
    'planter':{eye:round(above([-1.05,.75,.95])),target:round(above([0,.35,0]))},
    'lamp-post':{eye:round(vec(lamp.p.x-2.6,2.3,lamp.p.z+3.4)),target:round(vec(lamp.p.x,3.5,lamp.p.z))},
    'hydrant':{eye:[9.6,1.5,42.6],target:[7.8,.5,40.9]},'shop':{eye:[4,2.1,58],target:[14,3.6,48]},
    'roof-vents':{eye:[31.5,79.4,22],target:[37,77.5,28]},'cover':{eye:[-1.2,1.7,46.5],target:[-3.4,0,44.2]}
  }
  run.crash=suv
  return Object.fromEntries(Object.entries(run.spots).map(([k,v])=>[k,v.eye.join(' ')]))
})()`
const near=(name,fov=45,extra={})=>({shot:name,spot:name,fov,...extra})
const tool=k=>({shot:'device-'+k,eye:[3,12,96],target:[9,14,60],fov:72,gun:true})
// How much powder lies on the streets of the main district, and where most.
const powderReport=`(()=>{const d=run.fx.history.data;let n=0,sum=0,max=0,at=0
  for(let i=0;i<512*512;i++){const g=d[i*4+1];if(g){n++;sum+=g;if(g>max){max=g;at=i}}}
  return {squareMetres:n,mean:sum/Math.max(n,1),max,x:at%512-256,z:Math.floor(at/512)-256}})()`
export const groups={
  busy,
  seams,softedges,roadsout,farview,tunnels,dents,newflood,quays,
  round,grand,
  ramp,ramppush,rampwide,
  rampfire,rampbus,rampguide,rampseats,rampbreak,rampyard,
  forest,forestfall,
  cloud,cloudLooks,cloudClose,cloudLive,cloudBefore,cloudAsh,cloudFilm,cloudFilmNight,cloudReal,
  animals,
  sealife,
  avalanche,cableway,
  halls,
  conifers,conifersLight,conifersWood,
  hillside,hillbowl,rockfall,offroad,
  country,
  pinewood,pinewoodFire,pinewoodLife,pinewoodRoll,
  scene,
  undergrowth,
  reservoir,reservoirbreak,
  damageCars,damageUnits,damageStreet,damageFront,damageFell,damageWall,damageCrush,damageBeside,damageScreen,
  masonry,
  shops,shopsinside,shopsdoor,
  ferry,
  hillsnear,highmoor,highmoorFire,
  lorries,
  roofs,birds,birdquay,birddusk,birdwild,birdshow,
  green,greenHills,greenTown,
  charges,chargehand,chargefall,chargeblow,
  night,nightfight,nightpower,nightshore,skylight,
  weather,lightning,
  refinery,refineryNear,refineryChain,refineryNight,
  steelstack,steelcrane,steelfire,steelburst,
  streets,countryRoads,
  flood,floodlook,floodforce,
  missions,
  furniture,
  swatch,
  areaPier,wheelRun,pierBreak,
  quake,tornado,waterspout,
  areaFort,areaFortNear,west,
  rail,derail,platforms,
  boss,bossClose,bossStreet,bossWater,bossFight,bossFall,
  coachwork,
  engine,
  wheels,garage,crowns,
  land,horizon,airport,airportFire,airfield,
  runways,runlights,rungear,
  jets,
  jetsgate,jetsbreak,
  flights,
  concourse,concourseFall,
  cargo,cargoChain,cargoFall,cargoNight,
  wildfire,wildfireAir,livestock,livestockalm,livestockpets,
  rundark,runstands,
  trees,
  cabin,
  crowdNight,
  crowdCost,folk,hikers,holds,oldTerminal,terminalFolk,crowdTour,
  fly,flyfield,flyjet,jet,jetpark,
  docks,
  areaPower,areaPowerNear,powerFall,powerArc,powerLine,powerClose,
  reactorFar,reactorHole,reactorInside,reactorFall,reactorCrack,reactorSite,reactorHalls,reactorAlarm,
  meltdown,meltdownAfter,meltdownStreet,
  meridian,meridianFall,meridianInside,meridianNight,
  meltdownTime,
  quarryPit,quarryShot,quarryWorks,quarryYard,quarryBreak,
  quarrySiren,
  oldtown,oldtownFall,
  fighter,
  strike,
  people,boats,craft,twins,smoke,roads,petrol,petrolnear,petrolfire,blaze,rooms,storeys,residents,shotgun,berths,wheel,ambulance,skin,mask,fall,gait,doors,truck:truckShow,soldiers:soldierPoses,army:armyAction,storm:armyStorm,rescue,tank,tankNarrow,tankRubble,track,losses,gunner,spray,heat,landing,sinking,petrolsoot,roomRocket,roomShells,roomFronts,roomProbe,tenantHit,shotpeople,ram,shotwalls,shotdents,
  people,boats,craft,twins,smoke,roads,petrol,petrolfire,blaze,rooms,storeys,residents,shotgun,berths,wheel,ambulance,skin,mask,fall,gait,doors,truck:truckShow,soldiers:soldierPoses,army:armyAction,storm:armyStorm,rescue,tank,tankNarrow,tankRubble,track,losses,gunner,spray,heat,landing,sinking,petrolsoot,roomRocket,roomShells,roomFronts,roomProbe,tenantHit,shotpeople,ram,shotwalls,shotdents,
  hydrants,mains,gaslines,blackouts,curtain,
  people,boats,craft,twins,smoke,roads,petrol,petrolfire,blaze,rooms,storeys,residents,shotgun,ships,berths,wheel,ambulance,skin,mask,fall,gait,doors,truck:truckShow,soldiers:soldierPoses,army:armyAction,storm:armyStorm,rescue,tank,tankNarrow,tankRubble,track,losses,gunner,spray,heat,landing,sinking,petrolsoot,roomRocket,roomShells,roomFronts,roomProbe,tenantHit,shotpeople,ram,shotwalls,shotdents,
  people,boats,craft,twins,smoke,roads,petrol,petrolfire,blaze,rooms,storeys,residents,shotgun,berths,cutter,tug,tugwreck,tugbreak,wheel,ambulance,skin,mask,fall,gait,doors,truck:truckShow,soldiers:soldierPoses,army:armyAction,storm:armyStorm,rescue,tank,tankNarrow,tankRubble,track,losses,gunner,spray,heat,landing,sinking,petrolsoot,roomRocket,roomShells,roomFronts,roomProbe,tenantHit,shotpeople,ram,shotwalls,shotdents,
  hills,hillstank,hillsfall,goldfield,goldfieldFire,goldtry,goldground,goldmachines,goldbales,
  model,
  heli,
  hospital,
  faces:faces(show),
  lobby,lobbyShut,
  escapes,
  showroom:showroom([['car'],['suv'],['cab'],['hatch',4],['van',5.4],['tanker',9.4]]),
  damage:showroom([['car:corner'],['car:roof'],['car:wreck'],['suv:corner'],['suv:wreck']]),
  units:showroom([['patrol',4.9],['engine',10.6],['apc',7.2],['tank',7.6],['helicopter',12]]),
  rims:[{tick:1},...['car','cab','suv','hatch','van','patrol','tanker','engine','apc'].flatMap(name=>[{eval:show(name)},...rimViews(name)])],
  city:[
    still('shops',[-10.4,1.8,75.5],[-14.6,2.5,82.5],58),
    still('bakery',[-10.2,1.8,97],[-15.6,2.3,86],58),
    {tick:16},
    still('start',[3,66,96],[25.5,43.2,31.4],72,{gun:true}),
    still('street',[4.5,1.86,82],[-.8,3.8,40],60),
    still('avenue',[-3.2,2.4,105],[3,4,43],58),
    still('city',[6,87,135],[36,47,10],66),
    still('roofs',[2,89,108],[38,71,-13],58),
    still('skyline',[-60,70,190],[-260,55,420],62),
    still('harbor',[40,9,238],[-60,18,520],60),
    still('facade',[14.5,14,57],[28,17,46],55),
    still('lobby',[4,1.8,62],[13,3,50],62),
    still('plaza',[17,2.2,104],[33,3,78],62),
    still('canyon',[0,1.8,20],[1,22,-60],74),
    still('north',[56,15,-448],[35,15,-539],53),
    still('bridge',[-32,54,-258],[56,25,-353],53),
    still('market',[97.1,4.2,-507],[83,3.51,-519],56),
    still('crossing',[58,2,-336],[57,10,-426],61)
  ],
  tower:[
    {tick:16},
    {aim:[[3,66,96],[25.5,37.5,31.4]]},
    {tick:36,fire:36},
    still('tower-036',[3,66,96],[25.5,43,31.4],72),
    {tick:27},still('tower-063',[3,66,96],[25.5,43,31.4],72),
    {tick:37},still('tower-100',[3,66,96],[25.5,43,31.4],72),
    {tick:30},still('tower-130',[3,66,96],[25.5,43,31.4],72),
    {tick:24},still('tower-154',[3,66,96],[25.5,43,31.4],72),
    still('tower-154-close',[2,30,62],[26,36,34],66),
    {tick:26},still('tower-180',[3,66,96],[25.5,40,31.4],72),
    {tick:30},still('tower-210',[3,66,96],[25.5,36,31.4],72),
    still('tower-210-street',[-3,2.2,72],[24,22,28],78),
    {tick:30},still('tower-240',[3,66,96],[25.5,33,31.4],72),
    {tick:30},still('tower-270',[3,66,96],[25.5,30,31.4],72),
    still('tower-270-street',[-3,2.2,72],[24,16,28],78),
    {tick:30},still('tower-300',[3,66,96],[25.5,27,31.4],72),
    {tick:30},still('tower-330-street',[-3,2.2,72],[24,10,28],78),
    {tick:60},still('tower-390-street',[-3,2.2,72],[24,8,28],78),
    {tick:240},still('tower-630',[3,66,96],[25.5,24,31.4],72),
    still('tower-630-street',[-3,2.2,72],[24,6,28],78),
    {tick:700},{eval:settled},still('tower-1330',[3,66,96],[25.5,8,31.4],72),
    still('tower-1330-street',[-3,2.2,72],[24,6,28],78),
    still('tower-1330-pile',[-6,7,8],[24,3,30],74)
  ],
  // The same tower cut close to its roof. The front runs out of weight and
  // leaves a broken stump standing.
  partial:[
    {tick:16},
    {aim:[[3,66,96],[25.5,61,31.4]]},
    {tick:36,fire:36},
    {tick:44},still('partial-080',[3,66,96],[25.5,57,31.4],62),
    {tick:50},still('partial-130',[3,66,96],[25.5,57,31.4],62),
    {tick:50},still('partial-180',[3,66,96],[25.5,53,31.4],62),
    {tick:50},still('partial-230',[3,66,96],[25.5,48,31.4],62),
    still('partial-230-street',[-3,2.2,72],[24,34,28],78),
    {tick:270},still('partial-500',[3,66,96],[25.5,48,31.4],62),
    still('partial-500-street',[-3,2.2,72],[24,26,28],78),
    {tick:700},{eval:settled},still('partial-1200',[3,66,96],[25.5,40,31.4],62),
    still('partial-1200-street',[-3,2.2,72],[24,20,28],78)
  ],
  // Every column of one storey goes at once, apart from the corners. The
  // tower comes straight down and ends as one heap on its own footprint.
  sink:[
    {tick:16},
    {eval:level(28,28,6)},
    {tick:100},still('sink-100',[3,66,96],[25.5,40,31.4],72),
    {tick:70},still('sink-170',[3,66,96],[25.5,33,31.4],72),
    {tick:70},still('sink-240',[3,66,96],[25.5,24,31.4],72),
    still('sink-240-street',[-3,2.2,72],[24,14,28],78),
    {tick:700},{eval:settled},still('sink-940',[3,66,96],[25.5,6,31.4],72),
    still('sink-940-street',[-3,2.2,72],[24,6,28],78),
    still('sink-940-close',[4,2.2,52],[22,5,36],66)
  ],
  // One tower comes down. Watched from the roof, the avenue and two canyons.
  dust:[
    {tick:16},
    {aim:[[3,66,96],[25.5,37.5,31.4]]},
    {tick:36,fire:36},
    ...[[218,'a'],[50,'b'],[50,'c'],[70,'d'],[110,'e'],[240,'f'],[600,'g'],[1500,'h']].flatMap(([tick,at])=>[
      {tick},
      still('dust-'+at+'-roof',[3,66,96],[6,24,28],72),
      still('dust-'+at+'-avenue',[1.5,2,122],[-1,15,30],62),
      still('dust-'+at+'-canyon',[-2,2,-72],[1,15,30],66),
      still('dust-'+at+'-cross',[-88,2.2,1.5],[0,14,12],66)
    ])
  ],
  blast:[
    {tick:16},
    {aim:[[4,22,78],[26,20,44]]},
    {tick:16,fire:1},still('blast-016',[4,22,78],[26,20,44],66),
    {tick:6},still('blast-022',[4,22,78],[26,20,44],66),
    {tick:12},still('blast-034',[4,22,78],[26,20,44],66),
    {tick:30},still('blast-064',[4,22,78],[26,20,44],66),
    {tick:90},still('blast-154',[4,22,78],[26,20,44],66),
    still('blast-hole',[17,20,64],[27,20,50],58)
  ],
  // Close views of the ground, as someone walking the city sees it.
  ground:[
    {tick:16},
    still('asphalt',[1.6,1.7,48],[1.2,0,40],62),
    still('paint',[5.4,1.6,39],[4.6,0,33.5],62),
    still('kerb',[6.2,1.25,29.5],[8.6,.15,25.5],55),
    still('flags',[11.6,1.7,33],[9.2,.2,28.5],62),
    still('corner',[10.6,1.8,13.6],[7.6,.1,8.6],62),
    still('verge',[23,1.5,-476.4],[21,.24,-479.8],62),
    still('lawn-roof',[40,34,-450],[34,0,-484],50)
  ],
  crater:[
    {tick:16},
    {aim:[[0,40,96],[0,0,30]]},
    {tick:420,fire:1,weapon:3},
    // The cloud hides the crater at first.
    {tick:1800},
    still('crater-rim',[7.5,2.1,47],[-1,-2.2,31],66),
    still('crater-edge',[4.6,1.7,43.6],[2.6,-.6,39.6],60),
    still('crater-above',[2,24,52],[0,-1,31],60)
  ],
  // The street once the dust of a collapse has come down.
  settled:[
    {tick:16},
    {aim:[[3,66,96],[25.5,37.5,31.4]]},
    {tick:36,fire:36},
    {tick:594},
    {eval:powderReport},
    still('settled-10s',[-3,2.2,72],[14,.4,48],70),
    {tick:1500},
    {eval:powderReport},
    still('settled-35s',[-3,2.2,72],[14,.4,48],70),
    still('settled-walk',[9,1.8,66],[12.5,.2,58],62),
    still('settled-roof',[-20,46,84],[14,0,48],56)
  ],
  meteor:[
    {tick:16},
    {aim:[[0,40,96],[0,0,30]]},
    {tick:70,fire:1,weapon:3},still('meteor-070',[-14,12,78],[0,1,30],66),
    {tick:20},still('meteor-090',[-14,12,78],[0,1,30],66),
    {tick:60},still('meteor-150',[-14,12,78],[0,1,30],66),
    {tick:240},still('meteor-390',[-14,12,78],[0,1,30],66)
  ],
  finish:[
    {tick:16},{eval:spots},
    near('car-rear'),near('car-front'),near('car-side',42),near('car-wheel',40),near('suv-front'),near('cab-front'),near('cab-rear'),
    near('person-front',40),near('person-face',34),near('person-back',40),near('coat-back',44),near('planter',52),near('lamp-post',50),near('hydrant',46),near('shop',58),
    near('roof-vents',60),near('cover',50),
    ...[0,1,2,3].flatMap(k=>[{eval:`(()=>{run.camera.weapon=${k}
      for(let i=0;i<90;i++)run.weapon.update(1/60,run.arena.time+i/60,16/9,run.camera,run.arena)})()`},tool(k)]),
    {eval:`(()=>{const c=run.crash,n=vec(-.3,0,-1).applyQuaternion(c.q)
      run.arena.damageVehicle(c,vec(-.6,-.1,-2.3).applyQuaternion(c.q).add(c.p),n.negate(),.5)
      run.spots.crash=run.spots['suv-front'];return c.damage})()`},
    {tick:4},near('crash')
  ],
  parks:[
    {tick:16},
    still('linden-path',[-28,1.75,-575],[-20.4,1.9,-588.6],66),
    still('linden-pool',[-13.5,1.75,-580.5],[-20.2,1.5,-588],58),
    still('courts',[128,1.75,-628],[143,2,-646],66),
    still('promenade',[88,1.9,-474],[128,2,-488],66),
    still('plaza-works',[46,1.75,101],[28,4,84],62)
  ],
  cars:[
    {tick:16},
    {eval:`(()=>{const c=run.arena.cars.filter(c=>c.p.distanceTo(vec(0,0,30))<70)[0];run.car=c;const p=c.p;
      run.camera.at=[p.x+6,2.4,p.z+7];return p.toArray()})()`},
    {near:'car'}
  ]
}
