// The way through a building as a list of points: from the pavement through the
// lobby to the stairs, up all the flights and out on the roof. Taken from the
// floor plans of the game, which are plain geometry and the same in the page.
const near=(a,b,reach)=>Math.hypot(a.x-b.x,a.z-b.z)<reach
const list=p=>[p.x,p.y,p.z]
const inside=(r,{x,z},slack=0)=>x>r.x0-slack&&x<r.x1+slack&&z>r.z0-slack&&z<r.z1+slack

// `tower` holds the plain numbers of a tower. Without the modules of the game
// there is no such feature, and this returns null.
export async function openPlan(tower){
  const load=name=>import('../../src/game/'+name+'.js').catch(()=>null)
  const [plans,stairs]=[await load('floor-plan'),await load('stairs')]
  if(!plans||!stairs)return null
  const plan=plans.floorPlan(tower),well=new stairs.Well(plan.core)
  return {plan,well,flight:stairs.FLIGHT,height:(await load('common')).H,base:tower.base}
}

const step=(p,dir,d)=>[p.x+dir.x*d,p.y,p.z+dir.z*d]
// The door of the stairs is the one that lies on the rim of the stairwell.
function stairDoor({plan,well},room){
  const {core}=plan,{along}=core,rim={x0:core.x-core.w/2,x1:core.x+core.w/2,z0:core.z-core.d/2,z1:core.z+core.d/2}
  return room.doors.find(({p,street})=>!street&&inside(rim,p,.2)&&
    Math.abs((p.x-core.x)*along.x+(p.z-core.z)*along.z)>well.length/2-.1)
}
// Rooms are joined where they share a door.
export function wayIn(building){
  const {plan}=building,rooms=plan.rooms(0),{p,dir}=plan.door
  const first=rooms.find(r=>inside(r,{x:p.x-dir.x,z:p.z-dir.z})),from=new Map([[first,null]]),queue=[first]
  let goal=null
  while(queue.length&&!goal){
    const room=queue.shift(),door=stairDoor(building,room)
    if(door){goal={room,door};break}
    for(const door of room.doors)if(!door.street)
      for(const next of rooms)if(!from.has(next)&&next.doors.some(d=>near(d.p,door.p,.1))){from.set(next,{room,door});queue.push(next)}
  }
  if(!goal)return null
  const doors=[goal.door]
  for(let link=from.get(goal.room);link;link=from.get(link.room))doors.unshift(link.door)
  const points=[step(p,dir,5),step(p,dir,1.2),step(p,dir,-1.4)]
  for(const {p,dir,open} of doors)points.push(...open?[list(p)]:[step(p,dir,-.75),step(p,dir,.75)])
  return points
}
// From the landing of a storey out into the corridor.
export function wayAround(building,storey){
  for(const room of building.plan.rooms(storey)){
    const door=stairDoor(building,room)
    if(door)return [step(door.p,door.dir,.7),step(door.p,door.dir,-1)]
  }
  return null
}

// Up from the landing of one storey to the landing of the next.
export function flight({well,flight,height,base},storey){
  const {length:L,width:W,landing:A}=well,y=base+storey*height,left=flight/2,right=W-flight/2,far=L-A*.5,half=y+height/2
  return [[A*.55,left,y],[L/2,left,y+height/4],[far,left,half],[far,right,half],[L/2,right,half+height/4],[A*.55,right,y+height]]
    .map(([u,v,y])=>list(well.point(u,v,y)))
}
// Out of the little house over the stairs.
export function wayOut({well,flight,height,base,plan}){
  const y=base+plan.storeys*height,at=(u,v)=>list(well.point(u,v,y)),v=flight/2+.05
  return [at(well.landing*.5,v),at(-.9,v),at(-2.2,v)]
}
