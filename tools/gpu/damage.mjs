// Damaged things from 3 to 10 m with their close-ups: cars, units, trees, street
// furniture and fronts. Smoke and dust are cleared before each picture.
import {setup as tanks,take,go} from './tank.mjs'

const code=c=>({eval:`(()=>{const {arena,player}=run,r=arena.response;${c}})()`})
const near=(name,fov=55)=>({shot:name,spot:name,fov})
const setup={eval:`(async()=>{
  const {streetCar}=await import('/src/game/traffic.js'),{buildUnit}=await import('/src/game/fleet.js'),{rot}=await import('/src/game/common.js')
  const {arena,player}=run,r=arena.response,far=o=>Math.hypot(o.p.x-224,o.p.z-40)>75
  player.arrival=0
  run.spots={};run.things={}
  run.stage=()=>{arena.objects=arena.objects.filter(o=>!o.vehicle&&!o.military||far(o));arena.cars=arena.cars.filter(far)}
  run.car=(name,kind,serial,x,z,yaw)=>{
    const car=streetCar(serial,0,()=>.5,kind)
    car.p.set(x,car.s.y*.5+.035+arena.streetHeight(vec(x,0,z)),z);car.q=rot(0,yaw)
    arena.objects.push(car);arena.cars.push(car);arena.physics.attach(car)
    return run.things[name]=car
  }
  run.unit=(name,kind,x,z,yaw)=>{
    const u=buildUnit(kind)
    Object.assign(u,{military:true,maxHp:100,hp:100,v:vec(),speed:0,age:0,fired:0,burst:0,stopped:true,cooldown:1e9,site:vec(x,0,z),p:vec(x,u.s.y*.5+.035,z),q:rot(0,yaw),order:1})
    arena.objects.push(u);arena.physics.attach(u,true);r.units.push(u)
    return run.things[name]=u
  }
  run.clear=()=>{run.fx=new run.fx.constructor();arena.fx=run.fx;arena.dust=new arena.dust.constructor()}
  run.view=(name,o,off,t=[0,0,0])=>{
    const f=vec(0,0,-1).applyQuaternion(o.q),yaw=Math.atan2(-f.x,-f.z),c=Math.cos(yaw),s=Math.sin(yaw),g=arena.streetHeight(o.p)
    const at=(x,y,z)=>[o.p.x+c*x+s*z,y,o.p.z-s*x+c*z]
    run.spots[name]={eye:at(off[0],g+off[1],off[2]),target:at(t[0],o.p.y+t[1],t[2])}
  }
  return arena.objects.length
})()`}
export const damageCars=[
  setup,
  code(`run.stage();
    ['burnt','bolted','van','cab','dent'].forEach((k,i)=>run.car(k,['car','suv','van','cab','hatch'][i],901+i,224,-60+26*i,.3))`),
  {tick:4},
  code(`const t=run.things;arena.wreck(t.burnt);arena.wreck(t.van);
    const hit=(o,x,y,z,n,k)=>arena.damageVehicle(o,vec(x,y,z).applyQuaternion(o.q).add(o.p),n.applyQuaternion(o.q),k);
    hit(t.bolted,1,.1,-.6,vec(-1,0,0),.55);hit(t.cab,.2,.6,.2,vec(0,-1,0),.6);hit(t.dent,.3,0,-2,vec(0,0,1),.6);return Object.values(t).map(o=>o.damage)`),
  {tick:200},
  code(`run.clear();const t=run.things;for(const k in t){run.view(k+'-a',t[k],[-3.2,1.65,-3.6]);run.view(k+'-b',t[k],[2.6,1.65,3.4])}
    return Object.entries(t).map(([k,o])=>[k,o.shape,o.wrecked,+o.damage.toFixed(2),o.p.toArray().map(Math.round)])`),
  ...['burnt','bolted','van','cab','dent'].flatMap(k=>[near(k+'-a'),near(k+'-b')])
]
export const damageUnits=[
  setup,
  code(`run.stage();let i=0;for(const k of ['patrol','engine','truck','ambulance','apc'])run.unit(k,k,224,-70+30*i++,.3)`),
  code(`const t=run.things;for(const k in t)r.damage(t[k],t[k].p.clone().add(vec(1,-.3,0)),1e4,vec(-.6,.1,.4))`),
  {tick:260},
  code(`run.clear();const t=run.things;for(const k in t){const far=t[k].s.z*.5+2.6;run.view(k+'-a',t[k],[-3.6,1.8,-far]);run.view(k+'-b',t[k],[4.4,1.8,far*.55])}
    return Object.entries(t).map(([k,o])=>[k,o.wrecked,o.p.toArray().map(Math.round),o.parts===o.full])`),
  ...['patrol','engine','truck','ambulance','apc'].flatMap(k=>[near(k+'-a',62),near(k+'-b',62)])
]
// Street furniture and trees knocked over where they stand, and a front that is
// hit by three bolts and by the rubble of the house next door.
const kinds=['lamp','tree','bin','hydrant','sign','signal','bench','mailbox','meter','shelter','kiosk','newsbox','planter','bollard']
export const damageStreet=[
  setup,{aim:[[3.5,1.7,64],[0,1.7,0]]},{tick:30},
  code(`const c=vec(3.5,1,64),all=arena.objects.filter(o=>!o.vehicle&&!o.military&&!o.active&&!o.rubble&&!o.rail&&o.parts&&o.p.distanceTo(c)<70).sort((a,b)=>a.p.distanceToSquared(c)-b.p.distanceToSquared(c)),t=run.things,count={};
    for(const o of all){const n=count[o.kind]=(count[o.kind]??0)+1;if(n>(o.kind==='tree'||o.kind==='lamp'?2:1)||!o.mass||o.mass>40)continue;t[o.kind+n]=o}
    for(const k in t){const o=t[k];arena.activate(o);if(o.body)arena.kick(o,vec(o.p.x>0?-1:1,.15,.3).multiplyScalar(o.mass*5.5),o.p.clone().add(vec(0,o.s.y*.3,0)))}
    run.names=Object.keys(t);return [count,run.names]`),
  {tick:300},
  code(`run.clear();const t=run.things,out=[];Object.keys(t).slice(0,14).forEach((k,i)=>{const o=t[k],g=arena.streetHeight(o.p),l=Math.max(2.2,Math.min(6,Math.max(o.s.x,o.s.y,o.s.z)*.8));
      run.spots['s'+i]={eye:[o.p.x+l*.75,g+1.7,o.p.z+l*.75],target:[o.p.x,Math.max(g+.2,o.p.y-.1),o.p.z]};out.push(['s'+i,k,o.active,o.p.toArray().map(v=>+v.toFixed(1))])})
    for(let i=out.length;i<14;i++)run.spots['s'+i]=run.spots.s0;return out`),
  ...Array.from({length:14},(_,i)=>near('s'+i,62))
]
const shootAt=(eye,target)=>[{aim:[eye,target]},{tick:70,fire:1,weapon:0}]
export const damageFront=[
  setup,{tick:4},
  // A front south of the plaza: three bolts at the ground floor and the storey above.
  code(`const b=arena.city.towers.find(b=>b.x===28&&b.z===28)??arena.city.towers[0];run.b=b;const z=b.z+b.d*.5;run.spots.f1={eye:[b.x-2,1.7,z+12],target:[b.x-1,2.6,z]};run.spots.f2={eye:[b.x+7,1.7,z+12],target:[b.x+7,6,z]};
    run.spots.a={eye:[b.x-3,1.7,z+4.5],target:[b.x-1,2.4,z]};run.spots.b={eye:[b.x+4,1.7,z+6],target:[b.x+7,5.4,z]};run.spots.c={eye:[b.x+1,1.7,z+10],target:[b.x+1,4,z]};run.spots.d={eye:[b.x-6,1.7,z+3],target:[b.x-1,2.6,z-.6]};return [b.x,b.z,b.w,b.d,b.style,b.residential]`),
  near('a',66),
  code(`lab.aim(run.spots.f1.eye,run.spots.f1.target);return 1`),{tick:80,fire:1,weapon:0},
  code(`arena.cooldowns.fill(0);lab.aim(run.spots.f2.eye,run.spots.f2.target);return 1`),{tick:260,fire:1,weapon:0},
  code('run.clear()'),
  ...['a','b','c','d'].map(k=>({shot:'front-'+k,spot:k,fov:66})),
  // The house opposite or beside it comes down.
  {eval:`(async()=>{
    const {breakTile}=await import('/src/game/structure.js'),{arena,b}=run
    const o=arena.city.towers.filter(t=>t!==b&&t.rows.length<40).sort((p,q)=>Math.hypot(p.x-b.x,p.z-b.z)-Math.hypot(q.x-b.x,q.z-b.z))[0],row=o.rows[1]
    const gone=row.tiles.filter(t=>t.i%4||t.j%4)
    for(const t of gone)breakTile(row,t)
    arena.wound(o,gone,vec(o.x,o.base+6,o.z),'cut')
    run.o=o
    const dx=Math.sign(o.x-b.x),dz=Math.sign(o.z-b.z),along=Math.abs(o.x-b.x)>Math.abs(o.z-b.z)
    const wall=along?[b.x+dx*b.w*.5,b.z]:[b.x,b.z+dz*b.d*.5],n=along?[dx,0]:[0,dz],at=(k,s,y)=>[wall[0]+n[0]*k+n[1]*s,y,wall[1]+n[1]*k+n[0]*s]
    run.spots.e={eye:at(7,-4,1.8),target:at(0,2,3)};run.spots.g={eye:at(5,5,2.2),target:at(0,-3,2.4)};run.spots.h={eye:at(9,0,6),target:at(0,0,5)}
    run.spots.i={eye:[o.x,14,o.z+(along?0:0)],target:at(0,0,2)}
    return [o.x,o.z,o.rows.length,along,run.spots]
  })()`},
  {tick:900},code('run.clear()'),
  ...['e','g','h','i'].map(k=>({shot:'fall-'+k,spot:k,fov:66}))
]

// Trees and lamps that were knocked over, a car under a tank, and a brick front
// with one bolt in it and one with shot in it.
export const damageFell=[
  setup,{aim:[[3.5,1.7,64],[0,1.7,0]]},{tick:30},
  code(`const c=vec(3.5,1,64),t=run.things,pick=k=>arena.objects.filter(o=>o.kind===k&&!o.active).sort((a,b)=>a.p.distanceToSquared(c)-b.p.distanceToSquared(c)).slice(0,3);
    for(const k of ['tree','lamp'])pick(k).forEach((o,i)=>{t[k+i]=o;arena.activate(o);const m=o.mass??o.body?.mass()??4;arena.kick(o,vec(o.p.x>0?-1:1,.1,.35).multiplyScalar(m*7),o.p.clone().add(vec(0,o.s.y*.35,0)))});
    return Object.entries(t).map(([k,o])=>[k,o.mass,!!o.body,o.s.toArray()])`),
  {tick:300},
  code(`run.clear();const t=run.things;for(const k in t){const o=t[k],g=arena.streetHeight(o.p),up=vec(0,1,0).applyQuaternion(o.q),foot=o.p.clone().addScaledVector(up,-o.s.y*.5),top=o.p.clone().addScaledVector(up,o.s.y*.55);
      run.spots[k+'-foot']={eye:[foot.x+2.6,g+1.7,foot.z+2.6],target:[foot.x,g+.4,foot.z]};run.spots[k+'-all']={eye:[o.p.x+5.5,g+1.9,o.p.z+5],target:[o.p.x,o.p.y,o.p.z]};run.spots[k+'-top']={eye:[top.x-3,g+1.7,top.z+3],target:[top.x,top.y,top.z]}}
    return Object.entries(t).map(([k,o])=>[k,o.active,o.p.toArray().map(v=>+v.toFixed(1))])`),
  near('tree0-foot',62),near('tree0-all',66),near('tree1-top',62),near('tree1-foot',62),near('lamp0-all',62),near('lamp0-top',62),near('lamp1-all',62)
]
export const damageWall=[
  setup,{tick:4},
  // The first brick house whose front can be seen from the middle of the street.
  code(`const free=(e,p)=>{const d=p.clone().sub(e),h=arena.physics.ray(e,d.clone().normalize(),d.length()+2);return h&&h.obj.rows&&h.p.distanceTo(p)<2.5};
    const list=arena.city.towers.filter(b=>b.residential&&b.rows.length<16&&Math.hypot(b.x,b.z)<190);let n=0;
    for(const b of list){const z=b.z+b.d*.5,y=b.base+6,e=vec(b.x+2,b.base+1.7,z+11);if(!free(e,vec(b.x+2,y,z)))continue;
      const k='h'+n++;run.spots[k]={eye:e.toArray(),target:[b.x+2,y,z]};run.spots[k+'-l']={eye:[b.x-1.5,b.base+1.7,z+6],target:[b.x+2,y-.6,z]};run.spots[k+'-r']={eye:[b.x+6,b.base+3.2,z+4.6],target:[b.x+2,y-.4,z]};run.spots[k+'-n']={eye:[b.x+2.6,y+.2,z+3.4],target:[b.x+2,y,z]};if(n>1)break}
    return [list.length,n,run.spots]`),
  near('h0-l',66),
  code(`lab.aim(run.spots.h0.eye,run.spots.h0.target);return 1`),{tick:240,fire:1,weapon:0},code('run.clear()'),
  ...['h0','h0-l','h0-r','h0-n'].map(k=>({shot:'hit-'+k,spot:k,fov:66})),
  code(`arena.cooldowns.fill(0);const s=run.spots['h1-l']??run.spots['h0-l'];run.spots.shot=s;lab.aim(s.eye,s.target);return 1`),{tick:1,fire:1,weapon:8},{tick:60,weapon:8},
  code(`arena.cooldowns.fill(0);return 1`),{tick:1,fire:1,weapon:8},{tick:60,weapon:8},code('run.clear()'),
  {shot:'shot-wall',spot:'shot',fov:50},{shot:'shot-near',spot:'h1-n',fov:60}
]

// Two cars that a tank has driven over, and the front of a house whose
// neighbour came down.
export const damageCrush=[
  {eval:tanks},setup,{tick:20},
  code(`run.car('flat','car',901,-1.9,86,.4);run.car('side','cab',904,-1.9,74,1.35)`),{tick:4},
  take(-1.9,100,0),go(5.4,'KeyW',0,-.1),
  code(`run.clear();const t=run.things;for(const k in t){run.view(k+'-a',t[k],[-3.1,1.7,-3.4],[0,-.3,0]);run.view(k+'-b',t[k],[3,1.6,2.9],[0,-.3,0])}
    return Object.entries(t).map(([k,o])=>[k,o.wrecked,+o.damage.toFixed(2),o.s.toArray().map(v=>+v.toFixed(2)),o.p.toArray().map(v=>+v.toFixed(1))])`),
  ...['flat-a','flat-b','side-a','side-b'].map(k=>near(k,58))
]
export const damageBeside=[
  setup,{tick:4},
  {eval:`(async()=>{
    const {breakTile}=await import('/src/game/structure.js'),{arena}=run,all=arena.city.towers
    let best=null
    for(const b of all)for(const o of all){
      if(b===o||o.rows.length>14||b.rows.length<4||Math.hypot(b.x,b.z)>230)continue
      const gx=Math.abs(b.x-o.x)-(b.w+o.w)/2,gz=Math.abs(b.z-o.z)-(b.d+o.d)/2,gap=Math.max(gx,gz)
      if(gap<3||Math.min(gx,gz)>-6)continue
      if(!best||gap<best.gap)best={b,o,gap,along:gx>gz}
    }
    const {b,o}=best,row=o.rows[1],gone=row.tiles.filter(t=>t.i%4||t.j%4)
    run.best=best
    for(const t of gone)breakTile(row,t)
    arena.wound(o,gone,vec(o.x,o.base+6,o.z),'cut')
    return [b.x,b.z,b.rows.length,b.residential,o.x,o.z,o.rows.length,best.gap,best.along]
  })()`},
  {tick:700},
  code(`run.clear();const {b,o,along}=run.best,dx=along?Math.sign(o.x-b.x):0,dz=along?0:Math.sign(o.z-b.z),half=(along?b.w:b.d)*.5;
    const at=(k,s,y)=>vec(b.x+dx*(half+k)+(along?0:s),y,b.z+dz*(half+k)+(along?s:0));
    return [[5,-5,0],[8,5,-2],[10,0,3],[4,7,4]].map(([k,s,t],i)=>{const e=at(k,s,60),h=arena.physics.ray(e,vec(0,-1,0),80);e.y=(h?h.p.y:b.base)+1.7;run.spots['n'+i]={eye:e.toArray(),target:at(0,t,e.y+.6).toArray()};return e.toArray().map(v=>+v.toFixed(1))})`),
  ...[0,1,2,3].map(i=>near('n'+i,66))
]
// The screen of the ambulance: whole, burnt, and without its pane or its shell.
const drop=name=>code(`const u=run.things.a;u.full=u.parts=u.full.filter(a=>a.shape!=='${name}');return u.full.length`)
export const damageScreen=[
  setup,code(`run.stage();run.unit('a','ambulance',224,40,.3);run.view('amb',run.things.a,[-3.4,1.8,-5.4],[0,.3,-1])`),
  near('amb',50),{shot:'amb',spot:'amb',fov:50},
  code(`const u=run.things.a;r.damage(u,u.p.clone(),1e4,vec(0,-1,0));u.body.setLinvel(vec(0,0,0),true);run.clear();return u.full.map(a=>[a.shape,a.mat,a.cabin,a.coverage]).filter(a=>/Cab|Glass|Pane/.test(a[0]))`),
  {shot:'amb-burnt',spot:'amb',fov:50},
  drop('ambulanceCabGlass'),{shot:'amb-noglass',spot:'amb',fov:50},
  drop('ambulanceCabShell'),{shot:'amb-noshell',spot:'amb',fov:50}
]
