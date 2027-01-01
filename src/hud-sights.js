import {clamp} from './game/common.js'
import {coneRadius,projectSight} from './game/sighting.js'
import {CONE,SLOT as SHOTGUN} from './game/shotgun.js'
import {makeRoom} from './hud-room.js'

// The crosshair and what belongs to it: where the next shot goes, where the last one went,
// the reach of a blade, and a ring for as long as the city runs slowly.
const $=id=>document.getElementById(id)
const write=(node,text)=>{if(node.textContent!==text)node.textContent=text}
const show=(node,on)=>{if(node.hidden===on)node.hidden=!on}
const GUN=4,HITS=new Set([1,2])   // tools whose hits flash in the crosshair

const unitNames={helicopter:'Helicopter',apc:'Armored carrier',patrol:'Patrol',tank:'Tank',engine:'Fire engine',fighter:'F-16',boss:'Goliath',
  truck:'Army truck',ambulance:'Ambulance',landing:'Landing craft',boat:'Boat',petrol:'Petrol station',works:'Repair van'}
const unitName=kind=>unitNames[kind]??kind[0].toUpperCase()+kind.slice(1)

function placeMark(el,p,view,atEdge=false){
  const spot=p&&projectSight(p,view,atEdge)
  el.hidden=!spot
  if(spot){
    el.style.left=spot.x+'%'
    el.style.top=spot.y+'%'
  }
  return spot
}
// The marker of the meteor is a ring of 27 pixels, and its text stands 13 above.
const RING=13.5,ABOVE=26.5
function meteorMark({meteor,view,time},stowed,room){
  const guide=$('meteor-mark'),spot=placeMark(guide,stowed?null:meteor?.p,view,true)
  if(!spot)return
  guide.classList.toggle('early',meteor.early)
  const side=spot.x>65?-1:spot.x<35?1:0
  guide.classList.toggle('left',side<0)
  guide.classList.toggle('right',side>0)
  const title=meteor.early?'Intercept':meteor.live?'Inbound':'Impact'
  const label=guide.firstElementChild
  write(label,title+'  '+Math.round(meteor.distance)+' m')
  const free=room(label,spot.x*innerWidth/100-side*RING,spot.y*innerHeight/100-ABOVE,side,time)
  if(label.style.visibility!==(free?'':'hidden'))label.style.visibility=free?'':'hidden'
}
function aimHUD(state,room){
  const {weapon,spread,view,strikes,simTime}=state
  // With something in hand or at the gun of a tank, none of the tools can be fired.
  const stowed=state.holding||state.craft?.armed
  const gun=weapon===GUN&&!stowed,pellets=weapon===SHOTGUN&&!stowed
  const ring=$('dispersion')
  ring.hidden=!pellets&&(!gun||spread<.0004)
  // Where nine pellets go, whatever the lens of the player.
  if(pellets)ring.style.width=2*coneRadius(CONE,view.fov,innerHeight)+'px'
  $('reticle').classList.toggle('cannon',gun)
  if(gun){
    const radius=coneRadius(spread,view.fov,innerHeight)
    ring.style.width=2*radius+'px'
    $('reticle').style.setProperty('--spread',radius+'px')
  }
  const markers=$('impacts').children
  for(let i=0;i<markers.length;i++){
    const strike=strikes[i],el=markers[i]
    if(!placeMark(el,strike?.p,view))continue
    el.classList.toggle('direct',strike.direct)
    el.style.opacity=clamp((strike.time+.36-simTime)/.23,0,1)
  }
  meteorMark(state,stowed,room)
}

// The brackets close when something is within reach of the blade, but only a real strike
// flashes the hit.
function bladeHUD(state,tool){
  const sight=$('reticle'),armed=!!tool.reach&&!state.holding&&!state.craft
  sight.classList.toggle('blade',armed)
  if(!armed)return
  const melee=state.melee?.kind===tool.icon?state.melee:null
  const impact=clamp(melee?.contact||0,0,1)
  const close=Number.isFinite(state.targetDistance)&&state.targetDistance<=(state.reach||tool.reach)
  const sawing=tool.icon==='chainsaw'&&!!melee?.running
  const phase=melee?.phase
  const swing=phase!=null||sawing
  sight.classList.toggle('reaching',close||impact>0)
  sight.classList.toggle('swing',swing)
  sight.classList.toggle('reverse',melee?.variant==='slash')
  sight.classList.toggle('sawing',sawing)
  sight.classList.toggle('heavy',melee?.variant==='heavy')
  if(swing){
    // Both swing directions pass the top of the sight at contact.
    const at=phase==null?0:phase<.48?phase/.96:.5+(phase-.48)/1.04
    const offset=sawing?-(state.simTime*100%12.5):11-Math.round(100*at)
    $('blade-pass').setAttribute('stroke-dashoffset',offset)
  }
  $('hit').style.opacity=clamp(impact*2,0,1)
}

// Slow motion is a store that runs out, so the ring is there only while it is used. Without
// a store it stands full.
const PARTS=100
function makeRing(){
  const ring=$('slow'),arc=$('slow-arc')
  let last=-1
  return ({slow,slowLeft,slowMost})=>{
    show(ring,!!slow)
    if(!slow)return
    const part=slowMost>0&&Number.isFinite(slowLeft)?Math.round(clamp(slowLeft/slowMost,0,1)*PARTS):PARTS
    if(part===last)return
    last=part
    arc.setAttribute('stroke-dasharray',part+' '+PARTS)
    ring.classList.toggle('ending',part<PARTS*.25)
  }
}

export function makeSights(){
  const room=makeRoom(),ring=makeRing()
  return (state,tool)=>{
    if(!tool.reach||state.holding)$('hit').style.opacity=HITS.has(state.weapon)?state.hit||0:0
    bladeHUD(state,tool)
    aimHUD(state,room)
    ring(state)
    $('reticle').classList.toggle('active',state.firing)
  }
}

// The condition of what was hit. Rubble falls on things all over the city, so it
// takes a place in the picture, or a shot of the player that landed there just now.
const SIGHT=350,SPLASH=12
const inPicture=(p,view)=>p.distanceTo(view.eye)<SIGHT&&!!projectSight(p,view)
export function makeContactText(){
  let latest=null,shown=null,own=false
  return ({response:r,view,strikes})=>{
    const contact=r?.contact
    if(contact!==latest){
      latest=contact
      const shot=!!contact&&strikes.some(s=>s.p.distanceTo(contact.p)<SPLASH)
      // A hit that nobody sees leaves the one that is being shown alone.
      if(!contact||shot||inPicture(contact.p,view)){shown=contact;own=shot}
    }
    if(!shown||shown.until<=r.arena.time||!own&&!inPicture(shown.p,view))return ''
    const {kind,hp,maxHp,failing}=shown
    return unitName(kind)+(hp<=0?'  /  Destroyed':failing?'  /  Losing control':'  /  '+Math.ceil(100*hp/maxHp)+'%')
  }
}
