// The aircraft of the player: parked, on the way up, in flight, firing, and what is left.
// Every step flies the real machine with held keys and leaves its camera in run.spots.
const chase=name=>({shot:name,spot:'chase',fov:72})
const near=(name,spot,fov=50)=>({shot:name,spot,fov})
const act=code=>({eval:`(()=>{const {arena,player}=run;${code}})()`})

const setup=staged=>`(async()=>{
  const pilot=await import('/src/game/pilot.js'),{rot}=await import('/src/game/common.js')
  const {arena,player,fx}=run
  run.keys=new Set()
  const input={held:k=>run.keys.has(k),stickX:0,stickY:0,consumeFire:()=>run.keys.has('Fire')}
  // Only the island trials need staged aircraft. The field trial uses the
  // actual Fort Calder hangar, as supplied by the district.
  if(${staged}){
    const {createHangar}=await import('/src/game/hangar.js')
    const roof=arena.city.towers.find(b=>b.name==='NORTHBANK GENERAL')
    arena.city.parked.unshift(
      {kind:'helicopter',x:roof.x,z:roof.z,yaw:0,paint:'civil',roof},
      {kind:'helicopter',x:28,z:93.4,yaw:Math.PI*.5,paint:'captured'},
      {kind:'jet',x:0,z:200,yaw:0},
      {kind:'jet',x:56,z:150,yaw:0,paint:'civil'}
    )
    for(const stand of arena.hangar.stands)if(stand.entry){
      arena.garage.splice(arena.garage.indexOf(stand.entry),1)
      arena.remove(stand.entry.obj)
    }
    const clear=(x,z,r)=>{for(const car of [...arena.cars])if(Math.hypot(car.p.x-x,car.p.z-z)<r)arena.remove(car)}
    clear(0,200,60)
    clear(56,150,24)
    // The jet needs the avenue for itself.
    run.empty=()=>{for(const car of [...arena.cars])if(Math.abs(car.p.x)<10)arena.remove(car)}
    const previous=arena.hangar
    arena.hangar=createHangar(arena,player)
    for(const list of [arena.systems,arena.listeners])list[list.indexOf(previous)]=arena.hangar
  }
  run.craft=(kind,n=0)=>arena.hangar.stands.filter(s=>s.kind===kind)[n].entry.obj
  const a=v=>v.toArray().map(x=>+x.toFixed(2))
  run.around=u=>{
    const on=(x,y,z)=>a(vec(x,y,z).applyQuaternion(u.q).add(u.p))
    return {quarter:{eye:on(-8.5,1.6,-11),target:on(0,-.2,-.6)},side:{eye:on(-15,.6,0),target:on(0,0,0)},front:{eye:on(-3.4,.4,-14),target:on(0,-.2,0)},
      rear:{eye:on(8,3.2,13),target:on(0,-.2,0)},seat:{eye:on(-3.3,2.2,-7),target:on(0,.4,-4)},below:{eye:on(-7,-5,-9),target:on(0,0,0)},above:{eye:on(-6,13,8),target:on(0,0,0)}}
  }
  run.look=u=>{run.spots={...run.spots,...run.around(u)};return a(u.p)}
  run.sit=u=>{
    player.dismount(arena)
    player.eye.set(u.s.x*.5+1.2,.2,0).applyQuaternion(u.q).add(u.p)
    if(!pilot.board(arena,player)||player.craft.obj!==u)throw Error('could not board the aircraft')
    run.u=u
    return player.craft.name
  }
  run.air=(u,p,yaw,speed)=>{
    // Reposition a piloted jet between takes. Bailing out in mid-air
    // would send it into a terminal dive before the next shot.
    if(player.craft?.obj!==u)run.sit(u)
    const craft=player.craft,s=craft.flight
    u.p.set(...p);u.q.copy(rot(0,yaw))
    u.body.setTranslation(u.p,true);u.body.setRotation(u.q,true)
    const v=vec(-Math.sin(yaw)*speed,0,-Math.cos(yaw)*speed)
    if(craft.wings==='jet'){Object.assign(s,{ground:false,power:1,speed,yaw,bank:0,pitch:0,lift:0,started:true});u.v.copy(v)}
    else{Object.assign(s,{down:false,power:1,started:true});u.body.setLinvel(v,true)}
    craft.v.copy(v);player.eye.copy(u.p);craft.eye.copy(u.p)
    player.yaw=yaw;player.pitch=0;player.orient()
    return a(u.p)
  }
  run.fly=(seconds,keys,yaw,pitch,each)=>{
    run.keys=new Set(keys)
    for(let i=0;i<Math.round(seconds*60);i++){
      if(yaw!=null)player.yaw+=(yaw-player.yaw)*.12
      if(pitch!=null)player.pitch+=(pitch-player.pitch)*.12
      player.orient()
      each?.(i)
      arena.step(1/60,player.craft?pilot.drive(arena,player,input,1/60):{origin:player.eye,dir:player.dir})
      if(!player.craft)player.move(1/60,input,arena)
      arena.crowd.step(1/60,player.eye,player)
      fx.step(1/60,arena)
      arena.dust.step(1/60,arena)
      const view=player.view({fov:72,quality:'high'})
      pilot.look(arena,player,view,1/60)
      run.lens=view.eye
    }
    const {craft}=player,e=run.lens
    run.spots={...run.spots,...run.around(run.u),chase:{eye:a(e),target:a(player.dir.clone().multiplyScalar(40).add(e))}}
    return {p:a(run.u.p),speed:craft&&+craft.speed.toFixed(1),hp:craft&&Math.round(craft.hp),height:craft&&+craft.height.toFixed(1),shots:arena.hangar.shots.length,warn:craft?.warning}
  }
  player.eye.set(3,30,120)
  return arena.hangar.stands.map(s=>[s.kind,s.x,s.z,!!s.entry])
})()`

export const fly=[
  {tick:2},{eval:setup(true)},{tick:60},
  act(`return run.look(run.craft('helicopter',1))`),near('heli-plaza','quarter'),near('heli-side','side',44),
  act(`return run.look(run.craft('helicopter',0))`),near('heli-roof','rear',60),
  act(`return run.look(run.craft('jet',0))`),near('jet-parked','quarter'),near('jet-gear','front',34),near('jet-seat','seat',46),near('jet-side','side',50),
  act(`return run.look(run.craft('jet',1))`),near('jet-civil','quarter'),
  // Up from the plaza, over the avenue, along the towers.
  act(`run.sit(run.craft('helicopter',1));return run.fly(3.4,['Space'],Math.PI/2,-.05)`),chase('heli-start'),near('heli-wash','quarter',56),
  act(`run.fly(4,['Space'],0,-.1);return run.fly(3.2,['KeyW'],0,-.12)`),chase('heli-flight'),near('heli-lean','side',46),
  act(`return run.fly(.32,['Fire','KeyW'],0,-.16)`),chase('heli-rockets'),near('heli-rockets-side','rear',62),
  act(`return run.fly(1.2,[],0,-.2)`),chase('heli-hit')
]
export const flyjet=[
  {tick:2},{eval:setup(true)},{tick:30},
  act(`run.empty();run.sit(run.craft('jet',0));return run.fly(3.4,['KeyW','ShiftLeft'],0,-.05)`),chase('jet-roll'),near('jet-roll-side','rear',56),
  act(`run.fly(3.2,['KeyW','ShiftLeft','Space'],0,.12);return run.fly(1.4,['KeyW','ShiftLeft'],0,.3)`),chase('jet-climb'),near('jet-climb-side','quarter',56),
  act(`run.air(run.u,[-300,210,300],-.9,190);run.fly(1,['ShiftLeft'],-.9,-.05);return run.fly(.75,['ShiftLeft'],-2.4,.05)`),chase('jet-turn'),near('jet-turn-side','above',60),
  act(`run.air(run.u,[120,95,330],.32,170);return run.fly(1.2,['KeyW'],.32,-.04)`),chase('jet-low'),
  act(`return run.fly(.25,['KeyC','Fire'],.3,-.05)`),chase('jet-flares'),near('jet-flares-side','rear',70),
  act(`run.air(run.u,[0,46,300],0,78);run.fly(1.5,['KeyS'],0,-.1);return run.fly(.5,['KeyS'],0,-.1)`),chase('jet-landing'),near('jet-landing-side','front',50),
  act(`run.air(run.u,[-80,190,170],-.2,170);player.craft.strike(400,run.u.p.clone());run.fly(.5,['KeyW'],-.2,-.03);player.craft?.strike(400,run.u.p.clone());return run.fly(1.1,[],-.2,-.1)`),
  near('jet-falls','rear',72),chase('jet-out')
]
// The aircraft on their stands and a takeoff from the Calder airstrip.
export const flyfield=[
  {tick:2},{eval:setup(false)},{tick:40},
  act(`return run.look(run.craft('jet',0))`),near('field-jet','quarter'),
  act(`return run.look(run.craft('helicopter',0))`),near('field-heli','quarter'),
  act(`run.sit(run.craft('jet'));player.yaw=-Math.PI/2;player.pitch=0;player.orient();return run.fly(4.6,['KeyW','ShiftLeft'],-Math.PI/2,-.03)`),chase('field-roll'),near('field-roll-side','quarter',56),
  act(`return run.fly(3.4,['KeyW','ShiftLeft','Space'],-Math.PI/2,.16)`),chase('field-start'),near('field-start-side','rear',60)
]
flyfield.areas=['fort']
