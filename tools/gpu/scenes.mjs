// Named cameras and scripted events shared by every capture.
// Group: one fresh seeded city. Steps run in order.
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

export const groups={
  showroom:showroom([['car'],['suv'],['cab'],['hatch',4],['van',5.4],['bus',11],['tanker',9.4]]),
  damage:showroom([['car:corner'],['car:roof'],['car:wreck'],['suv:corner'],['suv:wreck']]),
  units:showroom([['patrol',4.9],['engine',10.6],['apc',7.2],['tank',7.6],['helicopter',12]]),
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
    {tick:54},still('tower-154',[3,66,96],[25.5,43,31.4],72),
    {tick:56},still('tower-210',[3,66,96],[25.5,36,31.4],72),
    still('tower-210-street',[-3,2.2,72],[24,22,28],78),
    {tick:60},still('tower-270',[3,66,96],[25.5,30,31.4],72),
    still('tower-270-street',[-3,2.2,72],[24,16,28],78),
    {tick:120},still('tower-390-street',[-3,2.2,72],[24,8,28],78),
    {tick:240},still('tower-630',[3,66,96],[25.5,24,31.4],72),
    still('tower-630-street',[-3,2.2,72],[24,6,28],78)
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
  meteor:[
    {tick:16},
    {aim:[[0,40,96],[0,0,30]]},
    {tick:70,fire:1,weapon:3},still('meteor-070',[-14,12,78],[0,1,30],66),
    {tick:20},still('meteor-090',[-14,12,78],[0,1,30],66),
    {tick:60},still('meteor-150',[-14,12,78],[0,1,30],66),
    {tick:240},still('meteor-390',[-14,12,78],[0,1,30],66)
  ],
  cars:[
    {tick:16},
    {eval:`(()=>{const c=run.arena.cars.filter(c=>c.p.distanceTo(vec(0,0,30))<70)[0];run.car=c;const p=c.p;
      run.camera.at=[p.x+6,2.4,p.z+7];return p.toArray()})()`},
    {near:'car'}
  ]
}
