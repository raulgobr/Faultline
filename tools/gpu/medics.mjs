// The ambulance from all sides, and paramedics at work.
const at=[224,0,40]
const look=(shot,eye,target,fov=45)=>({shot,eye:eye.map((x,i)=>x+at[i]),target:target.map((x,i)=>x+at[i]),fov})
const park=`(async()=>{
  const {arena}=run,{buildUnit,updateUnit}=await import('/src/game/fleet.js')
  const here=o=>Math.hypot(o.p.x-${at[0]},o.p.z-${at[2]})<75
  arena.objects=arena.objects.filter(o=>!o.vehicle&&!o.military||!here(o))
  arena.cars=arena.cars.filter(o=>!here(o))
  const u=run.ambulance=buildUnit('ambulance')
  Object.assign(u,{hp:85,military:true,active:false,velocity:0})
  u.p=vec(${at[0]},u.s.y*.5+.035,${at[2]})
  u.q=run.camera.q.clone().identity()
  arena.objects.push(u)
  run.doors=angle=>{
    for(const door of u.rear)door.rotation.setFromAxisAngle(vec(0,1,0),door.side*angle)
    updateUnit(u,1/60,.14)
    return u.parts.length
  }
  return run.doors(0)
})()`
export const ambulance=[
  {tick:4},{eval:park},
  look('ambulance-front',[-5.2,1.9,-7.6],[0,1.35,-.4]),
  look('ambulance-left',[-9.6,1.7,.2],[0,1.4,.1],42),
  look('ambulance-right',[9.6,1.7,.2],[0,1.4,.1],42),
  look('ambulance-rear',[5,2,8.6],[0,1.35,.9]),
  {eval:'run.doors(1.92)'},
  look('ambulance-open',[2.6,1.75,8.4],[0,1.45,2.2]),
  look('ambulance-room',[.1,1.75,5.1],[0,1.4,.4],62),
  look('ambulance-above',[-5,7.4,7.5],[0,1.2,.3])
]
