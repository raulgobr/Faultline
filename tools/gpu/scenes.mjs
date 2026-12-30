// Named cameras and scripted events shared by every capture.
// Group: one fresh seeded city. Steps run in order.
import {people} from './people.mjs'
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
// Close-ups of vehicles, people and metalwork. The spots are looked up at run
// time, because traffic and pedestrians move whenever their code changes.
const spots=`(()=>{
  const {cars,crowd,city}=run.arena,round=v=>v.toArray().map(x=>+x.toFixed(2))
  const closest=(list,x,z)=>list.slice().sort((a,b)=>Math.hypot(a.p.x-x,a.p.z-z)-Math.hypot(b.p.x-x,b.p.z-z))[0]
  const on=(o,eye,at)=>({eye:round(vec(...eye).applyQuaternion(o.q).add(o.p)),target:round(vec(...at).applyQuaternion(o.q).add(o.p))})
  const car=closest(cars.filter(c=>c.kind==='car'),1.8,74),suv=closest(cars.filter(c=>c.kind==='suv'),5.5,91)
  const cab=closest(cars.filter(c=>c.kind==='cab'),-1.8,38),people=crowd.people.filter(a=>!a.pending)
  const walker=closest(people,18,66),other=closest(people,10.7,89),lamp=closest(run.arena.lamps,8,65)
  const facing=(a,side,far,up)=>{const turn=Math.atan2(a.face.x,a.face.z)+side,s=Math.sin(turn),c=Math.cos(turn)
    return {eye:round(vec(a.p.x+s*far,a.p.y+up,a.p.z+c*far)),target:round(vec(a.p.x,a.p.y+up-.1,a.p.z))}}
  run.spots={
    'car-rear':on(car,[-2.5,.95,4.3],[0,-.1,.6]),'car-front':on(car,[2.3,.65,-4.5],[0,-.15,-.5]),
    'car-side':on(car,[-4.4,.55,-.5],[0,-.1,0]),'car-wheel':on(car,[-2.3,-.1,-2.3],[-.9,-.35,-1.4]),
    'suv-front':on(suv,[-2.6,.7,-4.6],[0,0,-.5]),'cab-front':on(cab,[2.4,.9,-4.9],[0,0,-.4]),
    'cab-rear':on(cab,[2.7,.9,4.9],[0,0,.4]),
    'person-front':facing(walker,.5,2.3,1.35),'person-face':facing(walker,.35,.95,1.6),
    'person-back':facing(other,2.7,2.4,1.4),
    'lamp-post':{eye:round(vec(lamp.p.x-2.6,2.3,lamp.p.z+3.4)),target:round(vec(lamp.p.x,3.5,lamp.p.z))},
    'hydrant':{eye:[9.6,1.5,42.6],target:[7.8,.5,40.9]},'shop':{eye:[4,2.1,58],target:[14,3.6,48]},
    'roof-vents':{eye:[31.5,79.4,22],target:[37,77.5,28]},'cover':{eye:[-1.2,1.7,46.5],target:[-3.4,0,44.2]}
  }
  run.crash=suv
  return Object.fromEntries(Object.entries(run.spots).map(([k,v])=>[k,v.eye.join(' ')]))
})()`
const near=(name,fov=45,extra={})=>({shot:name,spot:name,fov,...extra})
const tool=k=>({shot:'device-'+k,eye:[3,12,96],target:[9,14,60],fov:72,gun:true})
export const groups={
  people,
  city:[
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
    still('tower-630-street',[-3,2.2,72],[24,6,28],78)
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
    still('partial-500-street',[-3,2.2,72],[24,26,28],78)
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
    still('verge',[52,1.5,-487.5],[47,.2,-484],62),
    still('lawn-roof',[40,34,-450],[34,0,-484],50)
  ],
  crater:[
    {tick:16},
    {aim:[[0,40,96],[0,0,30]]},
    {tick:420,fire:1,weapon:3},
    still('crater-rim',[7.5,2.1,47],[-1,-2.2,31],66),
    still('crater-edge',[4.6,1.7,43.6],[2.6,-.6,39.6],60),
    still('crater-above',[2,24,52],[0,-1,31],60)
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
    near('person-front',40),near('person-face',34),near('person-back',40),near('lamp-post',50),near('hydrant',46),near('shop',58),
    near('roof-vents',60),near('cover',50),
    ...[0,1,2,3].flatMap(k=>[{eval:`(()=>{run.camera.weapon=${k}
      for(let i=0;i<90;i++)run.weapon.update(1/60,run.arena.time+i/60,16/9,run.camera,run.arena)})()`},tool(k)]),
    {eval:`(()=>{const c=run.crash,n=vec(-.3,0,-1).applyQuaternion(c.q)
      run.arena.damageVehicle(c,vec(-.6,-.1,-2.3).applyQuaternion(c.q).add(c.p),n.negate(),.5)
      run.spots.crash=run.spots['suv-front'];return c.damage})()`},
    {tick:4},near('crash')
  ],
  cars:[
    {tick:16},
    {eval:`(()=>{const c=run.arena.cars.filter(c=>c.p.distanceTo(vec(0,0,30))<70)[0];run.car=c;const p=c.p;
      run.camera.at=[p.x+6,2.4,p.z+7];return p.toArray()})()`},
    {near:'car'}
  ]
}
