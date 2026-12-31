// Dynamo Flats from where a walker stands: 2 to 15 metres from its machines.
const still=(name,eye,target,fov=63)=>({shot:name,eye,target,fov})
const group=steps=>Object.assign(steps,{areas:['power']})

export const powerClose=group([
  {aim:[[480,30,-330],[640,20,-330]]},{tick:700},
  still('pc-trafo',[696,1.8,-203.5],[702.5,2.9,-211],64),
  still('pc-trafo-near',[699.4,1.8,-207.3],[702.6,2.6,-210.6],60),
  still('pc-switch',[715.5,1.8,-248.5],[711,3.2,-237.5],66),
  still('pc-switch-near',[712.8,1.8,-232.2],[711.2,2.6,-236.6],62),
  still('pc-hall',[551.5,1.8,-428],[545,3.2,-440],66),
  still('pc-hall-near',[549.2,1.8,-436.6],[544.8,2.2,-441.4],60),
  still('pc-legs',[703.5,1.8,-411],[712,5,-404],70),
  still('pc-chimney',[628,1.8,-447],[622.5,8,-458],72),
  still('pc-pylon',[499.5,1.8,-343],[492.5,5,-350],70),
  still('pc-gas',[602,1.8,-296],[609,3.4,-305],70),
  still('pc-stacker',[529.5,1.8,-250.5],[520,4.8,-262],72),
  still('pc-belt',[525.6,1.7,-292],[519.4,1.2,-298],62),
  still('pc-crane',[485.5,1.8,-257],[476,5,-268],74),
  still('pc-fence',[688.6,1.6,-251],[684.6,1.6,-257],62),
  still('pc-boiler',[553.2,1.8,-446],[558,4,-458],70),
  still('pc-pipes',[549.4,1.8,-448],[550.7,9.6,-458],74)
])
