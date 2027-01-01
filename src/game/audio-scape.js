import {limit,finite,nearest} from './audio-space.js'
import {siren,ambulance,scrape,screen} from './audio-sources.js'

// The continuous world around the listener: the city, the wind, vehicles,
// fires and whatever the player is holding.
const any=()=>true
const flying=o=>o.kind==='helicopter'&&o.hp>0
// The helicopter with the bucket belongs to the forest fire and not to the police.
const aloft=[],whirls=()=>true
function rotors(units,bucket){
  aloft.length=0
  if(units)for(const o of units)if(flying(o))aloft.push(o)
  if(bucket?.out&&bucket.craft)aloft.push(bucket.craft)
  return aloft
}
const driving=o=>!o.wrecked&&Math.abs(o.velocity)>2
const SCAN=.32,BLOCKS=190

// The city holds many hundreds of cars. Look through all of them a few times
// a second and follow the chosen one in between. The share that still drives
// also sets the hum of the city, so streets full of wrecks fall silent. The
// player's own car has an engine of its own, see audio-drive.js.
function traffic(state,ear,{cars,physics},t){
  const own=physics?.driven
  if(t>=state.nextScan){
    state.nextScan=t+SCAN
    state.car=null
    let moving=0,count=0,near=Infinity
    const {x,z}=ear.eye
    for(const car of cars||[]){
      if(!car?.p||car===own)continue
      const dx=car.p.x-x,dz=car.p.z-z,d=dx*dx+dz*dz
      if(d>BLOCKS*BLOCKS)continue
      count++
      if(!driving(car))continue
      moving++
      if(d<near){near=d;state.car=car}
    }
    state.busy=count?moving/count:0
  }
  // It may have been the nearest of all until a moment ago.
  if(state.car===own)state.car=null
  return nearest(ear,state.car&&driving(state.car)?[state.car]:[],any,24)
}

function city(loops,ear,state,{t,drive,built,inside,wild=0}){
  const height=Math.max(0,ear.eye.y),street=1/(1+(height/52)**1.4),walls=inside?.3:1
  // Slow swells keep the background from standing still.
  const swell=.86+.14*Math.sin(t*.43+2*Math.sin(t*.17)),gust=.72+.28*Math.sin(t*.61+2.3*Math.sin(t*.23))
  // Out in the open country a city is only a rumour.
  const hum=(.25+.75*state.busy)*(.3+.7*street)*(.6+.4*built)*swell*walls*(1-.8*wild)
  loops.set('hum',{texture:'bass',hz:96,level:.1*hum,smooth:.5,cut:inside?240:900})
  loops.set('murmur',{texture:'air',hz:430,q:.5,level:.036*hum,smooth:.5,cut:inside?380:2600})
  // Wind rises with height and with the listener's own speed.
  const open=limit(height/170,0,1)*walls,rush=drive*drive
  loops.set('wind',{texture:'air',hz:250+260*open*gust+950*drive,q:.62,
    level:(.006+.05*open)*gust+.19*rush+.02*drive,smooth:.17})
  loops.set('buffet',{texture:'bass',hz:70+90*drive,level:.07*open*gust+.24*rush,smooth:.2})
}

function vehicles(loops,ear,sources,{t}){
  const {rotor,alarm,medic,car}=sources
  const shaft=rotor.best?.rotorPower??1,throttle=limit(Math.abs(finite(car.best?.velocity))/19,.13,1)
  loops.set('rotor',{texture:'rotor',hz:157,q:.42,level:.75*shaft,smooth:.15,from:rotor,pitch:.42+.58*shaft,send:.2})
  loops.set('downwash',{texture:'air',hz:787,q:.41,level:.08*shaft,smooth:.15,from:rotor})
  loops.set('siren',{texture:'siren',hz:943,q:.52,level:.15,smooth:.17,from:alarm,send:.3})
  loops.set('ambulance',{texture:'hilo',hz:1050,q:.45,level:.2,smooth:.17,from:medic,send:.3})
  // Drivers ease off and pick up again, so an engine never holds one note.
  const revs=.61+.83*throttle+.05*Math.sin(t*.9+2*Math.sin(t*.37))
  loops.set('motor',{texture:'motor',hz:120,q:.41,level:.03,from:car,pitch:revs})
  loops.set('tyres',{texture:'air',hz:610,q:.5,level:.034*(.4+.6*throttle),from:car})
}

function hazards(loops,sources){
  const {meteor,shell,blaze,torch,water,stone,glass}=sources
  loops.set('meteor',{texture:'air',hz:946,q:.36,level:.33,smooth:.06,from:meteor,solid:true,send:.2})
  loops.set('bow wave',{texture:'bass',hz:120,q:.4,level:.7,smooth:.055,from:meteor,solid:true})
  loops.set('shell',{texture:'air',hz:2200,q:3.8,level:.31,smooth:.024,from:shell})
  loops.set('crackle',{texture:'crackle',hz:1930,q:.37,level:.8,from:blaze})
  loops.set('flames',{texture:'air',hz:341,q:.52,level:.15,smooth:.18,from:blaze})
  // Fuel under pressure does not crackle. It roars, and hisses at the leak.
  const force=limit((torch.best?.size??6)/6,.6,1.6)
  loops.set('torch',{texture:'roar',hz:210,q:.16,level:.62*force,smooth:.14,pitch:1.12-.12*force,from:torch,send:.2})
  loops.set('torch jet',{texture:'tear',hz:1350,q:.2,level:.34*force,smooth:.1,pitch:1.35,from:torch,send:.1})
  loops.set('hose',{texture:'air',hz:2550,q:.53,level:.075,smooth:.11,from:water})
  loops.set('stone',{texture:'crush',hz:900,q:.4,level:.42,smooth:.05,from:stone})
  loops.set('gravel',{texture:'air',hz:735,q:.6,level:.09,smooth:.04,from:stone})
  loops.set('glass',{texture:'air',hz:3540,q:1.45,level:.07,smooth:.04,from:glass})
  loops.set('shards',{texture:'grit',hz:4200,q:.7,level:.5,smooth:.05,from:glass})
}

// The loops of one tool do not fade at the same moment. As long as one of them sounds, all
// are told that it is over, or the last one would go on for ever.
const sounds=({live},...names)=>names.some(name=>live.has(name))
// `heat` of the cutter: its beam rises in pitch and stutters before it goes out.
export function tools(loops,{t,beam,held,melee,heat=0}){
  const saw=melee?.kind==='chainsaw'?melee:null
  if(beam||sounds(loops,'beam','beam core')){
    const power=beam?1-.5*limit(heat*5-4,0,1)*Math.max(0,Math.sin(61*t)):0
    loops.set('beam',{texture:'air',hz:2300+1500*heat*heat+Math.sin(79*t)*430,q:1.8,level:.23*power,smooth:.018})
    loops.set('beam core',{texture:'air',hz:476+210*heat,level:.21*power,smooth:.029})
  }
  if(held||loops.live.has('field'))loops.set('field',{texture:'bass',hz:136+Math.sin(11*t)*18,level:held?.32:0,smooth:.055})
  if(!saw&&!sounds(loops,'saw','chain','teeth'))return
  const load=saw?.contact||0,rev=saw?.running?1:0,pitch=.77+rev*(1.79-.38*load+.056*Math.sin(39*t))
  loops.set('saw',{texture:'motor',hz:140+226*rev-76*load,q:.7,level:saw?.11+.31*rev:0,smooth:.076,pitch,solid:true})
  loops.set('chain',{texture:'air',hz:1960+1420*rev-620*load,q:2.1,level:rev*(.17+.19*load),smooth:.049,pitch,solid:true})
  loops.set('teeth',{texture:'crackle',hz:762+1071*rev,q:1.3,level:saw?.14+.54*rev:0,smooth:.055,pitch,solid:true})
}

export function soundscape(ear,loops,state,arena,fx,now){
  const units=arena?.response?.units
  // Thousands of chips may be loose. Stone and glass take turns.
  state.turn=(state.turn+1)%4
  if(state.turn===0)state.stone=scrape(ear,fx?.chips,false)
  if(state.turn===2)state.glass=scrape(ear,fx?.chips,true)
  const sources={
    rotor:nearest(ear,rotors(units,arena?.wildfire?.watch?.air?.copter),whirls,86),
    alarm:siren(ear,arena?.ramp?.brigade.calls.length?[...units??[],...arena.ramp.brigade.calls]:units,now.t),
    medic:ambulance(ear,units),
    car:traffic(state,ear,arena??{},now.t),
    meteor:nearest(ear,arena?.projectiles,o=>o.kind==='meteor',77),
    shell:nearest(ear,arena?.response?.shots,any,19),
    blaze:nearest(ear,fx?.fires,any,26),
    torch:nearest(ear,ear.torches?.burning(arena,now.t),any,38),
    ...ear.convoy?.find(ear,arena,now.t),
    water:nearest(ear,arena?.crowd?.jets,o=>!!o.jet,23),
    stone:{...state.stone},glass:{...state.glass}
  }
  screen(ear,now.t,Object.values(sources))
  city(loops,ear,state,now)
  vehicles(loops,ear,sources,now)
  hazards(loops,sources)
  ear.convoy?.sound(loops,sources)
}
export const quiet=()=>({nextScan:0,busy:1,car:null,turn:3,
  stone:{level:0,pan:0,rate:1},glass:{level:0,pan:0,rate:1}})
