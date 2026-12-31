// The pump-action shotgun: the model through one cycle of the pump, and what a
// shell does to a wall, a shop front and a car.
const held=(shot,spot,extra={})=>({shot,spot,fov:72,gun:true,...extra})
const seen=(shot,spot,fov=50)=>({shot,spot,fov})
const shoot=(ticks=1)=>[{tick:1,fire:1,weapon:8},...(ticks>1?[{tick:ticks-1,weapon:8}]:[])]

// Fills run.spots: where the player stands for each target, and close-ups.
const setup=`(async()=>{
  const {solidWall}=await import('/src/game/wall-bite.js')
  const {arena,camera}=run,list=v=>[v.x,v.y,v.z],down=vec(0,0,-1)
  camera.weapon=8
  const spots=run.spots={street:{eye:[4.5,1.72,82],target:[-.8,2.6,40]}}
  const face=(b,y,x,back)=>{
    const eye=vec(b.x+x,b.base+y,b.z+b.d*.5+back),hit=arena.physics.ray(eye,down,40)
    return hit?.obj===b&&hit.tile?{b,eye,p:hit.p}:null
  }
  const store=(name,found,close)=>{
    if(!found)return
    const {eye,p}=found
    spots[name]={eye:list(eye),target:list(p)}
    spots[name+'Close']={eye:list(p.clone().add(vec(close*.35,.1,close))),target:list(p)}
  }
  const towers=arena.city.towers
  const first=(want,...at)=>{for(const b of towers)if(want(b)){const f=face(b,...at);if(f)return f}}
  store('brick',first(b=>b.residential,17.7,1.2,4.5),4)
  for(const b of towers)for(let x=-b.w*.35;x<b.w*.35&&!spots.wall;x+=.2){
    if(!b.residential)break
    const f=face(b,25.9,x,4)
    if(f&&solidWall(arena.physics.ray(f.eye,down,40)))store('wall',f,1.7)
  }
  for(const b of towers)for(let x=-b.w*.35;x<b.w*.35&&!spots.stone;x+=.2){
    if(b.residential||b.style!==2)break
    const f=face(b,21.9,x,4)
    if(f&&solidWall(arena.physics.ray(f.eye,down,40)))store('stone',f,1.7)
  }
  if(spots.wall){
    // The same wall two storeys higher, from across the street.
    const {eye,target}=spots.wall,p=vec(...target).add(vec(0,8,0))
    spots.far={eye:list(vec(...eye).add(vec(0,8,22))),target:list(p)}
    spots.farClose={eye:list(p.clone().add(vec(.6,.1,2.6))),target:list(p)}
  }
  store('glass',first(b=>!b.residential,17.7,1.2,6),5)
  store('shop',first(b=>!b.residential,1.7,1.4,8),7)
  for(const car of arena.cars){
    if(car.kind!=='car'||car.quay||car.speed)continue
    const target=car.p.clone().add(vec(0,-.12,0))
    const eye=car.p.clone().add(vec(3.6,.9,2.6).applyQuaternion(car.q))
    const line=target.clone().sub(eye),hit=arena.physics.ray(eye,line.clone().normalize(),20,null,true)
    if(hit?.obj!==car)continue
    run.car=car
    spots.car={eye:list(eye),target:list(target)}
    spots.carClose={eye:list(target.clone().addScaledVector(line,-.42)),target:list(target)}
    break
  }
  return Object.keys(spots)
})()`
const aim=spot=>({eval:`lab.aim(run.spots.${spot}.eye,run.spots.${spot}.target),1`})
// The empty shells next to the car.
const lying=`(()=>{
  const {p}=run.arena.shotgun.shells.list.filter(a=>a.resting&&a.bornAt>0).sort((a,b)=>b.bornAt-a.bornAt)[0]
  run.spots.shells={eye:[p.x+.5,p.y+.62,p.z+.6],target:[p.x,p.y,p.z]}
  return 1
})()`
const hold={eval:'run.car.velocity=run.car.speed=0,1'}

export const shotgun=[
  {tick:6},{eval:setup},
  held('rest','street'),
  held('rest-narrow','street',{w:900,h:1200}),
  {eval:'run.camera.weapon=7,1'},held('axe','street'),{eval:'run.camera.weapon=8,1'},
  aim('street'),
  ...shoot(1),held('fire-0','street'),
  {tick:2,weapon:8},held('fire-3','street'),
  {tick:5,weapon:8},held('fire-8','street'),
  {tick:12,weapon:8},held('pump-20','street'),
  {tick:4,weapon:8},held('pump-24','street'),
  {tick:6,weapon:8},held('pump-30','street'),
  {tick:20,weapon:8},held('ready-50','street'),
  aim('brick'),{tick:10,weapon:8},
  held('brick-before','brick'),...shoot(3),held('brick-flash','brick'),
  {tick:49,weapon:8},held('brick-1','brick'),seen('brick-1-close','brickClose'),
  ...shoot(52),held('brick-2','brick'),
  aim('wall'),...shoot(80),held('wall-1','wall'),seen('wall-1-close','wallClose'),
  aim('far'),...shoot(80),seen('far-1-close','farClose'),
  aim('stone'),...shoot(80),held('stone-1','stone'),seen('stone-1-close','stoneClose'),
  aim('glass'),...shoot(3),held('glass-flash','glass'),
  {tick:49,weapon:8},held('glass-1','glass'),seen('glass-1-close','glassClose'),
  ...shoot(52),held('glass-2','glass'),
  aim('shop'),...shoot(6),held('shop-flash','shop'),{tick:60,weapon:8},held('shop-1','shop'),
  hold,aim('car'),...shoot(3),held('car-flash','car'),{tick:49,weapon:8},held('car-1','car'),seen('car-1-close','carClose'),
  ...shoot(52),...shoot(52),held('car-3','car'),seen('car-3-close','carClose'),
  {eval:lying},
  seen('shells','shells',40)
]
