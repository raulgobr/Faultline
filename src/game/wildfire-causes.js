import {clamp} from './common.js'
import {NATURE,WATER,flatAt} from './world.js'
import {CELL,heightAt} from './terrain.js'

// What sets the open country on fire: whatever explodes or burns there, what
// falls out of the sky in flames, lightning, the blast of the power station and
// the houses at its edge.
const LEAST=2.4             // smaller blasts leave no flame
const PER_METRE=.085        // chance for every metre of a blast
const SURE=.92
const SWEPT=1.35            // a blast this many times its size from flames blows them out
const LICK=5                // metres from a burning house or wreck to the grass
const TOLL=.3               // chance per second that a burning wreck lights it
const HOUSE=.09
// The heat of the great blast lights whatever faces it, all around at once.
const FLASH=1150,NEARBY=190,TORCHES=64
const HEAT=170              // metres per second at which the ring runs outwards

const inCountry=p=>p.z<NATURE.bottom+20&&p.x>NATURE.left&&p.x<NATURE.right&&p.z>NATURE.top
const above=p=>p.y-Math.max(WATER,heightAt(p.x,p.z))

function burst(fire,p,size){
  if(size<LEAST||above(p)>size*1.1)return
  // In the middle of a fire a blast takes the air and the fuel from the flames.
  if(fire.burning&&swept(fire,p,size)){
    const out=fire.clear(p,size*.9)+fire.douse(p,size*SWEPT)
    if(!fire.arena.unpaid)fire.own+=out
    return
  }
  if(fire.random()<Math.min(SURE,PER_METRE*size+.12))fire.ignite(p,Math.min(26,size))
}
function swept({front,land},p,size){
  const r=Math.max(CELL,size*SWEPT)
  for(let n=0;n<front.count;n++)if(Math.hypot(land.x(front.k[n])-p.x,land.z(front.k[n])-p.z)<r)return true
  return false
}
const low=(fire,p,size)=>{if(above(p)<size+9)fire.ignite(p,Math.min(22,size))}

// A ring of fire around the power station. The squares are drawn by lot and
// catch fire when the heat has come that far.
function flash(fire,p){
  const paid=!(fire.arena.unpaid||fire.arena.reactor?.unpaid)
  for(let i=0;i<TORCHES;i++){
    const a=(i+fire.random())/TORCHES*Math.PI*2,d=NEARBY+(FLASH-NEARBY)*fire.random()**1.7
    const x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d
    if(fire.land.at(x,z)<0||flatAt(x,z)||heightAt(x,z)<WATER)continue
    fire.due.push({x,z,y:heightAt(x,z),at:fire.arena.time+d/HEAT,size:12,paid})
  }
}
const heard={
  blast:burst,
  fire:(fire,p,size)=>low(fire,p,Math.max(3,size)),
  ignite:(fire,p,size=4)=>low(fire,p,size),
  petrolBlast:(fire,p,size)=>low(fire,p,size*1.3),
  petrolBurn:(fire,p,size)=>low(fire,p,size),
  planeCrash:(fire,p,size)=>low(fire,p,Math.max(14,size)),
  lightning:(fire,p)=>{if(above(p)<45)fire.ignite(p,3,false,true)},
  reactorBlast:flash,
  treeFall:(fire,p,size,dir,obj)=>{if(!obj?.burnt)fire.felled(p)}
}
export function hear(fire,kind,p,size,dir,obj){
  if(p&&inCountry(p)&&Object.hasOwn(heard,kind))heard[kind](fire,p,size,dir,obj)
  else if(kind==='reactorBlast'&&p)flash(fire,p)
}

// Twice a second: what burns out there without an event of its own. One wreck
// and one house have their turn.
export function strays(fire){
  const {arena,due}=fire
  for(let i=due.length-1;i>=0;i--)if(arena.time>=due[i].at){
    const [spot]=due.splice(i,1)
    fire.ignite(spot,spot.size,spot.paid)
  }
  const wrecks=arena.fx?.fires
  if(wrecks?.length){
    const f=wrecks[fire.look1=((fire.look1??0)+1)%wrecks.length]
    if(!f.blaze&&!f.wild&&f.life>0&&inCountry(f.p)&&above(f.p)<4&&fire.random()<TOLL)fire.ignite(f.p,Math.max(3,f.r),!(f.unpaid||f.obj?.unpaid))
  }
  const houses=arena.blaze?.fires
  if(!houses?.length)return
  const house=houses[fire.look2=((fire.look2??0)+1)%houses.length],{b}=house
  if(!b||house.count<3||!inCountry(b)||fire.random()>HOUSE)return
  // The wind carries it over the edge, on the side to which it blows.
  const {wind}=arena.weather??{},reach=Math.max(b.w,b.d)*.5+LICK+CELL
  const x=b.x+clamp(wind?.x??1,-1,1)*reach,z=b.z+clamp(wind?.z??0,-1,1)*reach
  if(!flatAt(x,z)&&fire.land.at(x,z)>=0)fire.ignite({x,y:heightAt(x,z),z},5,!house.unpaid)
}
