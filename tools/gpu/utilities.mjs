// Streets that react: a broken hydrant, a crater that fills from the main, a gas
// flame, a row of manhole covers, and a quarter without electricity. The last
// group is for --look=night.
const live=`import('/src/game/systems.js').then(async s=>{
  const {arena,player}=run,say=arena.emit
  if(!arena.systems){
    s.createSystems(arena,player)
    arena.emit=(...a)=>{say(...a);s.hearSystems(arena,...a)}
  }
  player.arrival=0
  run.spots={}
  const u=arena.utilities,put=(name,p,eye,target)=>run.spots[name]={eye:[p.x+eye[0],eye[1],p.z+eye[2]],target:[p.x+target[0],target[1],p.z+target[2]]}
  Object.assign(run,{u,put})
  CODE
})`
const setup=code=>({eval:live.replace('CODE',code)})
const step=code=>({eval:`(()=>{const {arena,u,put}=run;${code}})()`})
const film=(name,spot,fov=62,extra={})=>({shot:name,spot,fov,...extra})
// The hydrant next to a point, and views of it from the street and the pavement.
const hydrant=(x,z)=>`const o=arena.objects.filter(o=>o.kind==='hydrant').sort((a,b)=>Math.hypot(a.p.x-(${x}),a.p.z-(${z}))-Math.hypot(b.p.x-(${x}),b.p.z-(${z})))[0],p=o.p.clone();run.o=o
  const sx=Math.sign(Math.round(p.x/56)*56-p.x),sz=Math.sign(Math.round(p.z/56)*56-p.z),alongZ=Math.abs(p.x-Math.round(p.x/56)*56)<Math.abs(p.z-Math.round(p.z/56)*56)
  const way=(a,b)=>alongZ?[sx*a,0,b*-sz]:[b*-sx,0,sz*a],see=(name,a,y,b,c,h,d)=>{const e=way(a,b),t=way(c,d);put(name,p,[e[0],y,e[2]],[t[0],h,t[2]])}
  see('street',9,1.7,17,0,5,0);see('close',3.4,1.6,5.5,0,1.6,0);see('gutter',3.1,1.5,15,.4,.2,5);see('high',9,13,24,0,3,2)`
export const hydrants=[
  setup(`${hydrant(28,40)};return p.toArray()`),{tick:4},
  step(`arena.activate(run.o);return u.jets.length`),{tick:45},film('jet-0.7','street'),
  {tick:560},film('jet-10','street'),film('jet-close','close'),film('jet-gutter','gutter'),film('jet-high','high',50),
  step(`const j=u.jets[0],c=arena.cars.find(c=>c.kind==='car'&&!c.active);arena.activate(c);c.body.setTranslation({x:j.p.x+.2,y:1,z:j.p.z+.5},true);c.body.setLinvel({x:0,y:0,z:0},true);return 1`),
  {tick:200},film('jet-car','close',70)
]
export const mains=[
  setup(`const p={x:-54,z:30};put('rim',p,[-9,3.4,12],[1,-1,0]);put('over',p,[14,16,22],[1,-1,0]);
    const b=arena.craters.hit(vec(p.x,0,p.z),24);arena.excavate(b,vec(p.x,0,p.z));return u.pools.length`),
  {tick:150},film('main-2','rim'),{tick:900},film('main-17','rim'),film('main-17-over','over',50),{tick:2700},film('main-60','rim'),film('main-60-over','over',50)
]
const line=`const p={x:-1.8,z:-150};put('flame',p,[6,1.7,12],[0,3.4,0]);put('wide',p,[7,2,-30],[0,3,20]);put('row',p,[24,20,-26],[0,1,26]);put('back',p,[-7,2,64],[0,3,10])`
export const gaslines=[
  setup(`${line};u.random=u.gas.random=u.water.random=(()=>{let n=9;return()=>(n=n*16807%2147483647)/2147483647})();u.gas.random=u.random;
    run.leak=u.gas.open(u.net.near('gas',0,-150,6),{spark:2.2,runs:false});return !!run.leak`),
  {tick:70},film('gas-hiss','flame'),{tick:66},film('gas-burst','flame'),{tick:150},film('gas-flame','flame'),film('gas-wide','wide'),
  step(`run.leak.runs=true;const c=u.gas.run(run.leak);const z=c.shafts[0].z;put('row',{x:-1.8,z},[22,15,z>-150?-20:20],[0,1,z>-150?22:-22]);put('wide',{x:-1.8,z},[6.5,2,z>-150?-24:24],[0,3,z>-150?22:-22]);return c.shafts.length`),
  {tick:82},film('row-1','wide',66),{tick:36},film('row-2','wide',66),film('row-2-high','row',58),{tick:40},film('row-3','wide',66),film('row-3-high','row',58),{tick:70},film('row-5','wide',66),film('row-5-high','row',58)
]
export const blackouts=[
  setup(`run.spots.high={eye:[120,150,250],target:[10,10,0]};run.spots.street={eye:[3.2,1.75,110],target:[-6,7,0]};run.spots.box={eye:[0,0,0],target:[0,0,0]};
    const c=arena.objects.filter(o=>o.kind==='cabinet').sort((a,b)=>Math.hypot(a.p.x-28,a.p.z-28)-Math.hypot(b.p.x-28,b.p.z-28))[0];run.c=c;
    const m={x:Math.round(c.p.x/56)*56,z:Math.round(c.p.z/56)*56};put('box',c.p,[Math.sign(m.x-c.p.x)*6,1.7,Math.sign(m.z-c.p.z)*6],[0,1.4,0]);return c.p.toArray()`),
  {tick:4},film('lit-high','high',58),film('lit-street','street',66),
  step(`arena.activate(run.c);return arena.power.revision`),{tick:4},film('arc','box',66),{tick:30},film('one-block','high',58),
  step(`const s=arena.power.sources.find(s=>s.kind==='substation');arena.power.cut(0,0,170);return !!s`),{tick:30},film('dark-high','high',58),film('dark-street','street',66)
]
