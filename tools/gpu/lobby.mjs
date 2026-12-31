// The street doors of the towers, one of each kind: from across the pavement,
// from the mat, the wall beside the door, and the hall from both ends.
const spot=(name,at,fov=66)=>({shot:name,spot:at,fov})
// `nth` house with this look, its door open to somebody `stand` metres before it.
const visit=(look,nth=0,stand=3)=>`(async()=>{
  const {arena}=run,{lookOf}=await import('/src/game/portal.js'),{floorPlan}=await import('/src/game/floor-plan.js')
  const list=arena.city.towers.filter(b=>lookOf(b)===${JSON.stringify(look)}&&b.rows[0]?.tiles.some(t=>t.parts.some(a=>a.entry)))
  const sunny=b=>{const {door}=floorPlan(b);return door.dir.z>0?0:door.dir.x>0?1:2}
  list.sort((a,b)=>sunny(a)-sunny(b)||Math.hypot(a.x,a.z-60)-Math.hypot(b.x,b.z-60))
  const b=list[${nth}],{door}=floorPlan(b),along=vec(door.dir.z,0,-door.dir.x)
  if(renderer.arena!==arena){renderer.setLook('day');renderer.enter(arena)}
  const at=(out,side,h)=>door.p.clone().addScaledVector(door.dir,out).addScaledVector(along,side).setY(b.base+h)
  const old=arena.trafficGrid.player
  arena.trafficGrid.player={eye:at(${stand},0,1.68),vanished:true,traffic:null}
  arena.indoors.count=0
  for(let i=0;i<60;i++)arena.indoors.step(1/60)
  arena.trafficGrid.player=old
  run.spots??={}
  const round=v=>v.toArray().map(x=>+x.toFixed(2)),see=(name,p,q)=>run.spots[name]={eye:round(p),target:round(q)}
  see('street',at(8.5,-3.2,1.7),at(0,.3,2.1));see('mat',at(3.6,-.5,1.65),at(0,.25,1.75));see('wall',at(2.1,1.6,1.62),at(.2,2.3,1.6))
  see('above',at(4.4,-1.6,1.6),at(1.2,.3,3.7));see('hall',at(-1.2,0,1.65),at(-9,0,1.4));see('way-out',at(-6,.4,1.65),at(4,0,1.5))
  return [b.index,b.style,b.x,b.z,arena.storeys?.length]
})()`
const round=name=>[spot(name+'-street','street',62),spot(name+'-mat','mat',70),spot(name+'-wall','wall',62),spot(name+'-above','above',66),spot(name+'-hall','hall',76),spot(name+'-way-out','way-out',72)]
export const lobby=[{tick:2},...['Deco','Modern','House'].flatMap(look=>[{eval:visit(look)},...round(look.toLowerCase())])]
export const lobbyShut=[{tick:2},...['Deco','Modern','House'].flatMap(look=>[{eval:visit(look,0,30)},spot(look.toLowerCase()+'-shut','street',62)])]
