// The vision mask in the thick of the dust: every view once bare and once
// masked. The tower of the `tower` group comes down, and a fixed cast stands
// in its cloud: a crowd, soldiers, a tank, a patrol car and running traffic.
const eye=[-3,2.2,72],pair=(name,from,target,fov=63,extra={})=>[
  {shot:name+'-bare',eye:from,target,fov,...extra},
  {shot:name+'-mask',eye:from,target,fov,mask:1,...extra}]
const cast=`(async()=>{
  const {buildUnit,updateUnit}=await import('/src/game/fleet.js')
  const {arena,camera}=run,{crowd,response}=arena,at=(x,z)=>vec(x,.02,z)
  // Whoever is left of the last cast goes first.
  arena.objects=arena.objects.filter(o=>!run.cast?.includes(o))
  for(const a of run.cast??[]){const i=crowd.people.indexOf(a);if(i>=0)crowd.remove(i)}
  run.cast=[]
  const seeds=seed=>{let s=seed*7919;return ()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296}
  // Side by side across the avenue at 9 to 75 m, soldiers and civilians in turn.
  const rows=[[57,3],[50,4],[42,4],[31,5],[16,5],[-5,6]]
  let n=0
  for(const [z,count] of rows)for(let i=0;i<count;i++){
    const soldier=(i+n)%2===0,x=-6+12*(i+.5)/count,turn=i*1.9+z,random=seeds(3+n++*5)
    // A real soldier needs a vehicle to belong to. Only the uniform counts.
    const model=soldier&&crowd.add(at(x,z),'apc',null,random)
    if(model)crowd.remove(crowd.people.indexOf(model))
    const a=crowd.add(at(x,z),'civilian',null,random)
    if(!a)continue
    if(model)a.style=model.style
    a.face.set(Math.sin(turn),0,Math.cos(turn))
    a.v.copy(a.face).multiplyScalar(soldier?0:1.4)
    a.speed=soldier?0:1.4
    run.cast.push(a)
  }
  const unit=(kind,x,z,turn,speed)=>{
    const u=buildUnit(kind)
    Object.assign(u,{hp:100,military:true,active:false,p:vec(x,u.s.y*.5+.035,z),q:camera.q.clone().setFromAxisAngle(vec(0,1,0),turn),
      v:vec(0,0,-speed),speed})
    updateUnit(u,1/60,0)
    arena.objects.push(u);response.units.push(u);run.cast.push(u)
  }
  unit('tank',3.6,44,2.5,5)
  unit('patrol',-5,40,.35,9)
  unit('truck',-3,22,2.9,6)
  unit('helicopter',-12,26,2,0)
  response.units.at(-1).p.y=31
  return [crowd.people.length,response.units.length]
})()`
export const mask=[
  {tick:16},
  {aim:[[3,66,96],[25.5,37.5,31.4]]},
  {tick:36,fire:36},
  {tick:338},{eval:cast},
  ...pair('avenue',[.6,1.8,64],[-.6,3.4,20],63),
  ...pair('corner',eye,[24,8,28],78),
  {tick:240},{eval:cast},
  ...pair('late',[.6,1.8,64],[-.6,3.4,20],63),
  ...pair('roof',[3,66,96],[6,10,28],72),
  ...pair('hand',[.6,1.8,64],[-.6,3.4,20],72,{gun:true}),
  // On its way down over the eyes, and right after, with the city running.
  ...[.25,.5,.75].map(share=>({shot:'half-'+share*100,eye:[.6,1.8,64],target:[-.6,3.4,20],fov:63,mask:share})),
  ...[[8,'going'],[17,'just-on'],[60,'settled-on']].map(([settle,name])=>({shot:'switch-'+name,eye:[.6,1.8,64],target:[-.6,3.4,20],fov:63,
    ramp:Array.from({length:16},(_,i)=>{const t=i/15;return t*t*(3-2*t)}),lead:24,settle:24+settle}))
]
