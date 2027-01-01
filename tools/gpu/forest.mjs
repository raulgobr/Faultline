// The woods of the open country: from the city, from the air, from the road and
// from inside, and what is left after a blast. Heights count from the ground.
const setup=`(()=>{
  const {arena,player}=run,h=(x,z)=>arena.streetHeight(vec(x,0,z))
  player.arrival=0
  run.spots={}
  run.look=(name,x,z,up,tx,tz,tup)=>{run.spots[name]={eye:[x,h(x,z)+up,z],target:[tx,h(tx,tz)+tup,tz]}}
  run.look('air-lake',-130,-1080,80,-520,-1700,0)
  run.look('air-high',300,-900,250,-300,-1900,0)
  run.look('road-moor',56,-1226,2.4,52,-1330,8)
  run.look('road-wood',-500,-1008,2,-640,-1010,8)
  run.look('moor',250,-1180,2,150,-1290,10)
  run.look('shore',-400,-1180,2,-520,-1300,8)
  run.look('inside',-620,-1080,1.7,-660,-1130,4)
  run.look('slope',-250,-1500,1.7,-200,-1620,20)
  run.look('blown',-620,-1080,3.5,-650,-1120,2)
  run.look('blown-air',-600,-1060,32,-650,-1120,0)
  run.blasts=(...list)=>{for(const [x,z,r] of list)arena.blast(vec(x,h(x,z)+1.2,z),r);return arena.forest.falls.busy}
  run.saw=(x,z)=>{
    let best=-1,least=1e9
    arena.forest.near(x,z,30,i=>{const d=(arena.forest.trees.x[i]-x)**2+(arena.forest.trees.z[i]-z)**2;if(d<least){least=d;best=i}})
    arena.forest.fell(best,vec(1,0,.3))
    return best
  }
  return arena.forest.trees.count
})()`
const still=(name,eye,target,fov=70)=>({shot:name,eye,target,fov})
const spot=(shot,fov=72)=>({shot,spot:shot,fov})
export const forest=[{eval:setup},{tick:2},
  still('from-city',[56,46,-420],[-60,150,-1955],72),
  still('from-dam',[60,2.4,-800],[40,60,-1500],72),
  ...['air-lake','air-high','road-moor','road-wood','moor','shore','inside','slope'].map(a=>spot(a))
]
// A pine that falls right in front of the camera, with the land behind it. Then two
// shells into the wood beside Fernhill, and what it looks like afterwards.
export const forestfall=[{eval:setup},{tick:2},
  {eval:'[run.look("pine",-26,-1578,4,-39,-1592,3),lab.aim(run.spots.pine.eye,run.spots.pine.target)].length'},{tick:200},
  {eval:`(()=>{const {forest}=run.arena,{x,z,size}=forest.trees;let best=-1,least=1e9
    forest.near(-39,-1592,40,i=>{const d=Math.hypot(x[i]+39,z[i]+1592);if(forest.kindOf(i)==='pine'&&d<least){least=d;best=i}})
    forest.fell(best,vec(.74,0,-.68));return [forest.kindOf(best),size[best],x[best],z[best],forest.falls.bodies.length]})()`},
  {tick:130},{shot:'pine-falls',spot:'pine',fov:72},{tick:420},{shot:'pine-lies',spot:'pine',fov:72},
{eval:'lab.aim(run.spots.blown.eye,run.spots.blown.target)'},{tick:6},
  {eval:'run.blasts([-645,-1112,15],[-668,-1138,15])'},
  {tick:70},{shot:'fall-1',spot:'blown',fov:72},
  {tick:70},{shot:'fall-2',spot:'blown',fov:72},
  {tick:500},{shot:'fall-after',spot:'blown',fov:72},{shot:'fall-air',spot:'blown-air',fov:72},
  {eval:`[...run.arena.objects].filter(o=>o.p&&!o.wild&&o.p.distanceTo(vec(-645,o.p.y,-1112))<45).map(o=>o.kind+(o.body?'*':'')+' '+o.p.toArray().map(x=>x.toFixed(0)).join(',')+' '+(o.parts?.[0]?.shape??'')).slice(0,12).join(' | ')`}
]
