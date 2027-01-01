import {clamp,vec} from './common.js'
import {lightOf} from './looks.js'
import {GRID,cellAt} from './power.js'
import {shinesOn} from './searchlights.js'
import {flatAt,groundAt} from './world.js'

// How far police and army can make out the player, as a share of the distance at
// which they see him in the open by day: 1 there, and never less than LEAST. The
// dark hides him away from the lamps, more so where the power is out, and so do
// mist and rain, smoke and dust, and trees overhead. A shot, a blast beside him,
// the lamps of his own vehicle and a fire close by give him away.
//
// Nothing here is simulated. It reads what other systems know anyway, about three
// times a second, and by day in the open it is 1 without looking any further.
export const LEAST=.3
const AGAIN=.33,MOVED=6         // seconds and metres until the next look
const NIGHT=.6,BLACKOUT=.6      // share between the lamps, and the same again without power
const BRIGHT=17,FADES=30        // metres from a street lamp: full light, and none of it
const HIGH=13                   // metres above the ground that this light reaches
const OWN=.9,SKY=.8,SOARING=40  // lamps of a vehicle, and somebody who flies that high at night
const UNLIT=.5                  // share of the day without a lamp, a fire or headlights close by
const GLARE=11                  // metres around a flame that are as bright as day
const MIST=.8,RAIN=.75
export const THICK=.4           // a cloud that nobody looks through
const CLOUD=.4,CLOSE=25         // share left at that point, and metres at which they still notice him
const WOOD=.5,CROWNS=4,UNDER=9,CANOPY=14 // share under so many trees within so many metres
const DRIFTS=[[0,1.6],[10,1.1],[22,.7]]  // seconds that the smoke of a wood has drifted, and what is left of it
const ALIGHT=6,DENSE=30         // bays of a burning house that smoke, and that fill the air above it
const none=[],states=new WeakMap()

function stateOf(arena){
  let s=states.get(arena)
  if(!s)states.set(arena,s={next:-Infinity,p:vec(),dark:1,veil:1,cloud:0,why:'',shown:-Infinity,lit:-Infinity,lamps:null})
  return s
}

// How thick the cloud over this place is, from 0 to 1. The clouds themselves live
// on the graphics card. The crowd keeps their outlines, see smoke-sight.js.
export function cloudAt(arena,{x,y,z},only=''){
  let most=0
  for(const p of arena.crowd?.smoke?.plumes??none){
    if(only&&p.kind!==only||y>p.top||!(p.r>0)||p.kind!=='dust'&&y<p.foot-3)continue
    const edge=clamp((1-Math.hypot(p.x-x,p.z-z)/p.r)*4,0,1)
    most=Math.max(most,edge*p.reach/p.far)
  }
  return most
}
export const dustAt=(arena,p)=>cloudAt(arena,p,'dust')

function smokeAt(arena,p){
  const {wildfire,blaze}=arena
  let most=cloudAt(arena,p)
  if(wildfire?.burning){
    const wind=arena.weather?.wind
    for(const [seconds,share] of DRIFTS)
      most=Math.max(most,share*wildfire.heat(p.x-(wind?.x??0)*seconds,p.z-(wind?.z??0)*seconds))
  }
  // Over the windows that burn, as wide as the house.
  for(const {b,count,eye} of blaze?.fires??none)
    if(count>ALIGHT&&p.y>eye.y-4&&p.y<eye.y+70&&Math.abs(p.x-b.x)<b.w*.5+6&&Math.abs(p.z-b.z)<b.d*.5+6)most=Math.max(most,count/DENSE)
  return Math.min(1,most)
}

let standing=0,trunks=null
const count=i=>{if(!(trunks?.[i]>1))standing++}
function woodAt({forest},p,up){
  if(!forest?.near||up>CANOPY)return 0
  standing=0
  trunks=forest.trees?.state
  forest.near(p.x,p.z,UNDER,count)
  return Math.min(1,standing/CROWNS)
}

// Lamps never move, so they are sorted by block once, in the first night.
function sortLamps(lamps){
  const blocks=new Map()
  for(const o of lamps??none){
    const cell=cellAt(o.p.x,o.p.z)
    if(!blocks.has(cell))blocks.set(cell,[])
    blocks.get(cell).push(o)
  }
  return blocks
}
// Of the nearest lamp that still stands.
function lampLight(arena,s,p){
  s.lamps??=sortLamps(arena.lamps)
  const cell=cellAt(p.x,p.z)
  let least=FADES*FADES
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const o of s.lamps.get(cell+i*GRID+j)??none)
    if(!o.active&&!o.pile)least=Math.min(least,(o.p.x-p.x)**2+(o.p.z-p.z)**2)
  return clamp((FADES-Math.sqrt(least))/(FADES-BRIGHT),0,1)
}
// Light on whoever is here at night, as a share of the day.
function lightOn(arena,s,p,up){
  const {player}=arena.response??{},craft=player?.craft
  for(const f of arena.fx?.fires??none)if(f.life>0&&f.p.distanceToSquared(p)<GLARE*GLARE)return 1
  let light=NIGHT*BLACKOUT
  if(flatAt(p.x,p.z)&&(arena.power?.lit(p.x,p.z)??true))light=NIGHT+(up<HIGH?(1-NIGHT)*lampLight(arena,s,p):0)
  if(craft&&craft.obj?.kind!=='tank')light=Math.max(light,OWN)
  if(up>SOARING&&(craft||player?.flying))light=Math.max(light,SKY)
  return light
}

function look(arena,p){
  const s=stateOf(arena),{time}=arena
  if(time<s.next&&s.p.distanceToSquared(p)<MOVED*MOVED)return s
  s.next=time+AGAIN
  s.p.copy(p)
  const {night,climate}=lightOf(arena),up=p.y-groundAt(p.x,p.z),rain=arena.weather?.rain??0
  s.dark=night?1-night*(1-lightOn(arena,s,p,up)):1
  s.cloud=smokeAt(arena,p)
  // Every night is a little hazy, and that alone hides nobody.
  const mist=clamp((climate[1]-.2)/.8,0,1),air=(1-(1-MIST)*mist)*(1-(1-RAIN)*rain)
  const smoke=1-(1-CLOUD)*Math.min(1,s.cloud/THICK),wood=1-(1-WOOD)*woodAt(arena,p,up)
  s.veil=air*smoke*wood
  const least=Math.min(s.dark,air,smoke,wood)
  s.why=least>.9?'':least===smoke?dustAt(arena,p)>=s.cloud?'dust':'smoke':least===s.dark?'dark':least===wood?'trees':rain>.2?'rain':'mist'
  return s
}

// The share for a place, whoever looks.
export function visibility(arena,p){
  const s=look(arena,p),{time}=arena
  return time<s.shown?1:Math.max(LEAST,s.veil*(time<s.lit?1:s.dark))
}
// Metres at which one of them sees the player here, of the `range` that he has by
// day. In the beam of its searchlight there is no night for a helicopter.
export function sightRange(arena,p,range,unit=null){
  const s=look(arena,p),{time}=arena
  if(time<s.shown)return range
  if(arena.response?.disguise?.on)return 0
  const air=unit?.kind==='helicopter',bright=s.dark===1||time<s.lit||air&&shinesOn(unit,p)
  const seen=range*Math.max(LEAST,s.veil*(bright?1:s.dark))
  // Over streets without current a pilot sees no more at night than what his light touches.
  const blind=air&&!bright&&s.dark<UNLIT&&arena.power?.lit(p.x,p.z)===false
  return s.cloud>THICK||blind?Math.min(seen,CLOSE):seen
}
// What keeps him out of sight here, in the words of the radio.
const LOST={dust:'Lost in the dust',smoke:'Lost in the smoke',dark:'Lost in the dark',trees:'Lost among the trees',
  rain:'Lost in the rain',mist:'Lost in the mist','':''}
export const lostWords=(arena,p)=>LOST[look(arena,p).why]

// Everybody hears a shot and sees where it came from. A blast only lights him up.
const SHOT=3,BLAST=1.4,BESIDE=30
export function giveAway(arena){stateOf(arena).shown=arena.time+SHOT}
export function lightUp(arena,p,eye){
  if(p.distanceToSquared(eye)<BESIDE*BESIDE)stateOf(arena).lit=arena.time+BLAST
}
