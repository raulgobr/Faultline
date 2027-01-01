import {clockText} from './hud-cards.js'

// What the player can lose, see game/haul.js: the number under the stars while he is
// hunted, the line that tells why a star came or when the last one goes, and what the
// pause page and the title page say about his points.
const $=id=>document.getElementById(id)
const write=(node,text)=>{if(node.textContent!==text)node.textContent=text}
const show=(node,on)=>{if(node.hidden===on)node.hidden=!on}
const fmt=new Intl.NumberFormat('en-US')

const OUTCOME=2.5         // seconds that the number stays after the hunt
const PULSE=.12           // seconds that a change stands out before it eases back
const BEAT=.045,PART=.35  // seconds between two numbers on the way, and how far each goes
const TOLD=7              // seconds that the reason for a star is on the screen

// The next number between the two. It is a whole one, and the last one always arrives.
const toward=(from,to)=>from+Math.sign(to-from)*Math.ceil(Math.abs(to-from)*PART)

export function makeHaul(){
  const box=$('haul'),number=$('haul-worth'),rate=$('haul-factor')
  let shown=0,factor=0,tone='',wrote=-Infinity,until=-Infinity,raised=false
  function leave(){
    shown=factor=0
    wrote=until=-Infinity
    write(number,'0')
  }
  // `time` is the clock of the run in seconds. The page is written to only when one of
  // the values has changed.
  return (arena,time)=>{
    const haul=arena?.haul,last=haul?.last,since=last?arena.time-last.at:Infinity
    const over=!haul?.hunted&&since>=0&&since<OUTCOME
    const on=over||!!haul?.hunted
    show(box,on)
    if(time<wrote||!on&&factor)leave()
    if(!on)return
    // The factor ends with the hunt, but it still belongs to the number that stays.
    if(!over&&haul.factor!==factor){
      if(factor&&haul.factor>factor)until=time+PULSE
      factor=haul.factor
      write(rate,'×'+factor.toFixed(2))
    }
    const next=!over?'':last.kind==='half'?'bad':'good'
    if(next!==tone){
      box.dataset.tone=tone=next
      if(tone)until=time+PULSE
      // The next hunt has begun meanwhile, with nothing in it.
      else write(number,fmt.format(shown=0))
    }
    if((time<until)!==raised)box.classList.toggle('raised',raised=!raised)
    const to=over?last.points:haul.worth
    if(shown===to||time-wrote<BEAT)return
    wrote=time
    write(number,fmt.format(shown=toward(shown,to)))
  }
}

// One line under the haul, as [text,tone]. Something in the air comes before everything.
// While nobody sees the player, it matters most how long that has to go on. A new star
// first says why it came, and after that what the city sends.
export function lineOf(response){
  if(!response)return ['','']
  const {label='',incoming,unseen,reason,reasonAt,arena}=response
  if(incoming<Infinity)return [label,'alarm']
  if(unseen<Infinity)return [(label==='Searching'?'Unseen':label)+' · safe in '+clockText(unseen),'told']
  return reason&&arena.time-reasonAt<TOLD?[reason,'told']:[label,'']
}

const count=(n,word)=>(n?fmt.format(n):'no')+' '+word+(n===1?'':'s')
// The two lines of the pause page. In a time attack nothing can be lost.
export function pauseLines(score,haul){
  if(score?.mode==='rush')return ['This run: '+fmt.format(score.total)+' damage','']
  if(!haul)return ['','']
  const {safe,hunted,worth}=haul
  return [`This run: ${count(safe,'point')} ${safe===1?'is':'are'} safe${safe?'':' yet'}`,
    hunted&&worth?`Haul: ${count(worth,'point')}, not safe yet. Restart, leave or start a mission, and half of it is lost.`:'']
}
// The title page. Somebody who has never played learns there what comes first.
export const titleLine=last=>last?
  `Last run: ${count(last.points,'point')}, ${count(last.stars,'star')}, ${count(last.buildings,'building')}`:
  'One tower is marked. Two shots bring it down.'
