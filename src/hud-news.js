import {clamp} from './game/common.js'
import {toneOf} from './hud-cards.js'

// The one line that tells the player something, in the upper middle: what happened, and
// what follows from it. It says one thing at a time. An answer to a key stands at once.
// All the rest comes by its importance. What had to make room before anybody could read
// it comes back, unless it is no news any more.
const $=id=>document.getElementById(id)
const write=(node,text)=>{if(node.textContent!==text)node.textContent=text}
const show=(node,on)=>{if(node.hidden===on)node.hidden=!on}

// What comes first, how many of a kind may wait, and for how many seconds that is still
// news. A danger is soon over, or there is a card for it by then.
const KINDS={
  danger:{rank:0,most:2,fresh:7},
  news:{rank:1,most:3,fresh:20},
  chain:{rank:1,most:1,fresh:8},
  hint:{rank:2,most:1,fresh:12}
}
// Nothing stands for longer than it takes to read it, in seconds.
const NOTICED=1.1,WORD=.3,LEAST=2.2,MOST=6
const ENOUGH=.7           // share of that after which it need not come back
const GAP=.5              // seconds. With more between two pictures the line was not in sight

export const readingTime=text=>clamp(NOTICED+WORD*text.trim().split(/\s+/).length,LEAST,MOST)
const wasRead=note=>note.seen>=ENOUGH*note.long
const hadItsTime=note=>note.seen>=note.long
// What has had its time makes room for everything else. Equals come in their turn.
const before=(a,b)=>hadItsTime(a)-hadItsTime(b)||KINDS[a.kind].rank-KINDS[b.kind].rank||a.turn-b.turn

// The city sends {text,sub,tone}, and its bad news is a danger. Everybody else says what
// `kind` it is and has no tone of its own.
const makeNote=({kind,text='',sub='',key='',tone})=>({kind:kind??(tone==='bad'?'danger':'news'),text,sub,key,
  tone:kind?'':toneOf(tone),turn:0,waited:0,seen:0,long:readingTime(text+' '+sub)})
// On a touch screen there are no keys to name.
const capOf=(code,touch,name)=>touch?'':name(code)

// Writes to the page only what has changed.
function makeLine(){
  const node=$('news'),[cap,title,effect]=node.children
  let last=null,key='',text='',sub=''
  // Both parts stand on one line where they fit, and below each other where they do not.
  function fold(){
    node.classList.remove('two')
    if(node.scrollWidth>node.clientWidth)node.classList.add('two')
  }
  window.addEventListener('resize',fold)
  return (note,touch,name)=>{
    if(!note){
      last=null
      return show(node,false)
    }
    const fresh=note!==last,called=note.key&&capOf(note.key,touch,name)
    if(!fresh&&key===called&&text===note.text&&sub===note.sub)return
    last=note
    node.dataset.kind=note.kind
    node.dataset.tone=note.tone
    write(cap,key=called)
    show(cap,!!key)
    write(title,text=note.text)
    write(effect,sub=note.sub)
    show(effect,!!sub)
    show(node,true)
    fold()
    // A chain that counts up stays where it is, and an answer may not take its time.
    if(fresh&&note.kind!=='answer')node.animate?.([{opacity:.2},{opacity:1}],180)
  }
}

export function makeNews(){
  const draw=makeLine(),queue=[]
  // This one stands for as long as buildings take each other down.
  const chain=makeNote({kind:'chain'})
  let now=null,answer=null,timer,last=0,wall=0,turns=0,silent=false
  // `note` is {text,sub,tone} or {kind,text,sub,key}, and all but the text may be missing.
  // While the map is open nobody reads this line but the city goes on. So the clock on the
  // wall tells how old it is.
  function add(note){
    if(!note?.text||queue.some(a=>a.text===note.text&&a.sub===(note.sub??'')))return
    const made=Object.assign(makeNote(note),{turn:++turns,waited:(wall-performance.now())/1000})
    queue.push(made)
    const waiting=queue.filter(a=>a!==now&&a.kind===made.kind)
    if(waiting.length>KINDS[made.kind].most)queue.splice(queue.indexOf(waiting[0]),1)
  }
  // What the last building of a chain has paid, see game/pay.js. A chain that is over
  // before anybody could read of it is told afterwards.
  function count({score}){
    const {buildings}=score.chainTime>0&&score.chain||{}
    if(!buildings&&chain.text&&!wasRead(chain))add(chain)
    const text=buildings?'Chain of '+buildings+' buildings':'',sub=!buildings?'':buildings>2?'triple pay':'double pay'
    if(chain.text===text&&chain.sub===sub)return
    // What counts up in sight goes on. Out of sight it has to be read once more.
    if(chain!==now)Object.assign(chain,{turn:++turns,seen:0})
    Object.assign(chain,{text,sub,long:readingTime(text+' '+sub)})
  }
  function age(passed){
    if(now)now.seen+=Math.min(passed,GAP)
    for(let i=queue.length;i--;){
      const note=queue[i]
      if(note!==now&&!silent)note.waited=Math.max(0,note.waited+passed)
      if(note===now?note.seen>=note.long:note.waited>KINDS[note.kind].fresh)queue.splice(i,1)
    }
  }
  function choose(){
    let best=answer
    if(!answer&&!silent){
      if(chain.text)best=chain
      for(const note of queue)if(!best||before(note,best)<0)best=note
    }
    if(best===now)return
    // What has been read is done. What was covered too early begins anew later.
    if(now&&!wasRead(now))now.seen=0
    else if(queue.includes(now))queue.splice(queue.indexOf(now),1)
    now=best
  }
  return {
    add,
    get answering(){return answer?.text??''},
    // Whether there is a line on the screen.
    get standing(){return !!(answer??now)},
    // Stands at once, also where no run goes on. `time` in milliseconds, Infinity until
    // the next answer. Without a text the line is empty until the next picture of the run.
    answer(text,time=1000*readingTime(text)){
      clearTimeout(timer)
      answer=text?makeNote({kind:'answer',text}):null
      draw(answer)
      if(text&&time<Infinity)timer=setTimeout(()=>{answer=null;draw(null)},time)
    },
    clear(){
      queue.length=0
      chain.text=''
      now=null
      if(!answer)draw(null)
    },
    // Every picture of the run. `name` tells how a key is called.
    step(state,touch,name){
      const {time,response}=state,passed=Math.max(0,time-last)
      last=time
      wall=performance.now()
      // Nobody reads while the reactor goes up. What happens meanwhile is told afterwards.
      silent=!!response?.arena?.reactor?.blinds
      age(passed)
      count(state)
      choose()
      draw(now,touch,name)
    }
  }
}
