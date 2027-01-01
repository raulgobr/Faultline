// The people of the new districts at eye height, one district after the other in
// one city: first the place as the player finds it a few seconds after getting
// there, then those with the trade of that place from close by. See crowd-folk.js.
const find=(name,trade,[x,,z],back=5.5)=>({eval:`(()=>{
  const {crowd}=run.arena,far=(a,b)=>Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z)
  const list=crowd.people.filter(a=>(${trade?`a.style.trade==='${trade}'`:'!a.style.trade'})&&a.role==='civilian'&&Math.hypot(a.p.x-(${x}),a.p.z-(${z}))<110)
  if(!list.length)return '${name}: nobody'
  const count=a=>list.filter(b=>far(a,b)<5).length,{p,face}=list.reduce((a,b)=>count(b)>count(a)?b:a)
  run.spots={...run.spots,'${name}':{eye:[p.x+face.x*${back}+face.z*1.4,1.75,p.z+face.z*${back}-face.x*1.4],target:[p.x,1.05,p.z]}}
  return '${name}: '+list.length+' of this trade within 110 m, '+crowd.people.length+' awake, '+crowd.sleep.size+' asleep'
})()`})
export const at=(name,trade,eye,target)=>[{aim:[eye,target]},{tick:200},{shot:name+'-far',eye,target,fov:62},find(name,trade,target),{shot:name,spot:name,fov:52}]
export const crowdTour=Object.assign([
  at('docks','worker',[-672,1.75,-20],[-664,1.4,-62]),
  at('refinery','worker',[-672,1.75,262],[-664,1.4,300]),
  at('fort','soldier',[-640,1.75,-336],[-690,1.4,-328]),
  at('market','visitor',[584,1.95,-2],[584,1.2,-26]),
  at('boardwalk','visitor',[490,2.1,262],[490,1.4,232]),
  at('power','worker',[672,1.75,-300],[664,1.4,-340]),
  at('airport','traveller',[56,1.75,530],[56,1.4,566]),
  at('hills',null,[60,1.75,-930],[96,1.2,-956])
].flat(),{areas:true})
// Run with --look=night: most people are at home.
export const crowdNight=Object.assign([{eval:`run.arena.look='night'`},...at('night','visitor',[584,1.95,-2],[584,1.2,-26])],{areas:true})
