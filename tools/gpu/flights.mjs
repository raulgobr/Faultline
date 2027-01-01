// Aeroplanes that land, taxi and take off. `run.fly` finds one in the phase that a
// picture is about and puts the camera beside it (run.spots, see lab.js).
const setup=`(()=>{
  const {arena}=run,t=arena.airtraffic
  run.spots={}
  const ahead=(o,x,y,z)=>o.p.clone().add(vec(x,y,z).applyQuaternion(o.q))
  // Lets the airport go on by itself until \`want\` says yes to a plane.
  const till=(want,most=900)=>{
    for(let i=0;i<most*60;i++){
      const o=t.planes.find(want)
      if(o){run.plane=o;return o.id+' '+o.type+' '+o.state+' '+[o.p.x,o.p.y,o.p.z].map(a=>a.toFixed(0))}
      t.move(1/60)
    }
    return 'nobody'
  }
  const spot=(name,eye,target)=>{
    const o=run.plane
    run.spots[name]={eye:ahead(o,...eye).toArray(),target:ahead(o,...target).toArray()}
    return run.spots[name]
  }
  const fixed=(name,eye,up=0)=>{const {p}=run.plane;run.spots[name]={eye,target:[p.x,p.y+up,p.z]}}
  // The player has to be near, or it has no body that could break.
  const near=()=>{const {p}=run.plane;run.player.eye.set(p.x+30,1.8,p.z+70);run.at=p.clone();return 1}
  const strike=(x,y,z,n)=>{
    const p=ahead(run.plane,x,y,z)
    for(let i=0;i<n;i++)arena.blast(p,9.65,vec(0,1,0))
    return t.damage.falls.length+' falling, '+t.damage.wrecks.length+' wrecks'
  }
  const follow=(name,x,y,z)=>{
    const w=t.damage.falls[0]?.w??t.damage.wrecks.at(-1),p=w?.p??run.at
    run.spots[name]={eye:[p.x+x,Math.max(1.8,p.y+y),p.z+z],target:[p.x,p.y+2,p.z]}
    return run.spots[name].target.map(a=>Math.round(a))
  }
  run.fly={t,till,spot,fixed,near,strike,follow}
  return t?t.planes.map(o=>o.type+' '+o.state).join(', '):'no traffic'
})()`
const group=(...steps)=>Object.assign([{eval:setup},{tick:2},...steps],{areas:['airfield','airport']})
const find=(name,want,place)=>[{eval:`run.fly.till(${want})`},{tick:2},{eval:place},{shot:name,spot:name,fov:52}]
const view=(name,eye,target,fov=66,look='day')=>({shot:name,eye,target,fov,look})
// Something happens to the plane that was found: blasts beside it, then views of what is left.
const hit=(name,want,[x,y,z,n],views)=>[{eval:`run.fly.till(${want})`},{eval:`run.fly.near()`},{tick:3},{eval:`run.fly.strike(${x},${y},${z},${n})`},
  ...views.flatMap(([tag,ticks,ex,ey,ez])=>[{tick:ticks},{eval:`run.fly.follow('${name+tag}',${ex},${ey},${ez})`},{shot:name+tag,spot:name+tag,fov:60}])]
export const flights=group(
  view('field',[-140,95,1230],[330,0,840]),view('stands',[270,26,930],[560,4,770]),view('city',[60,60,300],[100,10,1100],50),
  view('fieldnight',[-140,95,1230],[330,0,840],66,'night'),view('citynight',[60,60,300],[100,10,1100],50,'night'),
  ...find('final',"o=>o.state==='approach'&&o.type!=='bizjet'&&o.p.x>-1010","run.fly.fixed('final',[-905,2,1302],3)"),{shot:'finalnight',spot:'final',fov:52,look:'night'},
  ...find('touch',"o=>o.state==='landed'&&o.since<.5&&o.type!=='bizjet'","run.fly.spot('touch',[34,2.4,-30],[0,3,6])"),
  ...find('spoil',"o=>o.state==='landed'&&o.since>3.4&&o.since<4&&o.type!=='bizjet'","run.fly.spot('spoil',[-24,9,34],[-4,3,0])"),
  ...find('taxi',"o=>o.state==='taxi'&&o.on&&o.p.z<955&&o.p.x<800&&o.type!=='bizjet'","run.fly.spot('taxi',[-22,1.9,-38],[0,4,-6])"),
  ...find('push',"o=>o.state==='pushback'&&o.pushed>o.path.push*.6","run.fly.spot('push',[26,6,-36],[0,3,4])"),
  ...find('queue',"o=>o.state==='taxiout'&&o.gate==='line'","run.fly.fixed('queue',[-960,14,1052],3)"),
  ...find('rotate',"o=>o.state==='takeoff'&&o.pitch>.1","run.fly.spot('rotate',[-40,-1,-34],[0,4,0])"),
  ...hit('roll',"o=>o.state==='takeoff'&&o.v>52",[6,3,-2,2],[[1,12,-50,7,52],[2,50,-50,7,52],[3,150,-60,9,60]]),
  ...hit('fall',"o=>o.state==='approach'&&o.p.x>-1110&&o.type!=='bizjet'",[12,3,-1,4],[[1,20,50,-4,60],[2,60,60,8,70],[3,150,70,12,80]]),
  ...hit('stand',"o=>o.state==='docked'&&o.type!=='bizjet'",[14,4,-4,2],[[1,40,-46,6,40],[2,420,-60,9,50]])
)
