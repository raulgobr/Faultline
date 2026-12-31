// All views share one set of render targets, textures and shaders.
// `climate` holds evening light, cloud cover, wetness and strength of the sun
// (at night: of the moon). `night` tells how far the lamps, windows and
// headlights are on, `storm` how much of a thunderstorm there is, both 0 to 1.
export const looks=[
  {id:'day',name:'A · Clear daylight',sun:[-.13,.94,.37],climate:[0,0,0,1.05],night:0,storm:0},
  {id:'gold',name:'B · Golden hour',sun:[.817,.242,-.571],climate:[1,0,.32,.98],night:0,storm:0},
  {id:'rain',name:'C · After rain',sun:[.31,.76,-.55],climate:[0,1,1,.115],night:0,storm:0},
  {id:'night',name:'D · Night',sun:[-.46,.57,-.68],climate:[1,.2,.4,.1],night:1,storm:0},
  {id:'storm',name:'E · Thunderstorm',sun:[.36,.62,.7],climate:[.3,1,1,.06],night:.6,storm:1}
]
export function lighting(id){
  return looks.find(look=>look.id===id)??looks[0]
}
