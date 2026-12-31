// The trees by themselves on the open stage: all species in a row, bark and
// leaves at arm's length, and one tree at each of its four distances.
const X=224,Z=40,GAP=8.4
const names=['plane','locust','oak','ginkgo','pear','linden']
const spot=i=>X+(i-2.5)*GAP
const plant=`(async()=>{
  const {tree}=await import('/src/game/flora.js'),{treeView}=await import('/src/game/street-props.js')
  const {arena}=run,far=o=>Math.hypot(o.p.x-${X},o.p.z-${Z})>75,rng=(seed=>()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)(41)
  arena.objects=arena.objects.filter(o=>(!o.vehicle&&o.kind!=='tree')||far(o))
  arena.cars=arena.cars.filter(far)
  const {quat}=await import('/src/game/common.js'),grow=(x,z,name)=>({p:vec(x,.06,z),q:quat(),parts:tree(rng,1,name)})
  const row=${JSON.stringify(names)}.map((name,i)=>grow(${X}+(i-2.5)*${GAP},${Z},name))
  const steps=[-1,0,1,2].map((level,i)=>({...grow(${X}+(i-1.5)*${GAP},${Z}+34,'linden'),level}))
  for(const o of steps)o.parts=steps[0].parts
  arena.systems.push({name:'stage',draw(scene){
    for(const o of row)treeView(scene.moving,o,-1)
    for(const o of steps)treeView(scene.moving,o,o.level)
  }})
  renderer.enter(arena)
  return row.length
})()`
const at=(shot,eye,target,fov=50)=>({shot,eye,target,fov})
export const trees=[{tick:1},{eval:plant},
  at('trees-row',[X-9,1.8,Z-21],[X,5.4,Z],78),
  at('trees-plane',[spot(0)+2.6,1.7,Z-3.4],[spot(0),3.4,Z],70),
  at('trees-oak',[spot(2)-2.2,1.7,Z-3.2],[spot(2),3.2,Z],70),
  at('trees-ginkgo',[spot(3)+2.4,1.7,Z-4.2],[spot(3),4.2,Z],70),
  at('trees-pear',[spot(4)-1.4,1.6,Z-1.9],[spot(4),2.1,Z],62),
  at('trees-bark',[spot(0)+.9,1.3,Z-1.2],[spot(0),1.1,Z],52),
  at('trees-foot',[spot(2)-1.1,1.2,Z-1.3],[spot(2),.55,Z],52),
  at('trees-leaves',[spot(5)+1.9,2.3,Z-3.3],[spot(5)+.5,3.9,Z-.6],38),
  at('trees-steps',[X,3,Z+2],[X,5.2,Z+34],58)]
