// The three views share one set of render targets, textures and shaders.
// The last four values control evening light, cloud cover, wetness and sun.
export const looks=[
  {id:'day',name:'A · Clear daylight',sun:[-.13,.94,.37],climate:[0,0,0,1.05]},
  {id:'gold',name:'B · Golden hour',sun:[.817,.242,-.571],climate:[1,0,.32,.98]},
  {id:'rain',name:'C · After rain',sun:[.31,.76,-.55],climate:[0,1,1,.115]}
]
export function lighting(id){
  return looks.find(look=>look.id===id)??looks[0]
}
