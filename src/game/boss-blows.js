import {UP} from './common.js'

// The city beats Goliath. A tower that comes down on him takes a third of him and a
// transformer that blows up next to him a sixth, while the weapons only nibble at his plates.
// For the solver a tower is a hundred small hits. Here it is one blow that nobody misses:
// he staggers and stands there blind, sparks run over his steel, and a tower breaks a knee.
const TOWER=.34,BOX=.17            // shares of a whole Goliath
const HEAVY=150,HIGH=-4            // damage of one hit by a falling block, metres above the middle of the hull
const SURE=600,WITHIN=2            // so much of that in so many seconds is a tower on his head
const AFTER=8                      // seconds in which the rest of the same collapse adds nothing
const REELS=3,BLIND=6              // seconds that he stands still after a tower and after a transformer
const ARC=25                       // metres that the current of a transformer jumps to his steel
const YARD=1.8                     // transformers of a substation are at least this large
const SWAY=2.4,DROP=3,TIP=.6       // m/s and rad/s of the hull when he is hit
const COUNT=['One','Two','Three','Four']

// One entry for every collapse that has touched him, because two towers may come down at once.
export const createBlows=()=>({towers:new WeakMap(),shockedUntil:0})

// A knee gives way. One makes him limp, two bring him down. True if he goes down now.
export function giveWay(boss,i){
  const {arena,model}=boss,leg=model.legs[i]
  leg.broken=true
  leg.hp=0
  boss.broken++
  arena.emit('crumple',leg.knee.clone(),7,UP,model.hull)
  arena.emit('steelBreak',leg.knee.clone(),4,null,leg.shin)
  arena.emit('bossKnee',leg.knee.clone(),1,null,boss)
  if(boss.broken<2||boss.walk.kneeling)return false
  boss.kneel()
  return true
}
function nearestKnee({model:{legs}},p){
  let best=-1,least=Infinity
  for(let i=0;i<legs.length;i++){
    const d=legs[i].broken?Infinity:legs[i].knee.distanceToSquared(p)
    if(d<least){least=d;best=i}
  }
  return best
}

// His hull swings away from where it came, and sinks a little.
function stagger({walk:w},p){
  const x=w.at.x-p.x,z=w.at.z-p.z,d=Math.hypot(x,z)||1,c=Math.cos(w.yaw),s=Math.sin(w.yaw)
  w.vsx+=x/d*SWAY
  w.vsz+=z/d*SWAY
  w.vy-=DROP
  w.vroll-=(x*c-z*s)/d*TIP
  w.vpitch+=(x*s+z*c)/d*TIP
}
// One blow, past the limit of what he can lose at once. False if he falls from it: then
// nobody needs to be told.
function strike(boss,share,seconds,p,dir){
  const {arena}=boss
  boss.hp-=share*boss.maxHp
  boss.hitAt=arena.time
  stagger(boss,p)
  arena.emit('spark',p.clone(),3.4,dir)
  arena.emit('steelGroan',boss.p.clone(),4,null,boss.model.hull)
  if(boss.hp<=0){
    boss.die(p,dir)
    return false
  }
  boss.stun(seconds)
  boss.provoke()
  return true
}
function tell(boss,what,share){
  const n=Math.ceil(boss.hp/(share*boss.maxHp))
  boss.arena.emit('notice',boss.p.clone(),1,null,{text:what+' hit him',sub:`${COUNT[n-1]??n} more like that`,tone:'good'})
}

// What falls on him, see struck() in boss-armor.js. Returns the damage if it belongs to a
// tower, and null if it is a hit like any other. It does not matter who brought the tower
// down: to lead him under his own fire is a trick as well.
export function buries(boss,p,amount,dir){
  const {arena,blows:{towers}}=boss,{deed}=arena,t=arena.time
  if(!deed?.id)return null
  let fall=towers.get(deed)
  if(!fall)towers.set(deed,fall={since:t,sum:0,until:0})
  if(t<fall.until)return 0
  if(amount<HEAVY||p.y<boss.p.y+HIGH)return null
  if(t-fall.since>WITHIN){fall.since=t;fall.sum=0}
  fall.sum+=amount
  if(fall.sum<SURE)return 0
  fall.sum=0
  fall.until=t+AFTER
  if(strike(boss,TOWER,REELS,p,dir)){
    const knee=boss.state==='rising'?-1:nearestKnee(boss,p)
    if(knee>=0)giveWay(boss,knee)
    tell(boss,'The tower',TOWER)
  }
  return TOWER*boss.maxHp
}

// The current of a transformer goes into the nearest steel. What he tramples himself is no
// trick of the player, and a yard with many of them is one blow.
export function shock(boss,p,size){
  const {arena,blows:b}=boss,t=arena.time
  if(!boss.alive||boss.state==='rising'||arena.unpaid||t<b.shockedUntil||Math.hypot(p.x-boss.p.x,p.z-boss.p.z)>ARC)return
  b.shockedUntil=t+BLIND
  const share=size>=YARD?TOWER:BOX
  if(strike(boss,share,BLIND,p,UP))tell(boss,'The transformer',share)
}
// The nearest one that can still do it. The card and a mark point it out.
export function boxNear(boss){
  const {arena:{power,time},blows,p}=boss
  let best=null,least=ARC*ARC
  if(power&&time>=blows.shockedUntil)for(const source of power.sources){
    if(!source.alive||source.kind==='station')continue
    const d=(source.p.x-p.x)**2+(source.p.z-p.z)**2
    if(d<least){least=d;best=source}
  }
  return best
}
