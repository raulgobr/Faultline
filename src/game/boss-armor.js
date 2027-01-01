import {vec,clamp,UP} from './common.js'

// Where Goliath can be hurt. Its plates are thick: the rounds of a machine gun hardly
// count, explosions do, and what weighs tonnes does most of all. The knees can be shot
// off one by one, and while the great gun winds up the radiators stand open.
export const TOUGH=14000,KNEE=1500
const LIGHT=60,HEAVY=200          // damage of one hit as the weapons hand it out
const MOST=1500                   // of a single hit, whatever it was
export const STORE=2400           // what it can lose at once
const RATE=1500                   // and how fast that comes back
const VENT={light:1,blast:2.5,heavy:3,reach:3.1,near:4.6}
const JOINT={light:.3,blast:.95,heavy:2.2,reach:2.2,near:3.5}
const SHUT=.5                     // the armour on the back of a closed radiator
const LAME=[900,1400,900,900]     // what the loss of a knee costs the whole machine
const GUNNER=1.6                  // tanks and aircraft of the player were built for this
const TIP=.12                     // seconds between two rewards for hits
const OPEN=.45

const at=vec(),gap=vec()
const grille=vec(.1,0,-2.4)
export const ventAt=(wing,out)=>out.copy(grille).setX(grille.x*wing.side).applyQuaternion(wing.q).add(wing.p)
const shares=(amount,zone)=>amount<=LIGHT?zone.light:amount<=HEAVY?zone.blast:zone.heavy
const PLATE={light:.14,blast:.6,heavy:2.1}

// What a hit at `p` meets: an open radiator, a knee or only plates.
const spot={zone:PLATE,leg:-1,vent:false}
function meets(boss,p,far){
  const {model,guns}=boss,limit=far?'near':'reach'
  spot.zone=PLATE
  spot.leg=-1
  spot.vent=false
  if(guns.vents>OPEN)for(const w of model.wings)if(ventAt(w,at).distanceTo(p)<VENT[limit]){
    spot.zone=VENT
    spot.vent=true
    return spot
  }
  let best=JOINT[limit]
  for(let i=0;i<4;i++){
    const leg=model.legs[i],d=leg.broken?Infinity:gap.subVectors(leg.knee,p).length()
    if(d<best){best=d;spot.zone=JOINT;spot.leg=i}
  }
  return spot
}

// The knee gives way. One makes it limp, two make it kneel.
function lame(boss,i,p){
  const {arena,model}=boss,leg=model.legs[i]
  leg.broken=true
  leg.hp=0
  boss.broken++
  const bonus=LAME[Math.min(3,boss.broken-1)]
  boss.hp=Math.max(1,boss.hp-bonus)
  arena.emit('crumple',leg.knee.clone(),7,UP,model.hull)
  arena.emit('steelBreak',leg.knee.clone(),4,null,leg.shin)
  boss.paid(()=>arena.award(leg.knee,1500,'boss'))
  const kneels=boss.broken>1&&!boss.walk.kneeling
  if(kneels)boss.kneel()
  arena.emit('notice',leg.knee.clone(),1,null,{text:kneels?'Goliath is on its knees':'Goliath has a broken knee',
    sub:kneels?'It cannot walk, but its guns still fire':'It limps at half speed: one more and it kneels',tone:'good'})
}

// Every kind of damage ends up here, see damage() in response-losses.js. One explosion
// reaches many of its eighteen bodies, but counts only once. Returns what it did.
export function struck(boss,o,p,amount,dir,forced=false){
  const {arena}=boss,t=arena.time
  if(!boss.alive||!(amount>0))return 0
  amount=Math.min(amount,MOST)
  // Its own fire does not hurt it. What that brings down on its head does.
  if(!forced&&arena.unpaid&&amount<=HEAVY||boss.busy&&!forced)return 0
  const blast=boss.blast.at===t&&boss.blast.p.distanceToSquared(p)<.01
  if(blast&&amount<=HEAVY)amount*=clamp(boss.blast.size/9.6,.75,1.9)
  const {zone,leg,vent}=meets(boss,p,blast||amount>HEAVY)
  let harm=amount*shares(amount,zone)
  if(o.zone==='wing'&&!vent)harm*=SHUT
  if(boss.player.craft&&amount>LIGHT*.6)harm*=GUNNER
  if(blast){
    // Keep the best of all the places that this one reached.
    const before=boss.blast.done
    if(harm<=before)return 0
    boss.blast.done=harm
    harm-=before
  }
  harm=Math.min(harm,boss.store)
  if(harm<=0)return 0
  boss.store-=harm
  boss.hitAt=t
  if(vent)boss.ventedAt=t
  if(leg>=0){
    const k=boss.model.legs[leg]
    k.hp-=harm
    boss.hp=Math.max(1,boss.hp-harm*.5)
    if(k.hp<=0)lame(boss,leg,p)
  }else boss.hp-=harm
  tell(boss,p,amount,harm,dir,vent)
  if(boss.hp<=0)boss.die(p,dir)
  else boss.provoke()
  return harm
}
function tell(boss,p,amount,harm,dir,vent){
  const {arena}=boss,t=arena.time
  arena.emit('spark',p.clone(),clamp(amount*.03,.4,3.4),dir)
  if(vent&&harm>20)arena.emit('exhaust',p.clone(),1.6,dir)
  if(arena.response)arena.response.contact={kind:'boss',p:boss.p,hp:Math.max(0,boss.hp),maxHp:boss.maxHp,failing:false,until:t+.7}
  if(amount<8||t<boss.tipAt)return
  boss.tipAt=t+TIP
  arena.award(p,vent?120:35)
}
export const mend=(boss,dt)=>{boss.store=Math.min(STORE,boss.store+RATE*dt)}
