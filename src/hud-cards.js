// Cards on the right, under the stars: what is going on in the city right now. A
// system of the arena offers one with hud(), see systems.js:
//   {id,title,text,bar:0..1,timer:seconds,tone:'info'|'warn'|'good'|'bad'}
// All but id and title may be missing. The systems are asked a few times a second.
// Three elements are made once and used again, and nothing is written to the page
// unless it has changed, so that no picture has to wait for a new layout.
const ASK=.2              // seconds
const MOST=3
const STEPS=100           // of a bar
const URGENCY={bad:0,warn:1,info:2,good:3}
export const toneOf=tone=>tone in URGENCY?tone:'info'
// What a mission asks for is written nowhere else, so its card always has a place.
const STAYS='mission'

// The most urgent first. Equal ones keep the order in which the city lists them,
// so that they do not change places all the time.
export function choose(cards,most=MOST){
  const list=cards.filter(card=>card?.title).sort((a,b)=>URGENCY[toneOf(a.tone)]-URGENCY[toneOf(b.tone)])
  const at=list.findIndex(card=>card.id===STAYS)
  if(at>=most)list.splice(most-1,0,list.splice(at,1)[0])
  return list.slice(0,most)
}
export function clockText(seconds){
  const t=Math.max(0,Math.ceil(seconds))
  return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
}

const write=(node,text)=>{if(node.textContent!==text)node.textContent=text}
const show=(node,on)=>{if(node.hidden===on)node.hidden=!on}

function makeCard(node){
  const [title,clock,text,bar]=node.children,fill=bar.firstElementChild
  let tone='',share=-1
  return card=>{
    show(node,!!card)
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

export function makeCards(){
  const box=document.getElementById('cards')
  box.innerHTML='<div class="card" hidden><strong></strong><span class="card-clock"></span><p></p><span class="card-bar"><i></i></span></div>'.repeat(MOST)
  const cards=[...box.children].map(makeCard),none=[]
  let last=-Infinity
  // `time` in seconds. It begins again with every run.
  return (arena,time)=>{
    if(time>=last&&time<last+ASK)return
    last=time
    const list=arena?.systems?choose(arena.systems.map(a=>a.hud?.()??null)):none
    cards.forEach((draw,i)=>draw(list[i]))
  }
}
