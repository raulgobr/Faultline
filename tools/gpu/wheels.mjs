// The player at the wheel: getting in, the chase view in a street, a curve, a
// slide, a crash, and the bigger vehicles. The page drives through the real core
// in pilot.js, so what is drawn is what the camera of the game would show.
export const setup=`Promise.all([import('/src/game/pilot.js'),import('/src/game/common.js')]).then(([pilot,{rot}])=>{
  const {arena,player,fx}=run,keys=new Set(),view={},input={held:k=>keys.has(k),consumeFire:()=>false,stickX:0,stickY:0}
  const a=v=>[v.x,v.y,v.z]
  run.go=(n,held='',each)=>{
    keys.clear()
    for(const k of held.split(' '))if(k)keys.add(k)
    for(let i=0;i<n;i++){
      arena.step(1/60,player.craft?pilot.drive(arena,player,input,1/60):{origin:player.eye,dir:player.dir,weapon:0,fire:false,rate:1})
      arena.crowd.step(1/60,player.eye,player);fx.step(1/60,arena);arena.dust.step(1/60,arena);run.step++
      if(player.craft){
        Object.assign(view,player.view({fov:63,quality:'high'}))
        pilot.look(arena,player,view,1/60)
        run.spots.chase={eye:a(view.eye),target:a(vec(0,0,-10).applyQuaternion(view.q).add(view.eye))}
      }
      each?.()
    }
    const {craft}=player,o=run.car
    return craft?{speed:+craft.speed.toFixed(1),hp:+craft.hp.toFixed(0),of:craft.maxHp,gear:craft.gear,slide:+craft.slide.toFixed(2),p:a(o.p).map(x=>+x.toFixed(1)),damage:o.damage}:'on foot'
  }
  // Beside the car, seen from its frame.
  run.beside=(x,y,z,ty=0)=>{const {p,q}=run.car;run.spots.side={eye:a(vec(x,y,z).applyQuaternion(q).add(p)),target:a(p.clone().setY(p.y+ty))}}
  run.take=car=>{
    run.car=car
    player.eye.set(-(car.s.x*.5+1),0,0).applyQuaternion(car.q).add(car.p).setY(1.72)
    player.flying=false
    run.spots??={}
    return pilot.board(arena,player)
  }
  run.place=(car,x,z,yaw)=>{
    car.p.set(x,car.s.y*.5+.03,z);car.q.copy(rot(0,yaw))
    arena.physics.guides.touch(car);car.body.setTranslation(car.p,true);car.body.setRotation(car.q,true)
  }
  run.parked=kind=>arena.cars.find(c=>c.kind===kind&&!c.speed&&!c.active)
  run.off=()=>pilot.alight(arena,player)
  return 'ready'
})`
const near=(kind,x,z)=>`(()=>{const c=run.arena.cars.filter(c=>c.kind==='${kind}'&&c.speed&&c.occupied&&c.velocity>5&&!c.turn&&!c.deck)
  .sort((a,b)=>Math.hypot(a.p.x-(${x}),a.p.z-(${z}))-Math.hypot(b.p.x-(${x}),b.p.z-(${z})))[0]
  return [run.take(c),c.axis,c.sign,c.p.toArray()]})()`
const chase=(name,fov=63)=>({shot:name,spot:'chase',fov}),side=(name,fov=50)=>({shot:name,spot:'side',fov})
export const wheels=[
  {tick:90},{eval:setup},
  {eval:near('cab',0,30)},{eval:'run.go(14)'},{eval:'run.beside(-6,2.2,4)'},side('wheels-door'),
  {eval:"run.go(110,'KeyW')"},chase('wheels-street'),
  {eval:"run.go(60,'KeyW')"},chase('wheels-street-2'),
  {eval:"run.go(36,'KeyW KeyD')"},chase('wheels-curve'),{eval:'run.beside(-7,1.5,-7)'},side('wheels-lean'),
  {eval:'run.off()'},{eval:'run.go(50)'},
  {eval:"(()=>{const c=run.parked('car');run.place(c,-28,107,-Math.PI/2);return run.take(c)})()"},
  {eval:"run.go(120,'KeyW')"},{eval:"run.go(70,'KeyW KeyD ShiftLeft')"},chase('wheels-drift'),{eval:'run.beside(8,5,9)'},side('wheels-drift-side',60),
  {eval:'[run.arena.skids?.count,Array.from(run.arena.skids?.data.slice(0,14)??[]).map(x=>+x.toFixed(2))]'},{eval:'run.beside(3,5.2,9,-1)'},side('wheels-marks',60),
  {eval:'run.off()'},{eval:'run.go(60)'}
]
export const garage=[
  {tick:30},{eval:setup},
  ...['tanker','van','suv'].flatMap((kind,i)=>[
    {eval:`(()=>{const c=run.parked('${kind}');run.place(c,${3-i*112},120,0);return run.take(c)})()`},
    {eval:"run.go(120,'KeyW')"},chase('garage-'+kind),{eval:'run.off()'},{eval:'run.go(30)'}])
]
// Parked at the kerb beside street trees: the camera must not sit in the leaves.
const beside=(kind,z,side,name,look=0,pitch=-.1)=>[
  {eval:`(()=>{const c=run.parked('${kind}');run.place(c,${side*5.5},${z},${side>0?0:'Math.PI'});const ok=run.take(c);run.player.yaw=c.q.y*Math.PI+${look};run.player.pitch=${pitch};return ok})()`},
  {eval:'run.go(50)'},chase(name),{eval:'run.off()'},{eval:'run.go(10)'}
]
export const crowns=[
  {tick:30},{eval:setup},
  ...beside('car',-99.7,1,'crowns-car'),...beside('car',-96.2,1,'crowns-car-look',.7,0),
  ...beside('hatch',-123.7,-1,'crowns-hatch'),...beside('van',32,-1,'crowns-van'),
  ...beside('tanker',67.8,1,'crowns-tanker'),...beside('tanker',90.4,-1,'crowns-tanker-2',0,-.25)
]
