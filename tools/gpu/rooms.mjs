// What the inside of a building looks like: entrances from the street, then
// one storey of each kind from eye height.
const still=(name,eye,target,fov=72,extra={})=>({shot:name,eye,target,fov,...extra})
// Furnish one storey and note a camera for each of its rooms: the first room
// of a use is called "office", the next "office1" and so on.
const open=(index,f)=>`(async()=>{
  const [{furnishStorey},{floorPlan},{Batch}]=await Promise.all(['furnish','floor-plan','batches'].map(n=>import('/src/game/'+n+'.js')))
  const {arena}=run,b=arena.city.towers.find(b=>b.index===${index}),plan=floorPlan(b)
  if(renderer.arena!==arena){renderer.setLook('day');renderer.enter(arena)}
  const t=performance.now(),made=furnishStorey(b,${f},plan),ms=performance.now()-t
  arena.indoors={storeys:new Set([{b,f:${f},lamps:made.lamps,version:0,shown:1}])}
  const draft=new Batch()
  draft.parts(made.parts)
  renderer.scene.world.put({distance:0},draft)
  const y=b.base+${f}*4+1.65,count={}
  run.spots??={}
  for(const r of made.rooms){
    const n=count[r.use]=(count[r.use]??-1)+1,d=r.doors.find(d=>d.open||d.street)??r.doors[0]
    const x=Math.min(r.x1-.35,Math.max(r.x0+.35,d.p.x-d.dir.x*.5)),z=Math.min(r.z1-.35,Math.max(r.z0+.35,d.p.z-d.dir.z*.5))
    const far=[Math.abs(r.x0-x)>Math.abs(r.x1-x)?r.x0:r.x1,Math.abs(r.z0-z)>Math.abs(r.z1-z)?r.z0:r.z1]
    run.spots[r.use+(n||'')]={eye:[x,y,z],target:[far[0],y-.5,far[1]]}
    run.spots[r.use+(n||'')+'-back']={eye:[far[0]+Math.sign(x-far[0])*.5,y,far[1]+Math.sign(z-far[1])*.5],target:[x,y-.5,z]}
  }
  // From the street around the distance at which painted rooms take over, and
  // from inside toward a window.
  for(const d of [4,9,13,16,22])run.spots['street'+d]={eye:[b.x+4,y,b.z+b.d/2+d],target:[b.x-1,y+.3,b.z]}
  const room=made.rooms.find(r=>r.windows.includes(0)&&r.use!=='bath')
  if(room){
    const x=(room.x0+room.x1)/2
    run.spots.window={eye:[x+.6,y,room.z1-1.7],target:[x-1.2,y-.1,room.z1+4]}
    run.spots.windows={eye:[room.x0+.6,y,room.z0+.6],target:[room.x1,y-.3,room.z1]}
  }
  return {b:b.index,size:b.nx+'x'+b.nz,style:made.style.kind,state:made.style.state,parts:made.parts.length,ms:+ms.toFixed(1),count}
})()`
const spot=(name,at,fov=78,extra={})=>({shot:name,spot:at,fov,...extra})
export const rooms=[
  {tick:2},
  still('door-lobby',[26.6,1.9,51],[28.6,1.8,41],62),
  still('door-shop',[-29.4,1.9,107],[-28,1.8,97],62),
  still('door-front',[84,1.9,-60],[84,1.8,-71],62)
]
export const storeys=[
  {tick:2},{eval:open(21,3)},
  spot('office','office'),spot('office-back','office-back'),spot('office1','office1'),spot('pantry','kitchen'),spot('corridor','corridor'),spot('window3','window'),spot('windows3','windows'),
  {eval:open(26,2)},
  spot('flat','flat'),spot('flat-back','flat-back'),spot('bedroom','flat1'),spot('bath','bath-back'),spot('kitchen','kitchen'),spot('flat-big','flat8'),spot('window2','window'),
  {eval:open(21,0)},
  spot('lobby','lobby'),spot('lobby-back','lobby-back'),spot('shop','shop'),spot('shop1','shop1'),spot('shop2','shop2'),
  spot('window0','window'),spot('street4','street4'),spot('street9','street9'),spot('street13','street13',50),spot('street16','street16',42),spot('street22','street22',34),
  {eval:open(87,1)},
  spot('meeting','meeting'),spot('office-spine','office3')
]
