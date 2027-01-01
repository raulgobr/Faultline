import {payOf} from './pages.js'

// The page after the end of a run. It tells how the city went, from the first district to
// Goliath or the reactor, what that was worth and which records fell, and it leads into the
// next city. The numbers come from arena.ending.result, see ending.js.
const ROWS=[['districts','Districts'],['buildings','Buildings'],['floors','Floors'],['chain','Longest chain'],
  ['bridges','Bridges'],['army','Army'],['out','People who got out'],['best','Best haul']]
const TITLES={goliath:'Goliath is down',reactor:'Meltdown',both:'Nothing is left'}
const REASONS={goliath:'for Goliath',reactor:'for the reactor',both:'for both'}
// One is in a town, but on a pier and at a fort.
const WAYS={power:'on',pier:'on',airport:'on',airfield:'on',highmoor:'on',fort:'at',docks:'at',refinery:'at',concourse:'at'}
const LOWEST=-50          // metres: Goliath waits under the city until he is called
const GROWS=3             // from this city on the hunt does not grow any more, see difficulty.js
const fmt=new Intl.NumberFormat('en-US')

// Where he lies, as the end of the sentence.
function placeOf({boss,districts}){
  const d=boss?.p?.y>LOWEST?districts?.near(boss.p.x,boss.p.z):null
  return d?` ${WAYS[d.id]??'in'} ${d.name}`:''
}
// The beginning, what came after it, and the end.
export function storyOf(arena,{how}){
  const fallen=(arena.districts?.list??[]).filter(d=>d.down).sort((a,b)=>a.at-b.at),rest=fallen.length-1
  const begin=rest<0?'No district had fallen yet.':!rest?`Only ${fallen[0].name} had fallen.`:
    `${fallen[0].name} fell first, and ${rest>1?rest+' more districts':'one more district'} followed.`
  const end={goliath:`Goliath fell${placeOf(arena)}.`,reactor:'Then the reactor on Dynamo Flats went up.',
    both:`Goliath fell${placeOf(arena)}. The reactor went up with him.`}[how]
  return begin+' '+end
}
// What beats an earlier run. The first one has nothing to beat.
const beaten=(records,result)=>ROWS.map(([id])=>id).filter(id=>records?.[id]>0&&result[id]>records[id])

// What the page shows. It is asked for once, because the records change with it.
export function conclude(arena,career){
  const {result}=arena.ending,page={...result,story:storyOf(arena,result),marks:beaten(career.records,result)}
  career.record?.(result)
  return page
}

const rowOf=(id,label,n,isRecord)=>`<div class="${isRecord?'best':''}" data-row="${id}">
  <dt>${label}${isRecord?' <em>New record</em>':''}</dt><dd>${fmt.format(n||0)}</dd></div>`
export function resultPage(root,{how,factor,points,seconds,city=1,story,marks=[],...numbers}){
  const write=(id,text)=>{root.querySelector('#'+id).textContent=text}
  const minutes=Math.max(1,Math.round(seconds/60))
  write('end-city',`City ${city} in ${minutes} minute${minutes>1?'s':''}`)
  write('end-title',TITLES[how])
  write('end-story',story)
  write('end-points',fmt.format(points))
  write('end-factor',`×${factor} ${REASONS[how]}`)
  write('end-next',`City ${city+1} pays ${payOf(city+1)}${city<GROWS?' and sends one more of them with every star':''}.`)
  root.querySelector('#end-rows').innerHTML=ROWS.map(([id,label])=>rowOf(id,label,numbers[id],marks.includes(id))).join('')
}
