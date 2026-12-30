// Jets and missiles that the lab itself places and moves, in the way the
// simulation does. Only the wreck at the end runs arena.step().
const still=(shot,eye,target,fov=50,extra={})=>({shot,eye,target,fov,...extra})
const at=[224,120,40]
const from=(name,x,y,z,fov=44,aim=[0,0,0])=>still(name,[at[0]+x,at[1]+y,at[2]+z],at.map((v,k)=>v+aim[k]),fov)

const setup=`(async()=>{
  const {buildUnit,updateUnit}=await import('/src/game/fleet.js')
  const {RAILS,buildMissile,poseMissile}=await import('/src/game/fighter-model.js'),{rot}=await import('/src/game/common.js')
  const {arena,fx}=run,dt=1/60,units=arena.response.units
  arena.response.missiles=[]
  const wing=run.wing={
    clear(){
      arena.objects=arena.objects.filter(o=>o.kind!=='fighter')
      units.length=arena.response.missiles.length=0
      for(let i=0;i<720;i++)fx.step(dt,arena)
    },
    jet(p,dir,{bank=0,speed=170,...extra}={}){
      const u=buildUnit('fighter'),d=vec(...dir).normalize()
      Object.assign(u,{hp:300,maxHp:300,military:true,active:false,p:vec(...p),v:d.clone().multiplyScalar(speed),speed,
        q:rot(),viewDistance:20,burner:0,stores:4,load:1,stick:{pitch:0,roll:0}},extra)
      wing.head(u,d,bank)
      units.push(u);arena.objects.push(u)
      updateUnit(u,1,0)
      return u
    },
    head(o,d,bank=0){
      o.q.copy(rot(Math.asin(d.y),Math.atan2(-d.x,-d.z),-bank))
      o.bank=bank
    },
    launch(u,target){
      const m=buildMissile(),dir=u.v.clone().normalize()
      m.p=RAILS[4-u.stores--].clone().applyQuaternion(u.q).add(u.p)
      Object.assign(m,{q:u.q.clone(),v:u.v.clone(),age:0,burning:true,homing:true,target:vec(...target)})
      arena.response.missiles.push(m)
      arena.emit('missileLaunch',m.p,1,dir,m)
      return m
    },
    fly(seconds,each){
      for(let i=0;i<Math.round(seconds*60);i++){
        each?.(i)
        for(const u of units){
          if(u.climb)u.v.add(vec(0,1,0).applyQuaternion(u.q).multiplyScalar(u.climb*dt)).setLength(u.speed)
          wing.head(u,u.v.clone().normalize(),u.bank)
          u.p.addScaledVector(u.v,dt)
          u.viewDistance=u.p.distanceTo(run.camera.eye)
          updateUnit(u,dt,fx.time)
        }
        for(const m of arena.response.missiles){
          m.age+=dt
          m.burning=m.age<2.5
          const speed=Math.min(250,m.v.length()+90*dt),way=m.target.clone().sub(m.p).normalize()
          m.v.normalize().lerp(way,Math.min(1,dt*(m.age<.3?0:2.6))).setLength(speed)
          wing.head(m,m.v.clone().normalize())
          m.p.addScaledVector(m.v,dt)
          poseMissile(m)
        }
        fx.step(dt,arena)
      }
      return [units.map(u=>u.p.toArray().map(Math.round)),arena.response.missiles.map(m=>m.p.toArray().map(Math.round))]
    }
  }
  return units.length
})()`
const wing=code=>({eval:`(()=>{const {wing}=run;return ${code}})()`})
const place=JSON.stringify(at),stage=[[3,66,96],[0,140,-120]]
// A camera beside the thing that `who` names, wherever it has got to.
const beside=(shot,who,eye,aim,fov)=>[
  {eval:`(()=>{const p=${who}.p.toArray(),off=d=>p.map((v,k)=>v+d[k]);
    (run.spots??={})['${shot}']={eye:off([${eye}]),target:off([${aim}])};return p.map(Math.round)})()`},
  {shot,spot:shot,fov}
]

export const fighter=[
  {tick:2},{eval:setup},
  wing(`wing.jet(${place},[0,0,-1]).kind`),
  from('jet-side',25,1.5,0),from('jet-front',5,1,-24),from('jet-below',0,-25,.01),from('jet-above',-14,15,-15),
  from('jet-quarter',-11,-4,-15,50),from('jet-tail',8,3,17,46),from('jet-cockpit',5.5,2.4,-9,40,[0,.4,-3]),
  wing(`(wing.clear(),wing.jet(${place},[0,0,-1],{burner:1,stores:2,load:6.5,stick:{pitch:.8,roll:.5},bank:.5}),wing.fly(.5,()=>0))`),
  still('jet-burner',[232,117,-22],[224,119,-46],60),
  // A low pass over the avenue, as the player on the street sees it.
  wing(`(wing.clear(),run.pass=wing.jet([-60,118,330],[.08,0,-1],{burner:1,bank:.25,load:1.4}),wing.fly(1.7))`),
  still('pass-street',[4.5,1.86,82],[-28,110,20],72),
  // The turn away with vapour on the wings, from a roof and from beside it.
  wing(`(wing.clear(),run.pass=wing.jet([-46,128,170],[-.04,.05,-1],{burner:1,load:1.2}),wing.fly(.9),
    Object.assign(run.pass,{load:6.6,climb:64,bank:.95,stick:{pitch:.9,roll:.2}}),wing.fly(.6))`),
  still('break-roof',[3,66,96],[-30,150,-80],72),
  ...beside('break-near','run.pass',[38,12,30],[0,0,6],58),
  // Two missiles on their way down the avenue, then a hit jet.
  wing(`(wing.clear(),run.pass=wing.jet([6,205,-690],[-.01,-.05,1],{burner:.7,speed:150}),
    wing.fly(1.2,i=>{if(i===6||i===42)wing.launch(run.pass,[4,6,40])}))`),
  still('launch-street',[4.5,1.86,82],[4,115,-300],62),
  wing('wing.fly(.7)'),still('launch-late',[4.5,1.86,82],[4,95,-200],62),
  wing(`(run.pass.failing=true,run.pass.burner=0,run.pass.climb=-9,run.pass.bank=.5,wing.fly(1.3))`),
  still('failing',[4.5,1.86,82],[4,120,-100],72),
  ...beside('failing-near','run.pass',[26,4,-18],[0,0,-12],60),
  // Close to a missile in flight.
  wing(`(wing.clear(),run.dart=wing.launch(wing.jet([200,130,220],[0,0,-1]),[200,130,-900]),wing.fly(1))`),
  ...beside('missile','run.dart',[3.4,.9,-3.2],[0,0,.6],50),
  ...beside('missile-line','run.dart',[22,4,-6],[0,0,14],62),
  // As far away as they come from, and halfway.
  wing(`(wing.clear(),wing.jet([-5,215,-1090],[0,0,1],{burner:.35}),wing.jet([12,205,-520],[0,0,1],{burner:1}),wing.fly(.4))`),
  still('jet-far',[4.5,1.86,82],[4,115,-500],40),
  // What the whole attack costs: the same view with and without it.
  wing('wing.clear()'),still('cost-none',...stage,72),
  wing(`(run.pair=[[-34,150,120],[30,164,160]].map(p=>wing.jet(p,[-.02,.02,-1],{burner:1,load:6,speed:150})),
    wing.fly(2.2,i=>{if(i===20||i===50)for(const u of run.pair)wing.launch(u,[u.p.x*.3,20,-560])}))`),
  still('cost-all',...stage,72),
  // What is left after a crash, thrown about and settled by the physics on the
  // open waterfront.
  {eval:`(async()=>{
    const {buildUnit}=await import('/src/game/fleet.js'),{wreckFighter}=await import('/src/game/fighter-wreck.js'),{rot}=await import('/src/game/common.js')
    const {arena,wing}=run,u=buildUnit('fighter'),p=vec(224,2.4,40),q=rot(-.06,.9,.05),{pieces,...rest}=wreckFighter(u)
    wing.clear()
    for(const car of arena.cars.filter(c=>Math.hypot(c.p.x-p.x,c.p.z-p.z)<40))arena.remove(car)
    const loose={kind:'panel',active:true,rubble:true}
    arena.addRubble({...loose,...rest,p,q,mass:u.mass-2},vec(0,0,0),false)
    for(const a of pieces){
      const off=a.p.clone().applyQuaternion(q),way=off.clone().setLength(3.5).add(vec(0,3,0))
      arena.addRubble({...loose,...a,p:off.add(p),q:q.clone().multiply(a.q)},way)
    }
    return pieces.length
  })()`},{tick:240},
  ...[['street',-9,1.8,-9],['open',-1,2.2,-10],['above',9,9,-7],['back',8,2,9]].map(([name,x,y,z])=>
    still('wreck-'+name,[224+x,y,40+z],[224,.8,40],58))
]
