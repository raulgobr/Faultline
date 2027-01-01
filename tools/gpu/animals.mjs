// The animals of the woods: every kind on a meadow, its gaits, and what a herd does.
// See run.mjs.
import {KINDS} from '../../src/game/wildlife-kinds.js'
import {groundAt} from '../../src/game/world.js'

// The stage: a level piece of meadow, `run.at` its middle.
const setup=(x,z)=>({eval:`(()=>{const w=run.arena.wildlife;run.at={x:${x},z:${z}}
  run.put=rows=>{w.animals.length=0;w.staged=true;for(const [name,dx,dz,turn=90,more={}] of rows)w.add(name,run.at.x+dx,run.at.z+dz,{yaw:turn*Math.PI/180,seed:.5,...more});return w.animals.length}
  return w.ground(${x},${z})})()`})
const put=rows=>({eval:`run.put(${JSON.stringify(rows)})`})
const STAGE=[-970,-700,groundAt(-970,-700)]
const shot=(name,[x,y,z],[tx,ty,tz],fov=42)=>({shot:name,eye:[STAGE[0]+x,STAGE[2]+y,STAGE[1]+z],target:[STAGE[0]+tx,STAGE[2]+ty,STAGE[1]+tz],fov})
const side=(name,k)=>{
  const {tall,joints:{head,nose}}=KINDS[name],d=k*tall,f=(head[0]+nose[0])*.5,y=(head[1]+nose[1])*.5,l=Math.hypot(nose[0]-head[0],nose[1]-head[1])*4.2
  return [put([[name,0,0,90]]),shot('side-'+name,[.1,tall*.75,d],[.0,tall*.58,0],38),shot('face-'+name,[-f-l*.72,y+l*.14,l*.66],[-f+tall*.06,y-tall*.03,0],36)]
}
const cycle=(name,speed,gap)=>put(Array.from({length:6},(_,i)=>[name,(i%3-1)*gap,-Math.floor(i/3)*gap*.8,90,{speed,phase:i/6,seed:.3+i*.05}]))
// The herds as they live. `run.best` looks for the place at this distance from
// which most of a group can be seen past the trees and the hills.
const live={eval:`(()=>{const w=run.arena.wildlife,{land}=w,{forest}=run.arena,{player}=run;w.staged=false;w.animals.length=0;for(const g of w.groups)w.animals.push(...g.members)
  run.near=(i,dx,dz)=>{const g=run.herd=w.groups[i];player.eye.set(g.x+dx,Math.max(land.height(g.x+dx,g.z+dz),-3.4)+1.7,g.z+dz);player.velocity.set(0,0,0);w.sorted=0;return [g.tribe,g.x|0,g.z|0]}
  run.go=s=>{for(let i=0;i<s*60;i++)w.step(1/60);return run.herd.state+' '+run.herd.task}
  const free=(x,y,z,a)=>{const tx=a.x,ty=a.y+.75*a.size,tz=a.z;for(let t=.06;t<.97;t+=.05){const px=x+(tx-x)*t,pz=z+(tz-z)*t;if(land.height(px,pz)+(t<.8?.45:.2)>y+(ty-y)*t)return false
    let trunk=false;forest?.near(px,pz,1.1,i=>{if(forest.trees.state[i]<3&&Math.hypot(forest.trees.x[i]-px,forest.trees.z[i]-pz)<(t<.5?1.1:.5))trunk=true});if(trunk)return false}return true}
  run.best=(d,up=1.8,look=.6)=>{const g=run.herd;let best=null,most=-1;for(let i=0;i<48;i++){const a=i*.1309,r=d*(i%3?1:.8),x=g.x+Math.cos(a)*r,z=g.z+Math.sin(a)*r,h=land.height(x,z);if(h<-3.4)continue
      const y=h+up,n=g.members.filter(b=>free(x,y,z,b)).length+(Math.cos(a)*-.35+Math.sin(a)*.65)*.8;if(n>most){most=n;best=[x,y,z]}}
    const seen=g.members.filter(b=>free(...best,b)),c=seen.length?seen:g.members,m=k=>c.reduce((n,b)=>n+b[k],0)/c.length
    ;(run.spots??={}).herd={eye:best,target:[m('x'),m('y')+look,m('z')]};return [most.toFixed(1),g.members.length,g.state,g.task]}
  return w.groups.length})()`}
// Group i from the side for a while, then the best view from d metres away.
const meet=(i,seconds,d,then='',up=1.8)=>({eval:`(()=>{const r=run.near(${i},60,10);run.go(${seconds});const g=run.herd,w=run.arena.wildlife;${then};return [r,run.best(${d},${up})]})()`})
const seen=(name,fov,more={})=>({shot:name,spot:'herd',fov,...more})
export const animals=[
  setup(STAGE[0],STAGE[1]),{tick:2},
  ...Object.keys(KINDS).flatMap(name=>side(name,3.4)),
  put(Object.keys(KINDS).map((name,i)=>[name,(i%4-1.5)*2.3,-Math.floor(i/4)*2.6,70+i*9])),shot('all-10',[0,1.7,8.5],[0,.6,-1],40),shot('all-40',[4,3,38],[0,.6,0],14),
  ...[['hind',1.15,2.6],['hind',3.6,3.0],['hind',12.5,3.6],['stag',1.2,3],['wolf',3,2.2],['wolf',12,2.8],['fox',2.4,1.1],['hare',9,1],['bear',1.1,3],['boar',2.8,2.2],['roe',11,2.4]].flatMap(([name,speed,gap])=>
    [cycle(name,speed,gap),shot('gait-'+name+'-'+Math.round(speed),[0,KINDS[name].tall*1.2,gap*3.1],[0,KINDS[name].tall*.45,-gap*.4],40)]),
  put([['hind',-2.4,0,90,{down:1}],['hind',0,.2,60,{lie:1,seed:.7}],['hind',2.3,-.3,100,{alert:1}],['stag',4.8,-.6,75,{alert:1}],['roe',-4.4,.6,120,{down:1,seed:.2}],['fox',1.0,1.9,80,{down:.6}]]),
  shot('poses',[.4,1.5,7.6],[.2,.6,0],46),
  put([['stag',0,1.56,0,{down:.62,nod:-.58,speed:.9,phase:.1}],['stag',0,-1.56,180,{down:.62,nod:-.58,speed:.9,phase:.45,look:.12}]]),shot('duel',[5.2,1.7,1.0],[0,1.0,0],40),shot('duel-near',[2.5,1.5,1.9],[0,.9,0],44),
  put([['bear',-1.1,0,200,{rise:1}],['hare',.9,1.9,150,{rise:1}],['fox',1.3,.2,70,{hover:.62,tilt:-.75,speed:2.1,phase:.1}],['fox',2.3,-.9,70,{hover:.35,tilt:.5,speed:2.1,phase:.4}]]),shot('rise',[.5,1.5,6.2],[.4,.85,0],44),
  put([['wolf',-1.9,-1.2,196,{alert:1}],['wolf',.3,.2,176,{alert:1,seed:.2}],['wolf',2.3,-2.4,168,{alert:.7,seed:.8}],['hind',-4.6,-4.2,170,{alert:1}],['fox',1.9,1.6,190,{alert:1}]]),{...shot('eyes-night',[0,1.5,7.5],[0,.7,-1],44),look:'night'},
  live,
  // Group numbers as in wildlife-homes.js.
  meet(0,12,26),seen('herd-26',44),
  meet(0,2,9,`const [p,q]=g.members;g.till=1e9;g.spar=0;q.x=p.x+5;q.z=p.z+2;run.go(11);run.herd={...g,members:[p,q],x:(p.x+q.x)/2,z:(p.z+q.z)/2}`),seen('herd-duel',46),
  meet(5,30,30),seen('herd-meadow',40),
  meet(3,8,24,`w.event('blast',{x:g.x-26,y:g.members[0].y,z:g.z+20},3);run.go(1.7)`,2.2),seen('herd-flight',54),
  meet(1,8,15,`w.event('blast',{x:g.x+2,y:g.members[0].y,z:g.z},5);run.go(5)`,2.4),seen('herd-fallen',54),
  meet(25,10,13),seen('bear',34),
  meet(12,10,13),seen('boars',44),
  meet(15,8,7,'',1.3),seen('fox',34),
  meet(20,8,7,'',1.2),seen('hares',40),
  meet(28,40,17),seen('wolves',42),
  meet(28,1,17,`w.night=1;g.howl=0;g.sing=0;g.members.forEach(a=>{a.want=a.speed=0});w.mind.pack(g);run.go(4)`),seen('wolves-night',42,{look:'night'})
]
