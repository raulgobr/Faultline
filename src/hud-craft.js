// The part of the HUD about vehicles: what can be entered here, the way out, and
// a panel with the condition, the speed and the gun of the one the player drives.
// What flies has more to show, see hud-air.js. Nothing is written to the page
// unless it changes.
import {SIRENS} from './game/car-horn.js'
import {gauge,makeAirPanel} from './hud-air.js'
import {keyName} from './hud-keys.js'

const $=id=>document.getElementById(id)
const write=(node,text)=>{if(node.textContent!==text)node.textContent=text}
const show=(node,on)=>{if(node.hidden===on)node.hidden=!on}

const REMIND=5            // seconds that the way out is shown after getting in
const BUSY=1.5            // seconds after a shot without an offer to get in
const LOW=.3
// A machine gun drops a little between two rounds of a burst. Only a longer
// wait counts as reloading, and it lasts until the gun is ready again.
const SPENT=.7
const KMH=3.6,KNOTS=1.944
const BOATS=/\b(boat|ship|ferry|launch|tug|barge|yacht|landing craft)|boat\b|ship\b/i
// `also` are the keys that mean something else in this kind of vehicle.
const words={
  tank:{enter:'Drive tank',state:'Driving',also:[['KeyE','Machine gun']]},
  apc:{enter:'Drive carrier',state:'Driving'},
  boat:{enter:'Take the helm',state:'At the helm',also:[['Space','Horn']]},
  car:{enter:'Get in',state:'Driving',also:[['Space','Handbrake']]},
  siren:{enter:'Get in',state:'Driving',also:[['KeyE','Siren']]},
  helicopter:{enter:'Fly helicopter',state:'Flying',also:[['Space','Rise'],['KeyC','Sink']]},
  jet:{enter:'Fly jet',state:'Flying',also:[['KeyW','Throttle'],['Space','Lift off']]}
}
const AIRCRAFT={helicopter:'helicopter',fighter:'jet',jet:'jet'}
export function familyOf({obj,name='',wings}){
  if(wings||AIRCRAFT[obj?.kind])return AIRCRAFT[wings??obj.kind]??'helicopter'
  if(obj?.kind==='tank'||obj?.kind==='apc')return obj.kind
  return obj?.kind==='boat'||BOATS.test(name)?'boat':SIRENS[obj?.kind]?'siren':'car'
}
export const enterText=vehicle=>words[familyOf(vehicle)].enter

// How far its gun is loaded, 0 to 1, or undefined without one.
const loaded=craft=>craft.reload??craft.gun?.ready

export function makeCraftHUD(){
  const hud=$('hud'),panel=$('craft'),prompt=$('ride-prompt'),also=$('also'),gun=$('craft-gun'),tools=$('loadout')
  const life=gauge($('craft-life').firstElementChild),load=gauge($('craft-load').firstElementChild),air=makeAirPanel()
  let craft=null,family='car',since=0,low=null,lastNear=null,offer='',shot=-Infinity,reloading=false
  function enter(next,time){
    craft=next
    since=time
    reloading=false
    show(panel,!!craft)
    // The trigger belongs to the vehicle now, or at least there is no room for a blade.
    tools.classList.toggle('stowed',!!craft?.armed)
    tools.classList.toggle('seated',!!craft&&!craft.armed)
    if(craft)family=familyOf(craft)
    const flies=!!craft&&(family==='helicopter'||family==='jet')
    hud.classList.toggle('airborne',flies)
    if(!craft)return
    write($('craft-name'),craft.name||'Vehicle')
    show(gun,Number.isFinite(loaded(craft)))
    air.enter(craft,flies?family:null)
  }
  function instruments(state,key){
    const share=craft.maxHp>0?craft.hp/craft.maxHp:1
    life(share)
    if(low!==share<LOW)panel.classList.toggle('low',low=share<LOW)
    const speed=Math.round(Math.abs(craft.speed||0)*(family==='boat'?KNOTS:KMH))
    write($('craft-speed'),speed+(family==='boat'?' knots':' km/h'))
    air.show(craft,state,key)
    if(gun.hidden)return
    const ready=loaded(craft)
    load(ready)
    reloading=ready<(reloading?1:SPENT)
    write($('craft-ready'),reloading?'Reloading':'Gun ready')
  }
  // Returns what the player is doing in the vehicle, '' on foot or in the air.
  return (state,touch,key=keyName)=>{
    const {near,time}=state
    if((state.craft??null)!==craft)enter(state.craft??null,time)
    if(craft)instruments(state,key)
    if(near!==lastNear){
      lastNear=near
      offer=near?enterText(near):''
    }
    // The clock starts again with the page.
    if(state.firing||time<shot)shot=state.firing?time:-Infinity
    const fresh=craft&&time-since<REMIND
    const text=craft?(fresh?'Get out':''):state.holding||state.hidden||time-shot<BUSY?'':offer
    show(prompt,!!text)
    if(text)write(prompt,touch?text:key('KeyZ')+'  •  '+text)
    const second=fresh&&!touch&&words[family].also
    show(also,!!second)
    if(second)write(also,second.map(([code,word])=>key(code)+'  •  '+word).join('     '))
    return craft?words[family].state:''
  }
}
