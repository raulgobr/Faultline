// The people of the new districts, close by and from a little further away.
// A step looks for the place where most of those with a trade are together and
// puts the camera in front of them. See crowd-folk.js.
const find=(name,trade,[x,z],back=5.5)=>({eval:`(()=>{
  const {crowd}=run.arena,far=(a,b)=>Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z)
  const list=crowd.people.filter(a=>(${trade?`a.style.trade==='${trade}'`:'!a.style.trade'})&&a.role==='civilian'&&Math.hypot(a.p.x-${x},a.p.z-${z})<110)
  if(!list.length)return 'nobody'
  const count=a=>list.filter(b=>far(a,b)<5).length,best=list.reduce((a,b)=>count(b)>count(a)?b:a)
  const {p,face}=best
  run.spots={...run.spots,'${name}':{eye:[p.x+face.x*${back}+face.z*1.4,1.75,p.z+face.z*${back}-face.x*1.4],target:[p.x,1.05,p.z]}}
  return list.length+' of '+crowd.people.length+' awake, '+crowd.sleep.size+' asleep'
})()`})
const at=(name,trade,eye,target,extra)=>[{aim:[eye,target]},{tick:200},{shot:name+'-far',eye,target,fov:62,...extra},
  find(name,trade,[target[0],target[2]]),{shot:name,spot:name,fov:52,...extra}]
const group=steps=>Object.assign(steps.flat(),{areas:true})

export const crowdWest=group([
  at('docks','worker',[-672,2.4,-20],[-664,1.4,-62]),
  at('refinery','worker',[-672,2.4,262],[-664,1.4,300]),
  at('fort','soldier',[-672,2.4,-350],[-660,1.4,-330])
])
export const crowdEast=group([
  at('market','visitor',[584,2.6,-2],[584,1.2,-26]),
  at('boardwalk','visitor',[490,2.6,262],[490,1.4,232]),
  at('fair','visitor',[620,2.6,218],[596,1.4,218]),
  at('power','worker',[672,2.4,-300],[664,1.4,-340])
])
export const crowdSouth=group([
  at('airport','traveller',[56,2.4,530],[56,1.4,566]),
  at('hills',null,[60,2.6,-930],[96,1.2,-956])
])
// The look of the lab does not reach the crowd by itself. Run with --look=night.
export const crowdNight=group([
  [{eval:`run.arena.look='night'`}],
  at('night','visitor',[584,2.6,-2],[584,1.2,-26],{look:'night'})
])
