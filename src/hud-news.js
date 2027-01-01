import {CENTRAL,NATURE,NORTH,areaAt,landAt} from './game/world.js'
import {countryName,sightAt} from './game/country-places.js'
import {toneOf} from './hud-cards.js'

// What the HUD announces: news in the upper middle, one after the other, and the
// name of the district that the player has just come to.
const $=id=>document.getElementById(id)
const write=(node,text)=>{if(node.textContent!==text)node.textContent=text}
const show=(node,on)=>{if(node.hidden===on)node.hidden=!on}

const SHOWN=4,HURRIED=2.2 // seconds for one piece of news, and with more to come
const WAITING=3           // so many wait at most. Old news is no news

export function makeBanner(){
  const node=$('banner'),[title,sub]=node.children,queue=[]
  let now=null,since=0
  const same=(a,b)=>a.text===b.text&&(a.sub??'')===(b.sub??'')
  function next(time){
    now=queue.shift()??null
    since=time
    show(node,!!now)
    if(!now)return
    node.dataset.tone=toneOf(now.tone)
    write(title,now.text)
    write(sub,now.sub??'')
    show(sub,!!now.sub)
  }
  return {
    // `note` is {text,sub,tone}, the last two may be missing.
    add(note){
      if(!note?.text||now&&same(now,note)||queue.some(other=>same(other,note)))return
      if(queue.length>=WAITING)queue.shift()
      queue.push(note)
    },
    // The clock of the run, so that nothing goes by while the game is paused.
    step(time){
      if(now?time-since>=(queue.length?HURRIED:SHOWN)||time<since:queue.length>0)next(time)
    },
    clear(){
      queue.length=0
      if(now)next(0)
    }
  }
}

const LOOK=.5             // seconds between two looks. Twice the same counts
const STAYS=4             // seconds that a name is on the screen
const AGAIN=25            // before the same one is worth telling again
const mainland=new Map([[CENTRAL,'Breakwater'],[NORTH,'Northbank']])
// Out in the country it is a summit, a lake or a range of hills, also on the road
// through it.
const countryAt=(x,z)=>z<NATURE.bottom&&(landAt(x,z)||sightAt(x,z))?countryName(x,z).zone:''
export const districtAt=(x,z)=>areaAt(x,z)?.name??mainland.get(landAt(x,z))??countryAt(x,z)

export function makePlace(){
  const node=$('place'),text=node.lastElementChild,told=new Map()
  let last=-Infinity,here='',seen='',until=-Infinity
  return (x,z,time)=>{
    if(time<last){
      // A new run begins at the plaza. Nobody has to be told.
      here=seen=''
      until=-Infinity
      told.clear()
    }else if(time<last+LOOK)return
    last=time
    const name=districtAt(x,z),sure=name===seen
    seen=name
    if(name&&sure&&name!==here){
      const first=!here
      here=name
      if(!first&&!(time-told.get(name)<AGAIN)){
        write(text,name)
        until=time+STAYS
      }
      told.set(name,time)
    }
    show(node,time<until)
  }
}
