import {AUTO,choices,lighting} from './looks.js'
import {clamp} from './common.js'
import {DIFFICULTIES} from './difficulty.js'

// Everything the player can choose. Stored as one record in the browser.
export const prefsKey='faultline.prefs.v1'
export const qualities=[['auto','Auto'],['high','High'],['medium','Medium'],['low','Low']]
// `since` is the version that wrote the record, `look` the light of the free sandbox,
// `start` the place where a run begins, '' for the plaza, `mask` whether the dust mask goes
// on by itself, and `times` shows the frame times.
export const defaults={since:16,difficulty:'easy',look:AUTO,volume:.6,music:.5,sensitivity:1,quality:'auto',scale:1,sharpen:true,
  fov:72,muted:false,fps:true,targets:true,vibration:true,start:'',mask:true,times:false}
export const ranges={volume:[0,1,.05],music:[0,1,.05],sensitivity:[.25,2.5,.05],fov:[55,95,1],scale:[.5,1.5,.05]}

// Accept only known names with sensible values. A damaged or older record
// must never keep the game from starting.
export function restore(saved){
  const out={...defaults}
  if(!saved||typeof saved!=='object')return out
  for(const [name,value] of Object.entries(saved)){
    if(!Object.hasOwn(defaults,name)||typeof value!==typeof defaults[name])continue
    if(ranges[name]){
      const [low,high]=ranges[name]
      if(Number.isFinite(value))out[name]=clamp(value,low,high)
    }else out[name]=value
  }
  // Up to 0.7.5 automatic detail was a separate switch, on by default.
  if('adaptive' in saved&&(saved.adaptive||!qualities.some(([id])=>id===saved.quality)))out.quality='auto'
  if(!qualities.some(([id])=>id===out.quality))out.quality='auto'
  // Up to 0.15 every record held the daylight that the game began with, chosen or not.
  // It gives way to the light that changes, once: the next record knows its version.
  if(!('since' in saved)&&out.look===lighting().id)out.look=AUTO
  if(!choices.some(({id})=>id===out.look))out.look=defaults.look
  if(!Object.hasOwn(DIFFICULTIES,out.difficulty))out.difficulty=defaults.difficulty
  return out
}
