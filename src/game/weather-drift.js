// The storm pushes what hangs in the air: helicopters swing on their course,
// light pieces of debris fall slanted. Nothing that lies still is woken up.
const AIRCRAFT=.17            // push per m/s of wind, their pilots steer against it
const LIGHT=.06               // tonnes
const SHARE=.13
const TURNS=10                // pieces that get their turn in one step

export function drift(arena,weather,dt){
  const {wind,storm}=weather
  for(const u of arena.response?.units??[]){
    if(u.kind!=='helicopter'||!(u.hp>0)||!u.v)continue
    u.v.x+=wind.x*AIRCRAFT*storm*dt
    u.v.z+=wind.z*AIRCRAFT*storm*dt
  }
  if(arena.active?.size)debris(arena,wind,storm,dt)
}
// Bodies take turns, and one turn stands for all the steps between two.
const queue=new WeakMap()
function debris(arena,wind,storm,dt){
  const {active}=arena,time=dt*Math.max(1,Math.min(15,active.size/TURNS))
  for(let i=0;i<TURNS&&i<active.size;i++){
    let turn=queue.get(arena)?.next()
    if(!turn||turn.done){
      const again=active.values()
      queue.set(arena,again)
      if((turn=again.next()).done)return
    }
    const a=turn.value
    if(!(a.mass<LIGHT)||a===arena.held||!a.body||a.vehicle||a.submerged||!a.beforeV||a.resting)continue
    // On the ground friction wins, so it is only spent on what is falling.
    if(Math.abs(a.beforeV.y)<.6)continue
    const push=a.mass*SHARE*storm*time
    impulse.x=(wind.x-a.beforeV.x)*push
    impulse.z=(wind.z-a.beforeV.z)*push
    a.body.applyImpulse(impulse,false)
  }
}
const impulse={x:0,y:0,z:0}
