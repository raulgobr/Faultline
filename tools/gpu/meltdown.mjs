// The reactor of Dynamo Flats goes up: seen from the island across the water, from a
// street of the old town that the wave runs through, and what is left afterwards.
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
const group=steps=>Object.assign(steps,{areas:['power','oldtown','meridian','goldfield']})
const lose={eval:`(()=>{const r=run.arena.reactor;r.lose(r.cooling.domes[1]);return [r.state,r.p.toArray()]})()`}
const now={eval:`(()=>{const r=run.arena.reactor;r.left=.02;return r.wave.stage})()`}
// The shaders of the great cloud are built during the countdown, a few with every picture.
const warm=(eye,target)=>({eval:`lab.steady({frames:150,eye:${JSON.stringify(eye)},target:${JSON.stringify(target)},fov:66,w:960,h:540}).then(()=>{const r=run.arena.reactor;return [r.state,Math.round(r.left)]})`})
const told={eval:`(()=>{const a=run.arena,r=a.reactor;return [r.state,Math.round(r.front),a.ruins.length,a.rubble.size,a.active.size]})()`}
const wrecks={eval:`(()=>{const {cars,reactor:{p}}=run.arena,near=cars.filter(c=>Math.hypot(c.p.x-p.x,c.p.z-p.z)<450);return ['cars within 450 m',near.length,'burnt out',near.filter(c=>c.wrecked).length,'of all',cars.length]})()`}
const far=n=>still('melt-far-'+n,[330,34,-300],[590,40,-420],66)
const street=n=>still('melt-street-'+n,[672,2.2,-76],[660,13,-200],72)

export const meltdown=group([
  {aim:[[330,34,-300],[590,30,-420]]},{tick:300},lose,{tick:60},warm([330,34,-300],[590,40,-420]),now,
  {tick:40},far(1),{tick:60},far(2),{tick:90},far(3),{tick:200},far(6),told,{tick:700},far(18),{tick:1500},far('after')
])
// The same from the old town: the wave arrives after two seconds.
export const meltdownStreet=group([
  {aim:[[672,2.2,-76],[660,13,-200]]},{tick:300},street(0),lose,{tick:60},now,
  {tick:100},street(1),{tick:30},street(2),{tick:60},street(3),{tick:240},street(7),{tick:1800},street('after')
])
// The pit and the ground around it once the smoke has thinned out.
export const meltdownAfter=group([
  {aim:[[450,70,-300],[584,0,-406]]},{tick:120},lose,{tick:30},now,{tick:900},told,wrecks,{tick:1500},
  still('melt-pit',[584,46,-330],[584,-4,-410],66),
  still('melt-air',[470,150,-240],[610,0,-410],62),
  still('melt-ground',[566,3,-352],[586,-5,-406],74),
  still('melt-night',[566,9,-340],[586,-5,-406],70,{look:'night'}),
  still('melt-oldtown',[520,60,-60],[610,4,-220],62)
])

// What the processor needs for each of the first ten seconds: the step of the city and
// the drawing of a picture in the size that the owner plays in.
const measure=n=>({eval:`(async()=>{
  const steps=[],draws=[],line=(name,l)=>{const s=[...l].sort((a,b)=>a-b);return name+' mean '+(s.reduce((a,b)=>a+b,0)/s.length).toFixed(1)+' p95 '+s[Math.floor(s.length*.95)].toFixed(1)+' most '+s.at(-1).toFixed(1)}
  for(let i=0;i<${n};i++){const r=await lab.steady({frames:1,eye:[330,34,-300],target:[590,40,-420],fov:72,w:1879,h:922});steps.push(r.step);draws.push(r.draw)}
  const worst=[...draws.entries()].sort((a,b)=>b[1]-a[1]).slice(0,6).map(([i,v])=>i+': '+v.toFixed(0))
  return [line('step',steps),line('draw',draws),'worst drawings '+worst.join(', ')]})()`})
export const meltdownTime=group([
  {aim:[[330,34,-300],[590,30,-420]]},{tick:300},measure(120),lose,{tick:400},now,measure(600),told
])
