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
  still('pc-stack',[615,1.8,-441],[609,9,-433],72),
  still('pc-pylon',[499.5,1.8,-343],[492.5,5,-350],70),
  still('pc-cask',[571,1.8,-309],[577,2.8,-302],70),
  still('pc-guard',[552,1.8,-340],[560.5,6,-349],72),
  still('pc-diesel',[615,1.8,-398],[626,4,-404],66),
  still('pc-pump',[482,1.8,-274],[472,3,-281],70),
  still('pc-fence',[688.6,1.6,-251],[684.6,1.6,-257],62),
  still('pc-dome',[553.2,1.8,-436],[568,12,-452],74),
  still('pc-pipes',[549.4,1.8,-448],[550.7,9.6,-458],74)
])
