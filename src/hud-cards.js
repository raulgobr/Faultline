// The one card under the stars: the nearest danger, or what helps with the thing that the
// player is doing right now. A system of the arena offers a card with hud(), see systems.js:
//   {id,title,text,bar:0..1,timer:seconds,tone:'info'|'warn'|'good'|'bad'}
// All but id and title may be missing. The systems are asked a few times a second. What a
// mark, the news or the goal say already has no card, and neither has what only reports.
const ASK=.2              // seconds
const STEPS=100           // of a bar
const TONES=new Set(['info','warn','good','bad'])
export const toneOf=tone=>TONES.has(tone)?tone:'info'
// What can hurt the player, in this order if two are equally bad.
const DANGERS=['missile','reactor','dam','flood','disaster','quarry','boss']
// What he has in hand, how the thing works that he sits in, and how far his fire has come.
const HELPS=['charges','flight','cableway','wildfire']
const NONE=Infinity

const isDanger=card=>card.tone==='bad'||card.tone==='warn'
function rankOf(card){
  const danger=DANGERS.indexOf(card.id)
  if(danger>=0)return isDanger(card)?danger+(card.tone==='bad'?0:DANGERS.length):NONE
  const help=HELPS.indexOf(card.id)
  return help<0?NONE:2*DANGERS.length+help
}
export function choose(cards){
  let best=null,least=NONE
  for(const card of cards){
    const rank=card?.title?rankOf(card):NONE
    if(rank<least){least=rank;best=card}
  }
  return best
}

// A missile is no system. Whoever flies has the warning on his own panel, with the flares.
function missile({response},craft,key){
  const away=response?.incoming
  return away<Infinity&&!craft?.wings?{id:'missile',title:`Missile ${Math.round(away/10)*10} m`,text:`Hold ${key('KeyX')} and shoot it down.`,tone:'bad'}:null
}
// Everybody feels an earthquake, and there is nothing to be done about it. Goliath is the
// goal itself in the last act.
const told=(system,arena)=>system.name==='disasters'&&system.active?.kind==='quake'||system.name==='boss'&&arena.goal?.about==='act'
function cardsOf(arena,craft,key){
  const list=[missile(arena,craft,key)]
  for(const system of arena.systems??[])if(system.hud&&!told(system,arena))list.push(system.hud())
  return list
}

export function clockText(seconds){
  const t=Math.max(0,Math.ceil(seconds))
  return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
}
const write=(node,text)=>{if(node.textContent!==text)node.textContent=text}
const show=(node,on)=>{if(node.hidden===on)node.hidden=!on}

// Draws cards on a node with a title, a clock, a text and a bar. Nothing is written to the
// page unless it has changed, so that no picture has to wait for a new layout.
export function makeCard(node){
  const [title,clock,text,bar]=node.children,fill=bar.firstElementChild
  let tone='',share=-1
  return card=>{
    if(!card)return
    const next=toneOf(card.tone)
    if(next!==tone)node.dataset.tone=tone=next
    write(title,card.title)
    write(text,card.text??'')
    const ticks=Number.isFinite(card.timer),fills=Number.isFinite(card.bar)
    show(clock,ticks)
    if(ticks)write(clock,clockText(card.timer))
    show(bar,fills)
    if(!fills)return
    const now=Math.round(Math.min(1,Math.max(0,card.bar))*STEPS)/STEPS
    if(now!==share)fill.style.transform='scaleX('+(share=now)+')'
  }
}

// Returns the card of this moment or null. `time` in seconds, and it begins again with
// every run.
export function makeCards(){
  const draw=makeCard(document.getElementById('danger'))
  let last=-Infinity,card=null
  return (arena,time,craft,key)=>{
    if(time>=last&&time<last+ASK)return card
    last=time
    card=arena?choose(cardsOf(arena,craft,key)):null
    draw(card)
    return card
  }
}
