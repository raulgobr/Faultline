// What the keys and buttons are called on the device that the player used last.

const keyboard={
  Fire:'Click',Look:'Mouse',Move:'WASD',Tools:'1–0',Escape:'Esc',ShiftLeft:'Shift',ShiftRight:'Shift',
  ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'
}
// The numbers are those of the standard layout. A letter in a ring is a button of
// the pad, a plain one is a key.
const families={
  xbox:['Ⓐ','Ⓑ','Ⓧ','Ⓨ','LB','RB','LT','RT','Back','Start','LS','RS'],
  sony:['✕','○','□','△','L1','R1','L2','R2','Create','Options','L3','R3'],
  nintendo:['Ⓑ','Ⓐ','Ⓨ','Ⓧ','L','R','ZL','ZR','−','+','LS','RS']
}
const CROSS='D-pad '
// Each key with the button that does the same, see KEYS in gamepad.js. Two numbers
// are pressed together: the wheel and the cross.
const buttons={
  Space:0,KeyC:1,KeyZ:2,Tools:3,KeyE:6,Fire:7,KeyM:8,KeyP:9,ShiftLeft:10,ShiftRight:10,KeyX:11,
  KeyT:CROSS+'↑',KeyY:CROSS+'↓',KeyN:CROSS+'←',KeyG:CROSS+'→',Move:'Left stick',Look:'Right stick',
  KeyV:'↑',KeyB:'↓',KeyQ:'←',KeyK:'→',
  // Only an aircraft names this key in a prompt, for its flares, and only menus these.
  KeyF:4,Enter:0,Escape:1,Arrows:CROSS.trim()
}
const together=new Set(['KeyV','KeyB','KeyQ','KeyK'])
const shown={pad:null}

export function padName(id=''){
  if(/054c|sony|playstation|dualshock|dualsense/i.test(id))return 'sony'
  return /057e|nintendo|joy-?con|switch/i.test(id)?'nintendo':'xbox'
}
// `family` is one of the above, null for mouse and keyboard.
export function showDevice(family){
  shown.pad=family
  globalThis.document?.body?.classList.toggle('padded',!!family)
}
export const padShown=()=>shown.pad!==null

// The name of a key like 'KeyE' for a prompt: "E", or "LT" while a gamepad is in
// use. `Fire`, `Move`, `Look` and `Tools` have names as well. A key without a
// button keeps its own name, since the keyboard always works too.
export function inputLabel(key){
  const names=families[shown.pad],button=names&&buttons[key]
  if(button===undefined||!names)return keyboard[key]??key.replace(/^(Key|Digit)/,'')
  if(together.has(key))return names[3]+' + '+button
  return typeof button==='number'?names[button]:button
}
