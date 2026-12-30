// Six stars with the real simulation: the F-16s run in, fire, pass, and one of
// them is shot down. The cameras are found at run time.
const setup=`(()=>{
  const {arena,player}=run,r=arena.response,round=v=>v.toArray().map(x=>+x.toFixed(2))
  player.arrival=0
  Object.assign(r,{level:6,points:1800})
  r.rng=(s=>()=>((s=s*48271%2147483647)/2147483647))(7)
  run.look=(name,target,eye=player.eye,off=[0,0,0])=>{
    const e=eye.clone().add(vec(...off))
    ;(run.spots??={})[name]={eye:round(e),target:round(target)}
    return round(e)
  }
  run.until=(ready,most=2400)=>{
    for(let i=0;i<most;i++){
      lab.tick(1)
      r.seenAt=arena.time
      player.velocity?.set(0,0,0)
      if(ready())return +arena.time.toFixed(2)
    }
    return 'never'
  }
  run.jets=()=>r.units.filter(u=>u.kind==='fighter')
  return arena.city.towers.length
})()`
const step=code=>({eval:`(()=>{const {arena,player}=run,r=arena.response,m=()=>r.missiles;${code}})()`})
const near=(spot,fov=60)=>({shot:'strike-'+spot,spot,fov})
export const strike=[
  {aim:[[3.5,1.7,64],[0,40,-200]]},
  {eval:setup},
  step(`const at=run.until(()=>run.jets().some(u=>u.p.distanceTo(player.eye)<520));run.look('run-in',run.jets()[0].p);return at`),
  near('run-in',40),
  step(`const at=run.until(()=>m().some(a=>a.age>.7));const a=m()[0];if(a){run.look('missile',a.p);run.look('missile-side',a.p,a.p,[14,3,9])}return at`),
  near('missile',34),near('missile-side',50),
  step(`const at=run.until(()=>run.jets().some(u=>u.passes&&u.phase==='break'));const u=run.jets().find(u=>u.passes);run.look('pass',u.p);run.look('pass-side',u.p,u.p,[22,-3,14]);return at`),
  near('pass',60),near('pass-side',50),
  step(`const n=m().length,at=run.until(()=>m().length<n||!n,240);run.look('impact',vec(player.eye.x,12,player.eye.z-20),player.eye,[9,16,34]);return at`),
  near('impact',70),
  step(`let u;const at=run.until(()=>(u=run.jets().find(u=>u.phase==='run'&&u.passes&&u.p.distanceTo(player.eye)<430)));
    r.damage(u,u.p.clone(),80,vec(0,1,0));run.down=u;for(let i=0;i<55;i++)lab.tick(1);
    run.look('falling',u.p);run.look('falling-side',u.p,u.p,[26,4,12]);return at`),
  near('falling',42),near('falling-side',55),
  step(`const u=run.down,at=run.until(()=>u.wrecked,900);for(let i=0;i<12;i++)lab.tick(1);run.look('crash',u.p,u.p,[38,22,38]);return [at,u.p.toArray().map(Math.round)]`),
  near('crash',60),
  // The next one comes down on the avenue.
  step(`const u=run.down=r.deploy('fighter',r.lastKnown);u.p.set(2,40,150);u.v.set(0,-30,-150);r.damage(u,u.p.clone(),80,vec(0,1,0));
    const at=run.until(()=>u.wrecked,300);for(let i=0;i<9;i++)lab.tick(1);run.look('street',u.p,u.p,[-3,9,34]);return [at,u.p.toArray().map(Math.round)]`),
  near('street',62),
  step(`for(let i=0;i<420;i++)lab.tick(1);const u=run.down;run.look('wreck',u.p,u.p,[7,3.4,7.5]);run.look('field',u.p.clone().add(vec(0,0,-34)),u.p,[1,7,13]);
    const bits=arena.objects.filter(o=>o.wreckOf===u);const b=bits.sort((a,b)=>b.mass-a.mass)[0];if(b)run.look('piece',b.p,b.p,[3.4,2.2,3.6]);
    return bits.map(o=>o.p.toArray().map(Math.round))`),
  near('wreck',50),near('field',60),near('piece',50)
]
