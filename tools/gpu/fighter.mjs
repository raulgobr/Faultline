// Jets and missiles that the lab itself places and moves, in the way the
// simulation does. Nothing here runs arena.step().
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
const place=JSON.stringify(at)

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
  wing(`(run.pass.load=6.5,run.pass.climb=62,run.pass.bank=.9,run.pass.stick={pitch:.9,roll:.2},wing.fly(.6))`),
  still('pass-break',[4.5,1.86,82],[0,120,-90],72),
  // Two missiles on their way to the camera.
  wing(`(wing.clear(),run.pass=wing.jet([-230,190,-520],[.36,-.12,.93],{burner:.7,speed:150}),
    wing.fly(1.6,i=>{if(i===12||i===50)wing.launch(run.pass,[4,2,82])}))`),
  still('launch-street',[4.5,1.86,82],[-110,110,-200],72),
  wing('wing.fly(.9)'),still('launch-late',[4.5,1.86,82],[-70,80,-120],72),
  // Close to a missile in flight.
  wing(`(wing.clear(),run.dart=wing.launch(wing.jet([200,130,220],[0,0,-1]),[200,130,-900]),wing.fly(1))`),
  {eval:`(()=>{const p=run.dart.p;run.spots={dart:{eye:[p.x+3.4,p.y+.9,p.z-3.2],target:[p.x,p.y,p.z+.6]}};return p.toArray()})()`},
  {shot:'missile',spot:'dart',fov:50},
  wing(`(wing.clear(),wing.jet([-160,150,-900],[.2,0,.98],{burner:1}),wing.jet([-110,160,-960],[.2,0,.98],{burner:1}),wing.fly(.5))`),
  still('jet-far',[4.5,60,82],[-100,130,-700],72)
]
