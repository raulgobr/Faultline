// The cable cars from Highmoor to the summit: stations, towers, cabins near and far,
// what the rider sees, and what breaks. The group `avalanche` breaks the cornice.
import {RAMP,SUMMIT,summitAt} from '../../src/game/cableway-summit.js'
import {towersOf} from '../../src/game/cableway-line.js'
const line='run.arena.cableway'
// Seen from a place in the frame of the summit.
const up=(name,eye,target,more={})=>({shot:name,eye:summitAt(...eye).toArray(),target:summitAt(...target).toArray(),fov:63,...more})
const [low,high]=towersOf()
// Puts both cabins somewhere: 0, 1 or 2 is a station, and `part(k,t)` a part of the way
// along the span k.
const part=(k,t)=>`(({s,spans})=>s[Math.round(spans[${k}].from+(spans[${k}].to-spans[${k}].from)*${t})])(c.track)`
const put=(west,east)=>({eval:`(()=>{const l=${line};[[l.cabins[0],c=>${west}],[l.cabins[1],c=>${east}]].forEach(([c,find])=>{const at=find(c)
  if(at<3){c.at=at;c.state='dock';c.way=c.track.stops[at];c.v=0;c.wait=600;c.doors=1}
  else{c.state='run';c.goal=c.dir>0?2:0;c.way=at;c.v=7;c.doors=0}
  c.hint=0;c.pose(0);c.velocity.set(0,0,0)})})()`})
// A camera beside a cabin, in its frame.
const beside=(name,which,eye,target,more={})=>[{eval:`(()=>{const c=${line}.cabins[${which}],v=(x,y,z)=>c.p.clone().set(x,y,z).applyQuaternion(c.q).add(c.p);
  run.spots??={};run.spots['${name}']={eye:v(${eye}).toArray(),target:v(${target}).toArray()}})()`},{shot:name,spot:name,fov:63,...more}]
export const cableway=Object.assign([
  {tick:3},put(part(4,.55),1),
  {shot:'valley',eye:[36,3,-1556],target:[57,9,-1589],fov:63},
  {shot:'valley-high',eye:[95,26,-1560],target:[50,14,-1605],fov:63},
  {eval:`${line}.night=false`},...beside('ride','0','.1,.5,1.5','-.6,-.6,-3',{fov:75}),...beside('ride-down','0','.5,.5,-.4','-2.4,-.9,2.2',{fov:75}),
  {shot:'wheel',eye:[58,7.2,-1584],target:[63,8.6,-1579.5],fov:75},{shot:'desk',eye:[55.6,5.3,-1588],target:[58.4,5.2,-1580],fov:75},
  {shot:'platform',eye:[56,5.4,-1581],target:[57.6,6.2,-1600],fov:75},
  {shot:'line',eye:[80,8,-1545],target:[20,190,-1740],fov:63},
  {shot:'shoulder',eye:[60,184,-1752],target:[24,184,-1742],fov:63},
  {shot:'tower2',eye:[high.x+34,high.y-3,high.z+38],target:[high.x,high.y-9,high.z],fov:63},
  ...beside('cabin','0','7,2.4,6','0,.6,0'),
  ...beside('cabin-far','0','24,-6,36','0,2,0',{fov:50}),
  ...beside('wheels','0','3.4,6.2,3','0,5.7,0'),
  put(part(2,.06),2),{shot:'tower1',eye:[low.x+21,low.foot+5,low.z+20],target:[low.x,low.y-9,low.z-6],fov:63},
  {shot:'summit',eye:[-20,397,-1890],target:[-52,400,-1935],fov:63},
  up('top',[44,24,44],[-6,4,-10]),
  up('inn',[-8,2.4,24],[-26,4.5,0]),
  up('terrace',[-33,2.3,7],[-16,1.6,16]),
  up('observatory',[20,3,-4],[3,7,-22]),
  {eval:`run.player.eye.set(${summitAt(15,3,-3).toArray().map(Math.round)}),${line}.summit.yaw=-.9,${line}.summit.goal=-.9,${line}.summit.open=1.3,${line}.night=true,${line}.summit.live=false`},{tick:20},
  up('stars',[15,3,-3],[3,8,-22],{look:'night'}),{eval:`JSON.stringify({live:${line}.summit.live,yaw:${line}.summit.yaw,goal:${line}.summit.goal,open:${line}.summit.open})`},up('inn-night',[-8,2.4,24],[-26,4.5,0],{look:'night'}),
  up('ramp',[-13,5,21],[-33,1,42]),
  {eval:`(()=>{const g=${line}.glider;g.on=true;g.yaw=${SUMMIT.yaw+RAMP.turn};g.bank=-.2;g.v=14;g.height=180;run.player.flying=true})()`},
up('glider',[-38,1,62],[-50,-60,260],{fov:75}),{eval:`(${line}.glider.on=false,run.player.flying=false)`},
  up('masts',[14,2,10],[31,12,-6]),
  up('skywalk',[-37,4.2,23],[-52,-2,44]),up('view',[-50.2,2.4,37.6],[-44,-26,140],{fov:75})
],{areas:['highmoor']})

const snow=`${line}.snow`
// In front of the snow that runs: so many metres down its way, beside it and over the ground.
const before=(name,ahead,aside,high,more={})=>[{eval:`(()=>{const a=run.arena,s=${snow},i=Math.max(0,s.front),v=Math.hypot(s.vx[i],s.vz[i])||1,dx=s.vx[i]/v,dz=s.vz[i]/v,
  x=s.x[i]+dx*${ahead}-dz*${aside},z=s.z[i]+dz*${ahead}+dx*${aside},g=a.streetHeight({x,y:900,z});
  run.spots??={};run.spots['${name}']={eye:[x,g+${high},z],target:[s.x[i],s.y[i]+3,s.z[i]]};
  return [s.x[i],s.y[i],s.z[i],v,g].map(Math.round).join()})()`},{shot:name,spot:name,fov:63,...more}]
export const avalanche=Object.assign([
  {tick:3},up('cornice',[-41,2.2,31],[-55,-1,4]),
  {eval:`(${snow}.blast(${snow}.building.members[4].p,6),${snow}.queue.length)`},{tick:300},
  up('slide',[-57.4,3,34],[-100,-62,22],{fov:75}),{tick:120},
  ...before('slide-front',46,14,9),{tick:150},
  {shot:'slide-far',eye:[-10,64,-1575],target:[-120,150,-1740],fov:63},
  {shot:'slide-gold',eye:[-20,30,-1560],target:[-115,120,-1740],fov:63,look:'gold'},{tick:90},
  ...before('slide-front-gold',60,-18,11,{look:'gold'}),{tick:390},
  {shot:'slide-low',eye:[-22,7,-1566],target:[-82,40,-1660],fov:63},{tick:900},
  {shot:'slide-end',eye:[-26,9,-1578],target:[-70,4,-1626],fov:63},
  {shot:'slide-end-gold',eye:[-34,5,-1590],target:[-84,16,-1660],fov:63,look:'gold'},
  {eval:`[...run.arena.rubble,...run.arena.objects].filter(o=>Math.hypot(o.p.x+38,o.p.z+1594)<22).slice(0,14).map(o=>[o.kind,o.p.toArray().map(Math.round).join('/'),o.s?.toArray().map(x=>+x.toFixed(1)).join('x'),o.parts?.length,o.parts?.[0]?.shape,o.parts?.[0]?.mat,o.parts?.[0]?.color?.toString(16),o.parts?.[0]?.s?.toArray().map(x=>+x.toFixed(1)).join('x')].join(' ')).join(' | ')`},
  {eval:`JSON.stringify({running:${snow}.running,count:${snow}.count,heaps:${snow}.heaps.length,low:Array.from(${snow}.y).filter((y,i)=>i<${snow}.count&&y<30).length,sprites:run.arena.fx?.sprites?.length})`}
],{areas:['highmoor']})
