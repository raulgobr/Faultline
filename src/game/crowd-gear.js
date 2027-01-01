import {MAT} from './common.js'
import {CLOTH} from './crowd-rig.js'

// What sticks out of the clothes of a smooth body: headwear, pouches, what is
// carried on the back. Vests, belts and tape are painted on the body itself,
// see src/render/materials/people-gear.js. A model that was made for the work
// has all of this in its own mesh and gets nothing from here.
// Places are in the frame of the trunk, whose cloth lies .15 m in front of the
// spine and .1 m behind it, and in the frame of the skull.
const DARK=0x1a1b1d,POUCH=0x565a3c

export function equip(rig,frame,style,look){
  const width=style.width/.4
  if(look.tank){
    rig.put(frame,0,.24,-.19,.15,.36,.15,look.tank,'drum',0,MAT.METAL)
    rig.put(frame,0,.42,-.19,.15,.12,.15,look.tank,'ball',0,MAT.METAL)
    rig.put(frame,0,.07,-.185,.16,.06,.16,DARK,'drum',CLOTH)
    rig.put(frame,0,.495,-.18,.07,.045,.05,DARK,'trim',CLOTH)
  }
  if(look.pack)rig.put(frame,0,.27,-.195,.29*width,.42,.19,look.pack,'packBare',CLOTH)
  if(look.badge)rig.put(frame,.078*width,.375,.166,.044,.054,.012,look.badge,'trim',0,MAT.METAL)
  if(look.pouches){
    for(let k=-1;k<=1;k++)rig.put(frame,k*.088*width,.165,.189-.012*k*k,.076,.125,.046,POUCH,'trim',CLOTH)
    rig.put(frame,.1*width,.4,.163,.05,.1,.036,DARK,'trim',CLOTH)
  }
  if(look.holster){
    rig.put(frame,-.192*width,-.06,.02,.045,.18,.085,DARK,'trim',CLOTH)
    for(let k=-1;k<=1;k+=2)rig.put(frame,k*.1*width,.014,.152,.055,.06,.03,DARK,'trim',CLOTH)
  }
}
export function wearHat(rig,frame,{hat,hatColor}){
  if(hat==='muffs'){
    // Ear defenders: two cups and the band over the head.
    for(let s=-1;s<2;s+=2){
      rig.put(frame,s*.088,.005,-.012,.05,.088,.07,hatColor,'ball',0)
      rig.put(frame,s*.082,.07,-.012,.012,.12,.024,DARK,'trim',0)
    }
    rig.put(frame,0,.133,-.012,.16,.016,.026,DARK,'trim',0)
    return
  }
  if(hat==='cap')rig.put(frame,0,.085,.03,.2,.115,.3,hatColor,'cap',CLOTH)
  else if(hat==='combat')rig.put(frame,0,.055,-.004,.25,.2,.29,hatColor,'combat',CLOTH)
  else rig.put(frame,0,.09,0,.24,.13,.31,hatColor,'helmet',0)
}
