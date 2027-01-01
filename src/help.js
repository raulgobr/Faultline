import {labelOn,padFamily} from './game/input-names.js'
import {SLOTS} from './game/slots.js'

// The page "Controls": the 24 inputs on one screen, and what differs in a vehicle. Both
// lists are on it, for keyboard and mouse and for a gamepad, and pad.css shows the one of
// the device in hand. Keys of older versions still work, but nothing names them here.
const KEYBOARD=[
  ['Move',[
    ['Walk or fly',['Move']],
    ['Look around',['Look']],
    ['Faster',['ShiftLeft']],
    ['Take off, rise',['Space']],
    ['Sink, land',['KeyC']]
  ]],
  ['Fight',[
    ['Fire',['Fire']],
    ['Grab, throw, set off charges',['Second']],
    ['Aim at the worst threat, hold to stay on it',['KeyX']],
    ['Slow motion',['KeyT']],
    ['Next tool',['Wheel']]
  ]],
  ['Tools',SLOTS.map(({name,tools},i)=>[name+(tools.length>1?', again for the next blade':''),['Digit'+(i+1)]])],
  ['City',[
    ['Get in and out, grab, start an operation',['KeyE']],
    ['Map, career, numbers',['Tab']],
    ['Picture, with Shift hide the screen',['KeyK']],
    ['Pause',['Escape']]
  ]]
]
const GAMEPAD=[
  ['Move',[
    ['Walk or fly',['Move']],
    ['Look around',['Look']],
    ['Faster',['ShiftLeft']],
    ['Take off, rise',['Space']],
    ['Sink, land',['KeyC']]
  ]],
  ['Fight',[
    ['Fire',['Fire']],
    ['Grab, throw, set off charges',['Second']],
    ['Aim at the worst threat, again to let go',['KeyX']],
    ['Slow motion',['KeyT']],
    ['Next tool, hold for all seven',['Tools']],
    ['Tool before or after',['Before','After']]
  ]],
  ['City',[
    ['Get in and out, grab, start an operation',['KeyE']],
    ['Map, career, numbers',['Tab']],
    ['Picture',['KeyK']],
    ['Pause',['KeyP']]
  ]]
]
// Everything else stays the same in there.
const VEHICLES=[
  ['Car',[['Second','horn or siren'],['Space','handbrake']]],
  ['Tank',[['Second','machine gun']]],
  ['Boat',[['Space','horn']]],
  ['Helicopter',[['Second','nose gun'],['KeyF','flares']]],
  ['Jet',[['Space','lifts off at 225 km/h'],['Second','bombs'],['KeyF','flares']]]
]

const table=(title,rows)=>`<section class="keys"><h3>${title}</h3><ul>${rows
  .map(([name,text])=>`<li><span>${name}</span><span>${text}</span></li>`).join('')}</ul></section>`
function guide(name,groups,family){
  const key=code=>`<kbd>${labelOn(family,code)}</kbd>`
  const vehicles=VEHICLES.map(([vehicle,parts])=>[vehicle,parts.map(([code,does])=>key(code)+' '+does).join(' &nbsp; ')])
  return `<div class="guide ${name}">${groups.map(([title,rows])=>
    table(title,rows.map(([does,codes])=>[does,codes.map(key).join('')]))).join('')}${table('In a vehicle',vehicles)}</div>`
}

// `icon` draws a picture of ui.js by its name, `buttons` are the touch controls.
export function controlsPage(touch,icon,buttons){
  if(touch)return `<p class="tip">Drag on the left side to move and on the right side to look. Tap a tool to take it.</p>
    <ul class="touch-guide">${buttons.map(([,image,label])=>`<li>${icon(image)}${label}</li>`).join('')}</ul>`
  return guide('key-guide',KEYBOARD,null)+guide('pad-guide',GAMEPAD,padFamily())
}
