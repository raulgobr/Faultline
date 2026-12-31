// Towers as a visitor sees them: the open entrance, the lobby, the stairs, a
// storey above and the way out onto the roof.
const still=(name,eye,target,fov=72,extra={})=>({shot:name,eye,target,fov,...extra})
const spot=(name,at,fov=78,extra={})=>({shot:name,spot:at,fov,...extra})
// Puts the player somewhere in a tower, lets it open and names the views.
const visit=(index,f)=>`(async()=>{
  const {arena}=run;arena.storeys??=[]
  const b=arena.city.towers.find(b=>b.index===${index}),{floorPlan}=await import('/src/game/floor-plan.js')
  const plan=floorPlan(b),{core,door}=plan,y=b.base+${f}*4+1.68
  if(renderer.arena!==arena){renderer.setLook('day');renderer.enter(arena)}
  const eye=${f}<0?door.p.clone().addScaledVector(door.dir,3).setY(b.base+1.68):vec(core.x,y,core.z)
  const old=arena.trafficGrid.player
  arena.trafficGrid.player={eye,vanished:true,traffic:null}
  arena.indoors.count=0
  const spent=[]
  for(let i=0;i<60;i++){const t=performance.now();arena.indoors.step(1/60);spent.push(performance.now()-t)}
  arena.trafficGrid.player=old
  run.spots??={}
  const round=v=>v.toArray().map(x=>+x.toFixed(2))
  const see=(name,p,q)=>run.spots[name]={eye:round(p),target:round(q)}
  const out=(d,h)=>door.p.clone().addScaledVector(door.dir,d).setY(b.base+h)
  see('entrance',out(9,1.7).add(vec(door.dir.z*3,0,-door.dir.x*3)),out(0,1.6))
  see('doorway',out(2.6,1.65),out(-6,1.5))
  see('hall',out(-1,1.65),out(-9,1.4))
  see('way-out',out(-6,1.65),out(4,1.5))
  if(b.well){
    const {stairs:s}=b.well,at=(u,v,h)=>s.point(u,v,y-1.68+h),L=s.length
    see('stairs-door',at(-1.2,.65,1.68),at(3,.9,2))
    see('stairs-up',at(.45,.7,1.68),at(3.6,.75,2.7))
    see('stairs-down',at(.45,2,1.68),at(3.6,2,-.2))
    see('landing',at(L-.45,.7,3.68),at(1,1.9,4.2))
    see('landing-back',at(L-.45,2,3.68),at(1.5,.6,1.9))
  }
  if(b.head){
    const d=b.head.door,r=(a,h,c=0)=>d.p.clone().addScaledVector(d.dir,a).add(vec(d.dir.z*c,h,-d.dir.x*c))
    see('roof-door',r(5,1.7,2.5),r(-1,1.3))
    see('roof-exit',r(-.6,1.68),r(8,1.4))
  }
  return {index:b.index,storeys:arena.storeys.length,parts:arena.storeys.map(s=>s.parts.length),worst:+Math.max(...spent).toFixed(2)}
})()`
export const doors=[
  {tick:2},
  {eval:visit(21,-1)},
  spot('entrance','entrance',62),spot('doorway','doorway',72),spot('hall','hall'),spot('way-out','way-out'),
  {eval:visit(21,0)},
  spot('stairs-door','stairs-door'),spot('stairs-up','stairs-up'),spot('landing','landing'),spot('landing-back','landing-back'),
  {eval:visit(21,2)},
  spot('stairs-down','stairs-down'),
  {eval:visit(13,17)},
  spot('top-landing','landing'),spot('roof-exit','roof-exit'),spot('roof-door','roof-door',62),
  {eval:visit(67,0)},
  spot('house-hall','hall'),spot('house-stairs','stairs-door'),
  // Three by four bays: the stairs begin at the other end of their well.
  {eval:visit(105,0)},
  spot('turned-hall','hall'),spot('turned-stairs','stairs-door'),spot('turned-landing','landing'),spot('turned-way-out','way-out')
]
export {still}
