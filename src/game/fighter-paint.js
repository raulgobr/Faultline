import {ID,MAT as M} from './common.js'

// Colours of the jet and of what hangs under it, and the codes that tell
// materials/airframe.js which skin a part has. The code travels as `param` of a
// part in plain paint: region + 10 for two sprayed tones instead of one.
export const TOP=0x5b6165,SIDE=0x82888b,BELOW=0x989da0,RADOME=0x6f7579,CAP=0x17617a
export const STEEL=0x57524d,SOOT=0x0c0e10,SEAM=0x23292d,TINT=0x2b353b,DART=0xd9dbd6,BAND=0xb98a1e

// TOP, SIDE and UNDER are the three large meshes around the fuselage.
export const SKIN={CODE:600,TOP:0,SIDE:1,UNDER:2,SURFACE:3,STORE:4,RADOME:5,DART:6,HOT:7,
  MIDDLE:8.298}   // station of the middle of the large meshes, from the tip of the probe
const CAMOUFLAGE=10
const region={jetNose:SKIN.RADOME,jetTop:SKIN.TOP,jetSides:SKIN.SIDE,jetUnder:SKIN.UNDER,jetMouth:SKIN.STORE,jetPods:SKIN.STORE,
  jetFlapTop:SKIN.SURFACE,jetFlapTopL:SKIN.SURFACE,jetFlapLow:SKIN.SURFACE,jetFlapLowL:SKIN.SURFACE,
  jetTailTop:SKIN.SURFACE,jetTailTopL:SKIN.SURFACE,jetTailLow:SKIN.SURFACE,jetTailLowL:SKIN.SURFACE,
  jetRudder:SKIN.SURFACE,jetFinTop:SKIN.SURFACE,jetPetals:SKIN.HOT,dartBody:SKIN.DART,dartFins:SKIN.DART,
  jetLegNose:SKIN.STORE,jetLegMain:SKIN.STORE,jetLegMainL:SKIN.STORE,jetRocket:SKIN.DART,jetBomb:SKIN.DART}
// Seen from above and from the side the paint breaks up the outline. Below it is one tone.
const sprayed=new Set(['jetTop','jetSides','jetFlapTop','jetFlapTopL','jetTailTop','jetTailTopL','jetRudder'])

// Gives a part of the jet its skin. `tones` is false for the paint of a civil machine.
export function skinned(a,tones=true){
  if(a.mat!==M.PLAIN||region[a.shape]===undefined)return a
  a.param=SKIN.CODE+region[a.shape]+(tones&&sprayed.has(a.shape)?CAMOUFLAGE:0)
  return a
}
export const skinOf=(name,tones=true)=>skinned({mat:M.PLAIN,shape:name,q:ID,param:0},tones).param
