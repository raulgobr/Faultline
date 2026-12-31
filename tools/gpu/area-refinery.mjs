// Cinder Point, the refinery: from the streets, among the columns, from the air,
// and a fire that runs through the tank farm.
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
// The systems of the city hear what it emits, as in main.js. Without them the
// structures would be missing, so they are painted onto the ground.
const live={eval:`import('/src/game/systems.js').then(async s=>{
  const {arena,player}=run,say=arena.emit
  s.createSystems(arena,player)
  arena.emit=(...a)=>{say(...a);s.hearSystems(arena,...a)}
  if(!arena.structures){
    const {placed,rot,vec}=await import('/src/game/common.js')
    for(const d of arena.city.structures)for(const m of d.members)arena.city.fixed.push(...placed(m.parts,vec(d.x,0,d.z),rot(0,d.yaw||0)))
  }
  // The painted skyline of the old shore stands here until the land strand moves it.
  const {city}=arena,away=a=>a.sector===undefined||a.p.x>-455||Math.abs(a.p.z)>640
  city.fixed=city.fixed.filter(away)
  return Object.keys(arena).filter(k=>arena.systems.some(o=>o.name===k))
})`}
const group=steps=>Object.assign([live,{tick:4},...steps],{areas:['refinery']})

export const refinery=group([
  still('ref-over',[-420,150,95],[-640,0,340],62),
  still('ref-farm',[-478,62,545],[-600,4,410],62),
  still('ref-ring',[-503,2,344],[-610,17,262],68),
  still('ref-columns',[-640,1.95,243],[-612,24,226],74),
  still('ref-gas',[-676,2,398],[-742,12,400],70),
  still('ref-gate',[-674,2,262],[-735,8,215],70)
])
export const refineryNear=group([
  still('ref-bund',[-606,2,345],[-634,7,368],70),
  still('ref-stairs',[-608.6,2,396],[-634,8,417],66),
  still('ref-cracker',[-583,2,268],[-556,20,290],74),
  still('ref-jetty',[-470,3,226],[-430,5,256],70),
  still('ref-lorries',[-690,2,302],[-714,3,290],66),
  still('ref-flare',[-500,2,498],[-481,34,528],76),
  still('ref-rail',[-694,2,470],[-724,4,479],66)
])

// One plate of a tank is broken. What the tank farm looks like after 2, 6, 15
// and 32 seconds, from the air and from the street.
const hole={eval:`(()=>{const v=run.arena.refinery.vessels.find(v=>v.s.name==='Tank 22'),m=v.shell.find(m=>m.id==='wall6')
  return run.arena.structures.strike(m,1e4,m.p.clone(),vec(1,0,0))})()`}
const air=n=>still('ref-chain-air-'+n,[-652,64,566],[-580,10,420],64),street=n=>still('ref-chain-street-'+n,[-503.5,2.2,330],[-545,12,400],72)
export const refineryChain=group([
  {aim:[[-503.5,2.2,330],[-545,12,400]]},hole,
  {tick:128},air(2),street(2),{tick:232},air(6),street(6),{tick:540},air(15),street(15),{tick:1020},air(32),street(32),{tick:1500},air(57)
])
export const refineryNight=group([
  {tick:150},
  still('ref-night-island',[-226,14,236],[-481,40,500],50),
  still('ref-night-road',[-503,2,300],[-600,22,250],70),
  still('ref-night-air',[-430,90,560],[-610,6,330],62)
])
