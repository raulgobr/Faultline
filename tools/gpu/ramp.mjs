// Life on the apron: `run.ramp` finds a stand that is taken, lets the work go on and puts
// the camera beside the plane, in metres from its middle with the nose to -Z.
const setup=`(()=>{
  const {arena,player}=run,t=arena.airtraffic
  run.spots={}
  // Everything but the airport stands still, so that minutes pass in seconds.
  const go=seconds=>{for(let i=0;i<seconds*60;i++){arena.time+=1/60;t.step(1/60);arena.ramp.step(1/60)}}
  const spot=(name,id,eye,target)=>{
    const s=t.stands.get(id).stand,cos=Math.cos(s.yaw),sin=Math.sin(s.yaw),at=([x,y,z])=>[s.x+x*cos+z*sin,y,s.z-x*sin+z*cos]
    run.spots[name]={eye:at(eye),target:at(target)}
    return run.spots[name]
  }
  // The player stands beside this stand, as long as it takes.
  const visit=(id,seconds)=>{
    const s=t.stands.get(id).stand
    player.eye.set(s.x+3,30,s.z+4)
    go(1)
    const o=arena.ramp.turns.get(id)
    if(o)o.until=t.time+seconds+600
    for(let i=0;i<seconds*60;i++){go(1/60);arena.crowd.step(1/60,player.eye,player)}
    return id+' '+(t.stands.get(id).plane?.type)+' '+t.stands.get(id).state+' '+(o?o.jobs.map(j=>j.kind+':'+j.state).join(' '):'none')
  }
  run.apron={t,go,spot,visit}
  return [...t.stands.values()].map(a=>a.stand.id+' '+a.state+' '+(a.plane?.type??'-')).join(', ')
})()`
const group=(...steps)=>Object.assign([{eval:setup},{tick:2},...steps],{areas:['airfield','airport','concourse']})
// name:eye:target, in the frame of the stand that was visited last.
const places=list=>`${JSON.stringify(list)}.map(a=>{const [n,e,t]=a.split(':');run.apron.spot(n,run.apron.id,e.split(',').map(Number),t.split(',').map(Number));return n})`
const shots=(list,fov=62)=>[{eval:places(list)},...list.map(a=>({shot:a.split(':')[0],spot:a.split(':')[0],fov}))]
const docked=(type,more='true')=>`run.apron.id=[...run.apron.t.stands.values()].find(a=>a.state==='docked'&&a.plane.type==='${type}'&&/^[AB]/.test(a.stand.id)&&${more}).stand.id`
export const ramp=group(
  {eval:`run.apron.visit(${docked('narrow')},40)`},{tick:2},
  ...shots(['over:30,24,-34:0,2,0','low:16,1.8,-22:0,2.6,-4','loader:12.6,1.7,-13.4:5,1.4,-8','crew:13.2,1.7,-4.4:6.4,1.2,-9','bridge:-14,1.8,-24:-3,3.4,-12','under:-6,1.6,-9:4,1.6,3','wide:-34,14,-30:0,2,0','rear:13.4,1.8,13:4,1.8,5','fuel:-17,1.7,-1:-8,1.6,-7'])
)
// Who drives, from three metres away, and the inside of a bridge.
export const rampseats=group(
  {eval:`run.apron.visit(${docked('narrow')},30)`},{tick:2},
  {eval:`(()=>{
    const {arena,player}=run,near=kind=>arena.ramp.fleet.units.filter(u=>u.kind===kind&&u.stand?.id===run.apron.id).sort((a,b)=>a.car.p.distanceTo(player.eye)-b.car.p.distanceTo(player.eye))[0]
    for(const [name,kind,x,y,z] of [['tractor','towtug',-2.3,.75,-1.9],['belt','beltloader',-2.7,.9,-2.5]]){
      const u=near(kind)
      if(!u)continue
      const p=u.car.p.clone().set(x,y,z).applyQuaternion(u.car.q).add(u.car.p),t=u.car.p
      run.spots[name]={eye:[p.x,p.y,p.z],target:[t.x,t.y+.25,t.z]}
    }
    const b=arena.ramp.bridges.get(run.apron.id),r=b.solid.body.p,dx=b.tip.x-r.x,dz=b.tip.z-r.z
    run.spots.inside={eye:[r.x+dx*.1,r.y+1.65,r.z+dz*.1],target:[b.tip.x,b.tip.y+1.2,b.tip.z]}
    return Object.keys(run.spots).join(' ')+' hulls '+b.solid.body.hulls.length
  })()`},...['tractor','belt','inside'].map(shot=>({shot,spot:shot,fov:58}))
)
// A hard blow, two seconds later.
export const rampbreak=group(
  {eval:`run.apron.visit(${docked('narrow')},30)`},{tick:2},
  ...shots(['hang:-22,2.2,-30:-6,4,-18']),
  {eval:`(()=>{const {arena}=run,b=arena.ramp.bridges.get(run.apron.id),mid=b.solid.body.p.clone().lerp(b.tip,.55);for(let i=0;i<3;i++)arena.blast(mid,7);for(let i=0;i<40;i++)run.apron.go(1/60);return 'broken '+!!b.broken+' health '+b.solid.health.toFixed(1)})()`},{tick:70},
  ...shots(['fallen:-22,2.2,-30:-6,2,-18'])
)
// The plane of that stand goes: everybody packs up, the tug pushes, a marshaller waves.
export const ramppush=group(
  {eval:`run.apron.visit(${docked('narrow')},20)`},
  {eval:`(()=>{const {t,id}=run.apron,o=run.arena.ramp.turns.get(id),spot=t.stands.get(id),{plane}=spot
    o.until=t.time
    let n=0
    while(plane.busy!==false&&n++<60*120||o.tug.state!=='hitched'&&n<60*120)run.apron.go(1/60)
    const waited=n/60
    t.push(spot)
    for(let i=0;i<60*9;i++){run.apron.go(1/60);run.arena.crowd.step(1/60,run.player.eye,run.player)}
    return waited.toFixed(0)+' s, '+plane.state+' pushed '+plane.pushed?.toFixed(1)+' tug '+o.tug.state
  })()`},{tick:2},
  ...shots(['pushed:17,3.2,-24:0,2,-8','tug:-9,1.5,-12:0,1.4,-3','wands:-7.6,1.9,-16.5:-2.6,1.3,-22.6'])
)
// A wide-body at its stand.
export const rampwide=group(
  {eval:`run.apron.visit(${docked('wide')},45)`},{tick:2},
  ...shots(['wideover:44,26,-46:2,2,0','widehigh:17,1.8,-26:4,2.4,-17','widedoor:-18,7,-34:-2,4,-22','widerear:22,2,24:4,2.6,14'])
)
// In metres of the world.
const world=(list,fov=62)=>[{eval:`${JSON.stringify(list)}.map(a=>{const [n,e,t]=a.split(':');run.spots[n]={eye:e.split(',').map(Number),target:t.split(',').map(Number)};return n})`},
  ...list.map(a=>({shot:a.split(':')[0],spot:a.split(':')[0],fov}))]
const live=`const step=()=>{run.apron.go(1/60);run.arena.crowd.step(1/60,run.player.eye,run.player)}`
// The fire brigade on its way to a wreck, and at work.
export const rampfire=group(
  {eval:`(()=>{${live};const {arena,player}=run,{ramp}=arena;player.eye.set(-70,3,660);for(let i=0;i<60;i++)step()
    const at=player.eye.clone().set(-40,1.2,772),fires=arena.fx.fires
    for(const [x,z,r] of [[0,0,3.4],[6,-3,2.4],[-5,4,2.2]])fires.push({p:at.clone().set(at.x+x,1.2,at.z+z),r,life:420,obj:null,smoke:0,phase:x})
    ramp.event('planeCrash',at,12,null,null)
    for(let i=0;i<60*4;i++)step()
    return ramp.brigade.trucks.map(t=>t.state+' '+t.unit.car.p.x.toFixed(0)+','+t.unit.car.p.z.toFixed(0)).join(' ')})()`},{tick:2},
  ...world(['firerace:-118,1.9,655:-97,2,628']),
  {eval:`(()=>{${live};const b=run.arena.ramp.brigade;let n=0;while(!b.trucks.every(t=>t.state==='fight')&&n++<60*60)step();for(let i=0;i<60*4;i++)step()
    return b.trucks.map(t=>t.state+' '+t.unit.car.p.x.toFixed(0)+','+t.unit.car.p.z.toFixed(0)).join(' ')+' jets '+b.jets.length+' fires '+b.fires.map(f=>f.life.toFixed(0)).join()})()`},{tick:3},
  ...world(['firefoam:-66,2.4,757:-41,2.6,762','firenear:-17,2,752:-44,2.8,764'])
)
// The buses at the stands without a bridge.
export const rampbus=group(
  {eval:`(()=>{${live};const {arena,player}=run;player.eye.set(946,3,745);for(let i=0;i<60*52;i++)step()
    return arena.ramp.errands.buses.map(b=>b.state+' '+b.unit.car.p.x.toFixed(0)+','+b.unit.car.p.z.toFixed(0)).join(' ')+' people '+arena.ramp.errands.people.length})()`},{tick:2},
  ...world(['busstop:948,1.8,706:950,1.8,722','buswide:972,9,744:934,1,722'])
)
// Who waits beside the control tower, and the police on the road before the taxiway.
export const rampyard=group(
  {eval:`(()=>{${live};run.player.eye.set(-40,3,650);for(let i=0;i<60*2;i++)step();return run.arena.ramp.errands.parked.map(u=>u.kind+' '+u.car.p.x.toFixed(0)).join(', ')})()`},{tick:2},
  ...world(['parked:-58,2.4,646:-38,1.6,631']),
  {eval:`(()=>{${live};const {player}=run,{errands}=run.arena.ramp;player.eye.set(700,3,800);let n=0;do step();while(!(errands.police?.car.p.z>915&&errands.police.car.p.x<800)&&n++<60*200)
    const {p}=errands.police.car;player.eye.copy(p).setY(3);run.spots.patrol={eye:[p.x-15,2.6,p.z+11],target:[p.x+5,1.6,p.z-9]}
    return 'police '+p.x.toFixed(0)+','+p.z.toFixed(0)})()`},{tick:2},{shot:'patrol',spot:'patrol',fov:62}
)
// The yellow car in front of a plane that has landed.
export const rampguide=group(
  {eval:`(()=>{${live};const {arena,player}=run,{errands}=arena.ramp;player.eye.set(600,3,800);let n=0;while(!(errands.guide?.sent&&errands.guide.plane.p.z<912)&&n++<60*240)step()
    const g=errands.guide,p=g?.unit.car.p??player.eye;run.at=[p.x,p.z]
    run.spots.guide={eye:[p.x-9,1.9,p.z-15],target:[p.x+1,2.4,p.z+8]}
    return (n/60).toFixed(0)+' s '+(g?g.plane.type+' '+g.plane.stand.id+' '+p.x.toFixed(0)+','+p.z.toFixed(0):'none')})()`},{tick:2},{shot:'guide',spot:'guide',fov:62}
)
