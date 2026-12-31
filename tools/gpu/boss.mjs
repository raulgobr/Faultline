// Goliath from three sides, on its way out of the harbour, in a street, in a fight at
// dusk and in its fall. See run.mjs. The lab knows nothing of the systems, so every
// scene makes its own machine and follows it with the camera.
const make=(x,z,yaw,more='')=>({eval:`(async()=>{
  const {createBoss}=await import('/src/game/boss.js'),{hearSystems}=await import('/src/game/systems.js')
  const {bossEffects}=await import('/src/game/effects-boss.js')
  const walk=await import('/src/game/boss-walk.js'),{vec}=await import('/src/game/common.js')
  const {arena,player,fx}=run,boss=createBoss(arena,player),emit=arena.emit
  arena.boss=boss;arena.systems=[boss];arena.listeners=[boss]
  arena.emit=(...a)=>{emit(...a);if(arena.listeners)hearSystems(arena,...a)}
  arena.response.reinforcements=()=>{}
  arena.rules={stars:7}
  boss.summon()
  boss.state='hunt'
  walk.standAt(boss,${x},${z},${yaw})
  boss.planAt=0;boss.route.node=-1
  run.boss=boss
  run.film=(name,x,y,z,tx=0,ty=0,tz=0)=>{
    const {hull}=boss.model,c=Math.cos(boss.walk.yaw),s=Math.sin(boss.walk.yaw)
    const p=(a,b,d)=>[hull.p.x+a*c+d*s,b,hull.p.z-a*s+d*c]
    ;(run.spots??={})[name]={eye:p(x,y,z),target:p(tx,ty,tz)}
  }
  boss.live(1/60);arena.physics.step()
  ${more}
})()`})
const still='boss.guns.mainAt=boss.guns.salvoAt=boss.guns.burstAt=Infinity;boss.stampAt=Infinity;'
const at=(name,...a)=>`run.film('${name}',${a.join(',')});`
const film=(name,fov=50,more={})=>({shot:name,spot:name,fov,...more})
const see=code=>({eval:`(()=>{const {boss,arena,player}=run;${code}})()`})

// On the crossing of two streets, from three sides and from close by.
export const boss=[
  make(0,56,0,still+'player.eye.set(4,1.7,-20);'),
  see(at('front',2,2.6,-37,0,10.5,0)+at('side',42,8,4,0,10,0)+at('rear',-4,17,40,0,10,0)+
    at('hull',14,17,-17,0,13,-2)+at('leg',25,4,-2,7,7,-8)+at('top',13,34,20,0,14,0)),
  film('front'),film('side'),film('rear'),film('hull',46),film('leg',46),film('top',46)
]
// What somebody sees who walks between its feet.
export const bossClose=[
  make(0,56,0,still+'player.eye.set(4,1.7,-20);'),
  see(at('foot',12.5,1.75,-14.5,7.6,.9,-8.4)+at('knee',15,2.4,-16,7.5,9.5,-7.5)+at('belly',3.4,1.7,-8.5,.4,11,1.5)+
    at('bow',4.5,1.75,-19,.3,13,-6)+at('flank',17,1.75,3,2,13.4,1)+at('neck',7,12.5,-17,.6,13.4,-9)),
  film('foot',50),film('knee',42),film('belly',72),film('bow',46),film('flank',44),film('neck',46),
  film('bow',46,{look:'night',shot:'bow-night'}),film('foot',50,{look:'storm',shot:'foot-storm'})
]
const until=(done,most=600)=>`for(let i=0;i<${most}&&!(${done});i++)lab.tick(1);`
// As somebody on the pavement sees it, on its way through a street.
export const bossStreet=[
  make(0,112,0,'boss.guns.mainAt=boss.guns.salvoAt=boss.guns.burstAt=Infinity;player.eye.set(6,1.7,-120);'),
  see(until('boss.walk.way>22')+at('street',3,1.7,-40,0,11,0)+at('beside',-5,1.7,-19,1,12,0)+at('roof',34,30,-46,0,8,0)),
  film('street',55),film('beside',74),film('roof',52)
]
// Out of the harbour and over the quay wall.
export const bossWater=[
  make(0,112,0,'boss.withdraw(0);player.eye.set(4,1.7,8);boss.summon();'),
  see(until('arena.time-boss.bornAt>4.2')+at('rising',20,5,-46,0,5,0)),film('rising',52),
  see(until('boss.model.legs.some(l=>l.ground.y>1.5&&boss.state==="hunt")',1500)+at('quay',38,7,-30,0,6,0)),film('quay',52)
]
// In front of it on the middle of its street, whichever way it is turning.
const along=(name,x,y,z,tx,ty,tz)=>`{const {z}=boss.walk.at;run.spots.${name}={eye:[${x},${y},z+${z}],target:[${tx},${ty},z+${tz}]}};`
// The great gun, the rockets and the light at dusk.
export const bossFight=[
  make(0,62,0,'player.eye.set(3,1.7,-46);boss.guns.mainAt=0;boss.guns.salvoAt=boss.guns.burstAt=Infinity;boss.stampAt=Infinity;'),
  see(until('boss.guns.charge>.9')+at('charge',4,2.2,-44,0,12.5,0)+at('vents',-15,17,-24,0,14,2)),
  film('charge',52,{look:'gold'}),film('charge',52,{look:'night',shot:'night'}),film('vents',50,{look:'gold'}),
  see(until('boss.guns.shots')+'lab.tick(3);'+along('fire',-4,4,-36,0,12,-8)),film('fire',62,{look:'gold'}),
  see('boss.guns.salvoAt=0;'+until('!boss.guns.rockets&&boss.guns.salvoAt>arena.time+4')+along('rockets',4,4,-42,0,19,-6)),film('rockets',62,{look:'gold'})
]
export const bossFall=[
  make(0,62,0,still+'player.eye.set(3,1.7,-60);'),
  see(`lab.tick(30);boss.hp=1;arena.response.damage(boss.model.hull,boss.model.hull.p.clone(),200,vec(0,0,1));`+until('boss.fall.tipped')+
    'run.film("sink",4,6,-44,0,8,0);'),film('sink',54),
  see('lab.tick(75);const h=boss.model.hull.p;run.spots.topple={eye:[2,8,12],target:[h.x,7,h.z]};run.spots.burst=run.spots.after={eye:[-2,12,4],target:[h.x,5,h.z]}'),film('topple',56),
  see(until('boss.fall?.burst')+'lab.tick(9)'),film('burst',56),
  {tick:420},film('after',56)
]
