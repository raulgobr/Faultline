// Demolition charges: the hand, a charge on a column of a lobby with the rings
// that show what carries the house, one on the street side, and a demolition in
// sequence as somebody across the street sees it.
const setup=`(async()=>{
  const {createSystems}=await import('/src/game/systems.js')
  const {floorPlan}=await import('/src/game/floor-plan.js')
  const {arena,camera,player}=run,list=v=>[v.x,v.y,v.z]
  camera.weapon=player.weapon=9
  if(!arena.systems)createSystems(arena,camera)
  player.arrival=0
  const b=run.b=arena.city.towers[run.n??0],plan=floorPlan(b),{door}=plan
  // He stands in the lobby, so that the house opens for him.
  arena.trafficGrid.player=player
  player.flying=false
  const post=b.rows[0].tiles[b.nz+1].parts.find(a=>a.pillar).p
  const pillars=plan.pillars.slice().sort((p,q)=>Math.hypot(p.x-door.p.x,p.z-door.p.z)-Math.hypot(q.x-door.p.x,q.z-door.p.z))
  run.pillar=pillars[0]
  const p=run.pillar,room=plan.rooms(0).find(r=>p.x>r.x0-.4&&p.x<r.x1+.4&&p.z>r.z0-.4&&p.z<r.z1+.4)
  // From the side of the column where the room is widest.
  let best=null
  for(let k=0;k<16;k++){
    const a=k*Math.PI/8,dir=vec(Math.cos(a),0,Math.sin(a)),from=vec(p.x,b.base+1.6,p.z).addScaledVector(dir,.6)
    if(room&&(from.x+dir.x*2.4<room.x0+.2||from.x+dir.x*2.4>room.x1-.2||from.z+dir.z*2.4<room.z0+.2||from.z+dir.z*2.4>room.z1-.2))continue
    const free=Math.min(6,arena.physics.ray(from,dir,6)?.dist??6)
    if(!best||free>best.free)best={dir,free}
  }
  const way=best?.dir??vec(1,0,0)
  run.way=way
  run.spots={
    lobby:{eye:list(vec(p.x,b.base+1.66,p.z).addScaledVector(way,Math.min(3.4,(best?.free??3)))),target:[p.x,b.base+1.35,p.z]},
    close:{eye:list(vec(p.x,b.base+1.5,p.z).addScaledVector(way,1.15).add(vec(way.z*.35,0,-way.x*.35))),target:[p.x+way.x*.3,b.base+1.32,p.z+way.z*.3]},
    street:{eye:[b.x+b.w*.5+9,1.72,b.z+b.d*.5+11],target:[b.x+b.w*.5,2.4,b.z+b.d*.5-3]}
  }
  // From where nothing hides the house. It falls west, so best from the north or south.
  const free=(far,tall,low,west)=>{
    let best=null
    for(let k=0;k<32;k++)for(const r of far)for(const y of tall){
      const a=k*Math.PI/16,eye=vec(b.x+Math.cos(a)*(r+b.w/2),y,b.z+Math.sin(a)*(r+b.d/2))
      let seen=west?-Math.cos(a)*.9:Math.abs(Math.sin(a))*.9
      for(const h of low){
        const dir=vec(b.x,h,b.z).sub(eye),d=dir.length()
        if(arena.physics.ray(eye,dir.divideScalar(d),d)?.obj===b)seen++
      }
      if(!best||seen>best.seen)best={eye,seen}
    }
    return list(best.eye)
  }
  run.spots.far={eye:free([46,58,70],[3,12,24],[3,14,26,40]),target:[b.x-8,22,b.z]}
  run.spots.side={eye:free([15,20],[1.8,3],[1.6,2.6],true),target:[b.x-b.w*.3,3.4,b.z]}
  player.eye.set(...run.spots.lobby.eye)
  return {spots:run.spots,door:list(door.p),pillars:plan.pillars.length,free:best?.free}
})()`
const step=code=>({eval:`(()=>{const {arena,player,camera,b}=run,c=arena.charges;${code}})()`})
const at=(spot,code)=>[{eval:`lab.aim(run.spots.${spot}.eye,run.spots.${spot}.target),1`},step(`camera.eye.copy(player.eye);camera.dir.copy(player.dir);camera.weapon=player.weapon=9;${code??''}return c.list.length`)]
const hand=(shot,spot,extra={})=>({shot,spot,fov:72,gun:true,...extra})
const place=(spot)=>[...at(spot),{tick:1,fire:1,weapon:9},{tick:24,weapon:9}]
export const charges=[
  {eval:setup},{tick:30,weapon:9},...at('lobby'),{tick:16,weapon:9},
  hand('hand','lobby'),
  ...place('lobby'),{tick:20,weapon:9},hand('lobby-placed','lobby'),
  {shot:'close',spot:'close',fov:50},
  ...at('street'),{tick:20,weapon:9},hand('street-rings','street')
]
// The remote with its guard open, and the hand that sticks one on.
export const chargehand=[
  {eval:setup},{tick:30,weapon:9},...at('lobby'),{tick:16,weapon:9},
  {tick:1,fire:1,weapon:9},{tick:4,weapon:9},hand('press-on','lobby',{settle:1}),
  {tick:40,weapon:9},step('c.fire();return 1'),{tick:8,weapon:9},hand('remote','lobby',{settle:1})
]
// Charges on the two inner columns of the west side and one corner.
const lay=`const {stick}=run.hold,N=b.nz
  for(const [i,j] of run.cells??[[1,1],[1,N-2]]){
    const row=b.rows[0],tile=row.tiles[i*N+j],post=tile.parts.find(a=>a.pillar),n=vec(1,0,0)
    const x={p:vec(),q:camera.q.clone(),v:vec(),hold:null,born:0,due:Infinity}
    stick(x,{obj:b,row,tile,part:post,p:post.p.clone().setY(b.base+1.4).addScaledVector(n,post.s.x/2),normal:n},vec(-1,0,0))
    c.list.push(x)
  }
  c.stale=true
  return c.list.length`
const film=(moments,spots)=>[
  {eval:setup},{eval:`(async()=>{run.hold=await import('/src/game/charges-hold.js');run.arena.trafficGrid.player=null;return 1})()`},
  step(lay),...at('far'),{tick:2,weapon:9},step('c.fire();return c.plan?.share'),
  ...moments.flatMap(([name,ticks])=>[{tick:ticks,weapon:9},...spots.map(spot=>({shot:name+'-'+spot,spot,fov:58,settle:4}))])
]
export const chargefall=film([['t0.35',22],['t0.7',21],['t1.2',30],['t2.4',72],['t4.5',126],['t9',270]],['far'])
export const chargeblow=film([['blow1',22],['blow1b',5]],['side'])
