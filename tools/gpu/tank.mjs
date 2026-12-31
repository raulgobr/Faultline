// The driven tank: the army post, the camera behind it in wide and narrow
// streets, over cars, through a wall and on a heap. Every step drives the real
// tank with held keys and leaves its camera in run.spots for the next picture.
const still=(name,eye,target,fov=55,extra={})=>({shot:name,eye,target,fov,...extra})
const chase=name=>({shot:name,spot:'chase',fov:72})
const near=(name,spot,fov=52)=>({shot:name,spot,fov})

const setup=`(async()=>{
  const {stockGarage}=await import('/src/game/garage.js')
  const pilot=await import('/src/game/pilot.js'),{rot}=await import('/src/game/common.js')
  const {arena,player,fx}=run
  run.keys=new Set()
  const input={held:k=>run.keys.has(k),stickX:0,stickY:0,consumeFire:()=>run.keys.has('Fire')}
  // These camera trials run without Fort Calder. Stage the three tanks
  // here so the plaza, Northbank and Fernhill shots stay reproducible.
  arena.city.parked.unshift(
    {kind:'tank',x:20.15,z:77.2,yaw:0},
    {kind:'tank',x:35.85,z:77.2,yaw:0},
    {kind:'tank',x:36.5,z:-473.4,yaw:-Math.PI/2}
  )
  stockGarage(arena)
  // Put a tank anywhere and get in.
  run.take=(x,z,yaw)=>{
    player.dismount(arena)
    // Ships are on the same list.
    const tanks=arena.garage.filter(a=>a.kind==='tank'&&a.obj.body),u=tanks.find(a=>!a.used)??tanks[0]
    if(!u)throw Error('there is no tank left')
    u.used=true
    u.obj.p.set(x,arena.streetHeight(vec(x,0,z))+u.obj.s.y*.5+.05,z)
    u.obj.q.copy(rot(0,yaw))
    u.obj.body.setTranslation(u.obj.p,true)
    u.obj.body.setRotation(u.obj.q,true)
    player.eye.copy(u.obj.p).x+=2.6
    player.yaw=yaw;player.pitch=-.06;player.orient()
    if(!pilot.board(arena,player)||player.craft.obj!==u.obj)throw Error('nobody got into the tank')
    run.tank=u.obj
  }
  run.drive=(seconds,keys,yaw,pitch)=>{
    run.keys=new Set(keys)
    for(let i=0;i<Math.round(seconds*60);i++){
      if(yaw!=null)player.yaw+=(yaw-player.yaw)*.12
      if(pitch!=null)player.pitch+=(pitch-player.pitch)*.12
      player.orient()
      arena.step(1/60,pilot.drive(arena,player,input,1/60))
      arena.crowd.step(1/60,player.eye,player)
      fx.step(1/60,arena)
      arena.dust.step(1/60,arena)
      const view=player.view({fov:72,quality:'high'})
      pilot.look(arena,player,view,1/60)
      run.lens=view.eye
    }
    const a=v=>v.toArray().map(x=>+x.toFixed(2)),e=run.lens,u=run.tank,craft=player.craft
    const on=(x,y,z)=>a(vec(x,y,z).applyQuaternion(u.q).add(u.p))
    run.spots={...run.spots,chase:{eye:a(e),target:a(player.dir.clone().multiplyScalar(40).add(e))},
      side:{eye:on(-9,2.1,-1),target:on(0,-.3,-.4)},front:{eye:on(-5.5,1.1,-9.5),target:on(0,-.1,-1)},rear:{eye:on(5,1.8,9.5),target:on(0,-.3,0)}}
    return {p:a(u.p),speed:craft&&+craft.speed.toFixed(1),hp:craft&&Math.round(craft.hp),camera:a(e),far:+e.distanceTo(u.p).toFixed(1),aim:craft&&+craft.aim.dist.toFixed(1),at:craft?.aim.obj?.kind}
  }
  return arena.garage.length
})()`
const take=(x,z,yaw)=>({eval:`(run.take(${x},${z},${yaw}),1)`})
const go=(seconds,keys='',yaw=null,pitch=null)=>({eval:`run.drive(${seconds},${JSON.stringify(keys.split(' ').filter(Boolean))},${yaw},${pitch})`})
const {PI}=Math
// The colours of a wreck, as damage() in response-losses.js sets them, without
// the fire and smoke that would hide them.
const burnt={eval:`(()=>{
  for(const a of run.tank.full){
    a.color=((a.color&0xfcfcfc)>>>2)+0x110d09
    if(a.mat===7)a.mat=0
  }
  return 'burnt'
})()`}
export const tank=[
  {eval:setup},{tick:60},
  still('post-street',[27,1.9,60],[28,1.3,78],62),
  still('post-air',[13,17,60],[28,0,79],52),
  still('post-north',[52,3.2,-486],[33,1,-473],52),
  // Out of the post and up the avenue.
  take(20.15,77.2,0),go(.7),chase('open-0-post'),
  go(2.6,'KeyW',0,-.08),chase('open-1-out'),near('open-1-side','side'),
  take(1.8,60,0),go(3,'KeyW',0,-.05),chase('open-2-avenue'),near('open-2-front','front'),
  go(1.2,'KeyW',.9,.02),chase('open-3-glance'),
  go(1.4,'',.2,-.42),chase('open-4-down'),
  go(1.2,'',.2,.4),chase('open-5-up'),
  go(1.6,'',0,.05),go(.05,'Fire'),chase('open-6-fire'),go(.35),chase('open-7-hit'),
  burnt,near('open-8-burnt','front')
]
// Close to a front, through a shop, and right through the rooms of a tower.
export const tankNarrow=[
  {eval:setup},{tick:30},
  take(-28,66.6,PI/2),go(1,'',PI/2,-.05),chase('narrow-0-along'),
  go(.8,'',0,-.05),chase('narrow-1-wall-behind'),
  go(.8,'',PI,-.05),chase('narrow-2-wall-ahead'),
  take(-28,58,PI),go(2.3,'KeyW',PI,-.05),chase('wall-0-breach'),near('wall-0-side','side'),
  go(1.4,'KeyW',PI,-.05),chase('wall-1-inside'),
  go(.6,'',PI,-.05),still('wall-2-street',[-16,2.2,56],[-28,2.4,72],60),
  take(81.57,-58,0),go(2.9,'KeyW',0,-.05),chase('rooms-0-in'),
  go(.7,'KeyW',0,-.05),chase('rooms-1'),near('rooms-1-front','front',70),
  go(.8,'KeyW',0,-.05),chase('rooms-2'),
  go(1.6,'KeyW',0,-.05),chase('rooms-3-out'),near('rooms-3-rear','rear'),
  go(.4,'',0,-.05),still('rooms-4-trail',[81.6,1.9,-103],[81.6,1.6,-80],62)
]
// Over the cars of a street and over the heap of a tower.
export const tankRubble=[
  {eval:setup},{tick:30},
  take(-1.9,100,0),go(2.6,'KeyW',0,-.12),chase('cars-0'),near('cars-0-side','side'),
  go(1.6,'KeyW',0,-.12),near('cars-1-rear','rear'),
  {eval:`(async()=>{
    const {breakTile}=await import('/src/game/structure.js'),{arena}=run
    const b=arena.city.towers.find(b=>b.x===28&&b.z===28),row=b.rows[1]
    const gone=row.tiles.filter(t=>t.i%4||t.j%4)
    for(const t of gone)breakTile(row,t)
    arena.wound(b,gone,vec(b.x,b.base+6,b.z),'cut')
    return gone.length
  })()`},
  {tick:900},{eval:'run.arena.dust=new run.arena.dust.constructor(),1'},
  take(28,60,0),go(3.2,'KeyW',0,-.1),chase('heap-0'),near('heap-0-side','side'),
  go(2.4,'KeyW',0,-.1),chase('heap-1'),near('heap-1-side','side',60),
  go(2.4,'KeyW',.5,-.15),chase('heap-2')
]
export {setup,take,go,chase,near}
