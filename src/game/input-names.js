// What the keys and buttons are called on the device that the player used last.

// Keys of older versions. They go on working without a word where nothing is in their way,
// and they go in the next version. Beside each stands the one that does the same today,
// and that is the one which a text names, see inputLabel(). Nothing stands beside those
// that only menus still name, and beside what the game does by itself.
export const OLD={
  Digit8:'Digit6',Digit9:'Digit6',Digit0:'Digit7',          // axe, shotgun, charges
  KeyM:'Tab',KeyO:'Tab',KeyI:'Tab',KeyU:'Tab',KeyB:'Tab',   // pages of the window
  KeyR:'Tab',KeyV:'Tab',                                    // the plaza, and out of sight: both are on the map
  KeyZ:'KeyE',KeyY:'Second',KeyH:'KeyK',KeyP:'Escape',
  KeyN:'',KeyG:'',KeyJ:'',KeyL:'',                          // mask, light, frame times, mouse
  Enter:'',ArrowUp:'',ArrowDown:'',ArrowLeft:'',ArrowRight:''
}

// `Fire` is the left mouse button and `Second` the right one.
const keyboard={
  Fire:'Click',Second:'Right click',Look:'Mouse',Move:'WASD',Tools:'1–7',Escape:'Esc',ShiftLeft:'Shift',ShiftRight:'Shift',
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
// Each key with the button that does the same, see KEYS in gamepad.js.
const buttons={
  Space:0,KeyC:1,KeyE:2,Tools:3,Second:6,Fire:7,Tab:8,KeyP:9,ShiftLeft:10,ShiftRight:10,KeyX:11,
  KeyT:CROSS+'↑',KeyK:CROSS+'↓',KeyN:CROSS+'←',KeyG:CROSS+'→',Move:'Left stick',Look:'Right stick',
  // Only an aircraft names this key in a prompt, for its flares, and only menus these.
  KeyF:4,Enter:0,Escape:1,Arrows:CROSS.trim(),Before:4,After:5
}
const shown={pad:null,last:'xbox'}

export function padName(id=''){
  if(/054c|sony|playstation|dualshock|dualsense/i.test(id))return 'sony'
  return /057e|nintendo|joy-?con|switch/i.test(id)?'nintendo':'xbox'
}
// `family` is one of the above, null for mouse and keyboard.
export function showDevice(family){
  shown.pad=family
  if(family)shown.last=family
  globalThis.document?.body?.classList.toggle('padded',!!family)
}
export const padShown=()=>shown.pad!==null
// The gamepad in use, or the last one.
export const padFamily=()=>shown.last

// The name of a key like 'KeyE' for a prompt: "E", or "Ⓧ" while a gamepad is in use.
// `Fire`, `Second`, `Move`, `Look` and `Tools` have names as well. A key without a
// button keeps its own name, since the keyboard always works too.
export const inputLabel=key=>labelOn(shown.pad,key)
// The same for a certain device: a family of gamepads, or null for mouse and keyboard.
export function labelOn(family,key){
  const today=OLD[key]||key,names=families[family],button=names&&(buttons[key]??buttons[today])
  if(button===undefined||!names)return keyboard[today]??today.replace(/^(Key|Digit)/,'')
  return typeof button==='number'?names[button]:button
}
