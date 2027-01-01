import {at} from './crowd.mjs'

// The people of the larger world at eye height. Run one place at a time, with only
// its district: --only=meridian,meridian-far --areas=meridian
export const folk=Object.assign([
  at('concourse','traveller',[560,1.75,606],[600,1.3,604]),
  at('meridian','city',[1186.7,1.75,30],[1186.5,1.4,-10]),
  at('highmoor','skier',[45.5,1.75,-1440],[45.5,1.4,-1480]),
  at('pinewood','timber',[-794.7,1.75,-1020],[-794.7,1.4,-1050]),
  at('goldfield','farmer',[773.3,1.75,-1020],[773.3,1.4,-1050]),
  at('quarry','worker',[829.3,1.75,-1500],[829.3,1.4,-1530])
].flat(),{areas:true})

// Somebody with one thing in their hands, from the front and from behind.
const HOLDS={cart:2,case:1,skis:3,brief:4,shopping:5}
const holding=(what,[x,,z])=>[{eval:`(()=>{
  const {crowd}=run.arena,list=crowd.people.filter(a=>a.style.haul===${HOLDS[what]}&&a.tow&&a.speed>.6&&Math.hypot(a.p.x-(${x}),a.p.z-(${z}))<120)
  const near=a=>crowd.people.filter(b=>Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z)<4).length
  if(!list.length)return '${what}: nobody'
  const {p,face:f}=list.reduce((a,b)=>near(b)<near(a)?b:a)
  run.spots={...run.spots,'${what}':{eye:[p.x+f.x*2.6+f.z*1.6,1.6,p.z+f.z*2.6-f.x*1.6],target:[p.x,.95,p.z]},
    '${what}-back':{eye:[p.x-f.x*2.6+f.z*1.8,1.7,p.z-f.z*2.6-f.x*1.8],target:[p.x,.95,p.z]}}
  return '${what}: '+list.length
})()`},{shot:what,spot:what,fov:50},{shot:what+'-back',spot:what+'-back',fov:50}]
export const holds=Object.assign([
  {aim:[[45.5,1.75,-1440],[45.5,1.4,-1480]]},{tick:200},holding('skis',[45.5,0,-1480]),
  {aim:[[560,1.75,606],[600,1.3,604]]},{tick:200},holding('case',[600,0,604]),holding('cart',[600,0,604]),
  {aim:[[1186.7,1.75,30],[1186.5,1.4,-10]]},{tick:200},holding('brief',[1186,0,-10]),holding('shopping',[1186,0,-10])
].flat(),{areas:true})

// Inside the large terminal: check-in, security, the gates, the baggage belts.
export const terminalFolk=Object.assign([
  at('checkin','traveller',[462,7.35,661],[480,6.4,646]),
  at('security','traveller',[466,7.35,658],[484,6.3,668]),
  at('gates','traveller',[479,7.35,772],[489,6.4,757]),
  at('belts','traveller',[446,1.95,669],[449,1.1,676]),
  at('gallery','traveller',[565,7.4,683],[600,5.4,660])
].flat(),{areas:true})

// Who walks the footpaths in the hills, from a few steps away, and the summit as a whole.
const hiker=(name,eye,target)=>[{aim:[eye,target]},{tick:240},{eval:`(()=>{
  const {crowd}=run.arena,list=crowd.people.filter(a=>a.wild),away=a=>Math.hypot(a.p.x-(${eye[0]}),a.p.z-(${eye[2]}))
  if(!list.length)return '${name}: nobody'
  const {p,face:f}=list.reduce((a,b)=>away(a)<away(b)?a:b)
  run.spots={...run.spots,'${name}':{eye:[p.x+f.x*4+f.z*2.2,p.y+1.9,p.z+f.z*4-f.x*2.2],target:[p.x,p.y+1,p.z]}}
  return '${name}: '+list.length+' awake'
})()`},{shot:name,spot:name,fov:55}]
export const hikers=Object.assign([
  hiker('summit',[-46,394,-1932],[-62,392.8,-1960]),{shot:'summit-far',eye:[-46,394.6,-1932],target:[-62,392.8,-1960],fov:68},
  hiker('hairpins',[75,170,-1793],[40,168,-1800]),hiker('lake',[-303,5,-1224],[-330,3,-1260]),hiker('dam',[392,44,-1277],[440,34,-1400])
].flat(),{areas:true})

// The hall of the old terminal: who stands in line there and who sits.
export const oldTerminal=Object.assign([
  {aim:[[29,1.95,600],[60,1.2,586]]},{tick:240},
  {eval:`(()=>{
    const groups=run.arena.crowd.spots.groups.filter(({home:p})=>p.x>20&&p.x<92&&p.z>578&&p.z<606),taken=g=>g.places.filter(p=>p.who).length
    return 'lines '+groups.filter(g=>g.line).map(taken).join(' ')+' | seats '+groups.filter(g=>!g.line&&!g.staff).map(taken).join(' ')
  })()`},
  {shot:'oldhall',eye:[28.5,1.95,600.5],target:[60,1,585],fov:68},
  {shot:'oldhall-line',eye:[41,1.85,578.6+3.2],target:[36,1.15,587],fov:62}
],{areas:true})

// What the people cost, for --bench: a picture with all of them, and one with nobody.
const cost=(name,eye,target)=>[{aim:[eye,target]},{tick:240},{eval:`(()=>{
  const {crowd}=run.arena,times=[]
  for(let i=0;i<240;i++){const t=performance.now();crowd.step(1/60,crowd.eye);times.push(performance.now()-t)}
  times.sort((a,b)=>a-b)
  return '${name}: '+crowd.people.length+' awake, '+times[120].toFixed(2)+' ms a step, nine of ten below '+times[216].toFixed(2)
})()`},{shot:name,eye,target},{eval:'void(run.arena.crowd.kept=run.arena.crowd.people,run.arena.crowd.people=[])'},{shot:name+'-empty',eye,target},
  {eval:'void(run.arena.crowd.people=run.arena.crowd.kept)'}]
export const crowdCost=Object.assign([
  cost('centre',[25,1.75,24],[25,1.5,-40]),cost('checkin',[462,7.35,661],[480,6.4,646]),cost('pier',[479,7.35,772],[489,6.4,757]),
  cost('downtown',[1186.7,1.75,30],[1186.5,1.4,-10])
].flat(),{areas:true})
