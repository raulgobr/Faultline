// The helicopter at two to four metres, all around, on its wheels.
const stage=[224,0,40]
const from=(name,x,y,z,tx,ty,tz,fov=50)=>({shot:'heli-'+name,eye:[stage[0]+x,y,stage[2]+z],target:[stage[0]+tx,ty,stage[2]+tz],fov})
const put=`(async()=>{
  const {arena}=run,{buildUnit,updateUnit}=await import('/src/game/fleet.js'),far=o=>Math.hypot(o.p.x-${stage[0]},o.p.z-${stage[2]})>75
  arena.objects=arena.objects.filter(o=>!o.vehicle&&!o.military||far(o))
  arena.cars=arena.cars.filter(far)
  const u=buildUnit('helicopter')
  Object.assign(u,{hp:100,military:true,active:false,velocity:0,p:vec(${stage[0]},u.s.y*.5+.03,${stage[2]}),q:run.camera.q.clone().identity()})
  arena.objects.push(u)
  updateUnit(u,1/60,0)
  run.u=u
  // The clear panes are drawn for the machines on the stands.
  arena.hangar??={stands:[],falling:[]}
  arena.hangar.stands.push({entry:{obj:u}})
  return [u.parts.length,u.full.length,u.distant.length]
})()`
export const heli=[{tick:1},{eval:put},
  from('quarter',-6.2,2.6,-9.5,0,2,-1.2,46),from('nose',-2.4,1.9,-7.4,-.2,1.75,-4.2),from('cockpit',-3.6,2.3,-4.6,0,2.05,-2.9,46),
  from('door',-4.6,1.8,.6,0,1.75,.2,52),from('wing',-4.9,1.5,-3.2,-2.2,1.1,-.8,46),from('engine',-4.2,4.2,-2.2,-.6,3.3,.3,46),
  from('head',-1.9,5.1,-2.2,0,4.05,0,44),from('tail',-4.4,2.8,10.6,0,3,7.4,50),from('gear',-3,.9,-4.3,-1.2,.7,-2.5,44),from('rear',5.4,2.4,9,0,2.2,2,50),
  from('below',-3.4,.35,1.6,0,1.1,-1,60),from('top',-6,9.5,-7,0,2.6,1,52),from('side',-13,2.2,1.6,0,2.2,1.6,54)
]
