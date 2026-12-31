// What the inside of a building looks like: entrances from the street, then
// one storey of each kind from eye height.
const still=(name,eye,target,fov=72,extra={})=>({shot:name,eye,target,fov,...extra})
// Walk the player into a storey the way the game does, and note a camera for
// each of its rooms: the first room of a use is called "office", the next
// "office1" and so on.
export const open=(index,f)=>`(async()=>{
  const {floorPlan}=await import('/src/game/floor-plan.js')
  const {arena,player}=run,b=arena.city.towers.find(b=>b.index===${index}),plan=floorPlan(b),{core}=plan
  if(renderer.arena!==arena){renderer.setLook('day');renderer.enter(arena)}
  const y=b.base+${f}*4+1.65,spots=run.spots={}
  player.eye.set(core.x-core.along.x*(core.along.x?core.w:core.d)*.42,y,core.z-core.along.z*(core.along.x?core.w:core.d)*.42)
  arena.trafficGrid.player=player
  let worst=0,steps=0
  for(;steps<90;steps++){const t=performance.now();arena.indoors.step(1/60);worst=Math.max(worst,performance.now()-t)}
  for(const s of arena.indoors.storeys)s.shown=1
  const {made}=[...arena.indoors.storeys].find(s=>s.b===b&&s.f===${f}),count={}
  for(const r of made.rooms){
    const n=count[r.use]=(count[r.use]??-1)+1,d=r.doors.find(d=>d.open||d.street)??r.doors[0]
    const x=Math.min(r.x1-.35,Math.max(r.x0+.35,d.p.x-d.dir.x*.5)),z=Math.min(r.z1-.35,Math.max(r.z0+.35,d.p.z-d.dir.z*.5))
    const far=[Math.abs(r.x0-x)>Math.abs(r.x1-x)?r.x0:r.x1,Math.abs(r.z0-z)>Math.abs(r.z1-z)?r.z0:r.z1]
    spots[r.use+(n||'')]={eye:[x,y,z],target:[far[0],y-.5,far[1]]}
    spots[r.use+(n||'')+'-back']={eye:[far[0]+Math.sign(x-far[0])*.5,y,far[1]+Math.sign(z-far[1])*.5],target:[x,y-.5,z]}
  }
  // From the street around the distance at which painted rooms take over, and
  // from inside toward a window.
  for(const d of [4,9,13,16,22])spots['street'+d]={eye:[b.x+4,y,b.z+b.d/2+d],target:[b.x-1,y+.3,b.z]}
  const room=made.rooms.find(r=>r.windows.includes(0)&&r.use!=='bath')
  if(room){
    const x=(room.x0+room.x1)/2
    spots.window={eye:[x+.6,y,room.z1-1.7],target:[x-1.2,y-.1,room.z1+4]}
    spots.windows={eye:[room.x0+.6,y,room.z0+.6],target:[room.x1,y-.3,room.z1]}
  }
  // The stairs: from the landing up and down, and from the half landing.
  const L=core.along.x?core.w:core.d,W=core.along.x?core.d:core.w
  const at=(u,v,h)=>[core.x+core.along.x*(u-L/2)+core.across.x*(v-W/2),y+h,core.z+core.along.z*(u-L/2)+core.across.z*(v-W/2)]
  spots.stairs={eye:at(.35,W/2,0),target:at(L,W*.42,.2)}
  spots['stairs-up']={eye:at(.6,.65,.1),target:at(L*.7,.65,1.9)}
  spots['stairs-half']={eye:at(L-.5,W/2,2),target:at(0,W*.7,1.7)}
  spots['stairs-door']={eye:at(-1,W/2,0),target:at(L,W/2,-.3)}
  return {b:b.index,size:b.nx+'x'+b.nz,style:made.style.kind,state:made.style.state,parts:made.parts.length,worst:+worst.toFixed(1),
    storeys:arena.indoors.storeys.size,count}
})()`
export const spot=(name,at,fov=78,extra={})=>({shot:name,spot:at,fov,...extra})
// A camera in front of one resident of the storey, `away` metres off and `aside`
// radians round from where he looks. `nth` counts those on a chair, or those
// on their feet.
const portrait=(on,nth,away,aside,high=1.35)=>({eval:`(()=>{
  const s=[...run.arena.indoors.storeys].find(s=>s.b===run.arena.inside.tower&&s.f===run.arena.inside.floor)
  const list=(s.tenants??[]).filter(t=>!!t.seat.on===${on}),t=list[${nth}%(list.length||1)]
  if(!t)return 'nobody'
  const yaw=t.seat.yaw+${aside},{p}=t.seat
  run.spots.portrait={eye:[p.x+Math.sin(yaw)*${away},p.y+${high},p.z+Math.cos(yaw)*${away}],target:[p.x,p.y+.85,p.z]}
  return list.length+' of them'
})()`})
const alarm=age=>({eval:`(()=>{const {crowd,inside}=run.arena;crowd.occupants.walls.get(inside.tower).alarm=crowd.time-${age};return 'alarm'})()`})
const someone=(name,on,nth,away,aside,high)=>[portrait(on,nth,away,aside,high),spot(name,'portrait',58)]
// The people of a storey from close by, at their desks and on the floor.
export const residents=[
  {tick:2},{eval:open(21,3)},spot('people-office','office'),
  ...someone('people-desk',true,0,1.7,-.9),...someone('people-desk-side',true,1,1.6,1.7),...someone('people-desk-back',true,2,1.9,2.7),...someone('people-stand',false,0,2,.5),
  alarm(3),spot('people-office-down','office'),...someone('people-down',true,0,2,-.9,1.5),...someone('people-down-side',true,1,2,1.6,1.5),
  {eval:open(26,2)},spot('people-flat','flat'),...someone('people-sofa',true,0,1.9,.6),...someone('people-sofa-side',true,1,1.9,-1.1),
  alarm(3),...someone('people-sofa-down',true,0,2.2,.5,1.5)
]
export const rooms=[
  {tick:2},
  still('door-lobby',[26.6,1.9,51],[28.6,1.8,41],62),
  still('door-shop',[-29.4,1.9,107],[-28,1.8,97],62),
  still('door-front',[84,1.9,-60],[84,1.8,-71],62)
]
export const storeys=[
  {tick:2},{eval:open(21,3)},
  spot('office','office'),spot('office-back','office-back'),spot('office1','office1'),spot('pantry','kitchen'),spot('corridor','corridor'),spot('window3','window'),spot('windows3','windows'),
  spot('stairs-door','stairs-door'),spot('stairs','stairs'),spot('stairs-up','stairs-up'),spot('stairs-half','stairs-half'),
  {eval:open(26,2)},
  spot('flat','flat'),spot('flat-back','flat-back'),spot('bedroom','flat1'),spot('bath','bath-back'),spot('kitchen','kitchen'),spot('flat-big','flat8'),spot('window2','window'),spot('stairs2','stairs'),
  {eval:open(21,0)},
  spot('lobby','lobby'),spot('lobby-back','lobby-back'),spot('shop','shop'),spot('shop1','shop1'),spot('shop2','shop2'),spot('stairs0','stairs'),
  spot('window0','window'),spot('street4','street4'),spot('street9','street9'),spot('street13','street13',50),spot('street16','street16',42),spot('street22','street22',34),
  {eval:open(87,1)},
  spot('meeting','meeting'),spot('office-spine','office3')
]
