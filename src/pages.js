import {DIFFICULTIES} from './game/difficulty.js'
import {DISTRICTS} from './game/districts-list.js'
import * as gifts from './game/gifts.js'
import {qualities,ranges} from './game/settings.js'
import {icon} from './hud-icons.js'

// The pages before and between: title, pause and settings. Here is what stands on them, and
// ui.js shows them and hears their buttons. The page after the end is in result.js, the
// window with map and career in console.js. Styles are in pages.css.
const fmt=new Intl.NumberFormat('en-US')
export const count=(n,word)=>(n?fmt.format(n):'no')+' '+word+(n===1?'':'s')
// What a city of the tour pays. Each later one pays a quarter more.
export const payOf=city=>'×'+(1+.25*(city-1))
// Should difficulty.js know no price, these are the ones of the design.
const PAY={easy:1,medium:1.5,hard:2}

// `note` is small print under the name, `key` what opens the same without a mouse.
function button(label,graphic,command,{primary=false,note='',key=''}={}){
  return `<button class="choice${primary?' primary':''}" data-command="${command}">
    ${icon(graphic)}<span>${label}${note&&`<small>${note}</small>`}</span>${primary?icon('next'):key&&`<kbd>${key}</kbd>`}
  </button>`
}
// The free sandbox has switches and no career.
export function windowName(score){return score?.mode==='sandbox'?'Map and switches':'Map and career'}
const startRow=`<label id="start-row" class="choice" hidden>${icon('pin')}<span>Start at</span>
  <select id="start-at" name="start" aria-label="Where a run begins"></select></label>`
const options=button('Settings','settings','settings')+button('Controls','controls','controls')
export const lists={
  'main-list':button('Play','play','free',{primary:true})+startRow+
    button('Free sandbox','sandbox','sandbox',{note:'Everything open, no points'})+button('Career','upgrades','career')+options,
  'pause-list':button('Resume','play','resume',{primary:true})+button(windowName(),'pin','window',{key:'Tab'})+options+
    button('New city','retry','restart')+button('Title page','exit','menu'),
  'end-list':button('Next city','play','next',{primary:true})+button('Title page','exit','menu')
}

// Where a run begins: a place that the player has earned, or '' for the plaza.
const startsOf=career=>career&&gifts.startsOf?.(career)||[]
export const startOf=(career,{start})=>startsOf(career).slice(1).some(({id})=>id===start)?start:''
// One place is no choice, and takes no room.
export function offerStarts(row,select,career,{start}){
  const list=startsOf(career)
  row.hidden=list.length<2
  select.innerHTML=list.map(({id,name})=>`<option value="${id}"${id===start?' selected':''}>${name}</option>`).join('')
}

// The one line of the title page: how the last run went, and the district to take next. Each
// one gives something for good when it falls for the first time, so the rarest comes first.
// Somebody who has never played learns there what to begin with.
export function titleLine({last,fallen={}}={}){
  if(!last)return 'One tower is marked. Two shots bring it down.'
  const {districts=0,buildings,points}=last,times=({id})=>fallen[id]??0
  const next=DISTRICTS.reduce((best,d)=>times(d)<times(best)?d:best)
  return `Last run: ${districts?count(districts,'district'):count(buildings,'building')}, ${count(points,'point')}. Next: ${next.name}`
}
// What the pause page is about, as [above the title,what is safe,what is at stake].
export function pauseLines(score,haul,tour=1){
  if(score?.mode==='sandbox')return ['Free sandbox','Everything is open and nothing counts.','']
  const where=tour>1?`City ${tour} pays ${payOf(tour)}`:'Breakwater City'
  if(!haul)return [where,'','']
  const {safe,hunted,worth}=haul
  return [where,`This run: ${count(safe,'point')} ${safe===1?'is':'are'} safe${safe?'':' yet'}.`,
    hunted&&worth?`Haul: ${count(worth,'point')}, not safe yet. Leave now and half of it is lost.`:'']
}

const rows=prefs=>({
  range(key,title){
    const [low,high,step]=ranges[key]
    return `<label class="setting">${title}
      <input type="range" min="${low}" max="${high}" step="${step}" name="${key}" value="${prefs[key]}">
      <output id="${key}-value"></output></label>`
  },
  choice:(key,title,list)=>`<label class="setting">${title}
    <select aria-label="${title}" name="${key}">${list.map(([id,name])=>
      `<option value="${id}"${prefs[key]===id?' selected':''}>${name}</option>`).join('')}
    </select></label>`,
  toggle:(key,title)=>`<label class="setting">${title}
    <input type="checkbox" class="switch" name="${key}"${prefs[key]?' checked':''}></label>`
})
const levels=Object.entries(DIFFICULTIES).map(([id,{label,pay=PAY[id]}])=>[id,`${label}, pays ×${pay}`])
const section=(title,...lines)=>`<section><h3>${title}</h3>${lines.join('')}</section>`
export function settingsPage(prefs,compatibility){
  const {range,choice,toggle}=rows(prefs)
  const image=compatibility?['<p class="tip">Simple graphics are on. Turn on WebGL 2 in the browser for more.</p>']:
    [choice('quality','Quality',qualities),range('scale','Render scale'),toggle('sharpen','Sharpen image')]
  return `<div class="settings">
    ${section('Game',choice('difficulty','Difficulty',levels),toggle('mask','Mask by itself in dust'),toggle('targets','Mark enemies'),
      toggle('fps','Show FPS'),toggle('times','Show frame times'))}
    ${section('Sound',range('volume','Master volume'),range('music','Music'),toggle('muted','Mute audio'))}
    ${section('Camera',range('sensitivity','Look sensitivity'),range('fov','Field of view'),toggle('vibration','Gamepad vibration'))}
    ${section('Graphics',...image)}
    </div>
    <button id="defaults" class="link">Restore defaults</button>`
}
