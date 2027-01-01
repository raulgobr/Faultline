// The panel about what the player drives: its condition, its speed and its gun. What flies
// has more to show, see hud-air.js. How to get in and out stands under the crosshair, see
// game/prompt.js. Nothing is written to the page unless it changes.
import {SIRENS} from './game/car-horn.js'
import {gauge,makeAirPanel} from './hud-air.js'
import {keyName} from './hud-keys.js'

const $=id=>document.getElementById(id)
const write=(node,text)=>{if(node.textContent!==text)node.textContent=text}
const show=(node,on)=>{if(node.hidden===on)node.hidden=!on}

const LOW=.3
// A machine gun drops a little between two rounds of a burst. Only a longer
// wait counts as reloading, and it lasts until the gun is ready again.
const SPENT=.7
const KMH=3.6,KNOTS=1.944
const BOATS=/\b(boat|ship|ferry|launch|tug|barge|yacht|landing craft)|boat\b|ship\b/i
const AIRCRAFT={helicopter:'helicopter',fighter:'jet',jet:'jet'}
export function familyOf({obj,name='',wings}){
  if(wings||AIRCRAFT[obj?.kind])return AIRCRAFT[wings??obj.kind]??'helicopter'
  if(obj?.kind==='tank'||obj?.kind==='apc')return obj.kind
  return obj?.kind==='boat'||BOATS.test(name)?'boat':SIRENS[obj?.kind]?'siren':'car'
}

// How far its gun is loaded, 0 to 1, or undefined without one.
const loaded=craft=>craft.reload??craft.gun?.ready

export function makeCraftHUD(){
  const hud=$('hud'),panel=$('craft'),gun=$('craft-gun')
  const life=gauge($('craft-life').firstElementChild),load=gauge($('craft-load').firstElementChild),air=makeAirPanel()
  let craft=null,family='car',low=null,reloading=false
  function enter(next){
    craft=next
    reloading=false
    if(craft)family=familyOf(craft)
    const flies=!!craft&&(family==='helicopter'||family==='jet')
    hud.classList.toggle('airborne',flies)
    if(!craft)return
    write($('craft-name'),craft.name||'Vehicle')
    show(gun,Number.isFinite(loaded(craft)))
    air.enter(craft,flies?family:null)
  }
  // Returns whether the player sits in something. `key` tells how a key is called.
  return (state,key=keyName)=>{
    if((state.craft??null)!==craft)enter(state.craft??null)
    if(!craft)return false
    const share=craft.maxHp>0?craft.hp/craft.maxHp:1
    life(share)
    if(low!==share<LOW)panel.classList.toggle('low',low=share<LOW)
    const speed=Math.round(Math.abs(craft.speed||0)*(family==='boat'?KNOTS:KMH))
    write($('craft-speed'),speed+(family==='boat'?' knots':' km/h'))
    air.show(craft,state,key)
    if(gun.hidden)return true
    const ready=loaded(craft)
    load(ready)
    reloading=ready<(reloading?1:SPENT)
    write($('craft-ready'),reloading?'Reloading':'Gun ready')
    return true
  }
}
