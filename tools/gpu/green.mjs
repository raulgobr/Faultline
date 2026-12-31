// Lawns, hedges, planters, beds and tree pits from close by. See run.mjs.
const still=(name,eye,target,fov=60)=>({shot:name,eye,target,fov})
export const green=[
  {tick:4},
  still('lawn',[-23,1.5,-573],[-20,.2,-576.6],60),
  still('lawn-low',[-22.4,.6,-574.6],[-17,.3,-579],60),
  still('border',[-37,1.6,-600],[-33.5,.4,-604],60),
  still('planter',[-10.6,1.55,75.6],[-12.2,.75,78],58),
  still('planter2',[-10.2,1.6,83.6],[-8.7,.75,86],58),
  still('pit',[-10.7,1.5,76.6],[-9.3,.25,79],60),
  still('cover',[19.6,1.9,90],[17,1.1,86],62),
  still('seat',[-41,1.6,-514],[-39.5,.7,-517.4],60)
]
export const greenHills=Object.assign([
  {tick:2},
  still('hedge',[-262,1.7,-942.5],[-258,.9,-939.5],62),
  still('hedge-far',[-262,1.9,-956],[-256,.9,-939.5],55),
  still('field',[-140,1.75,-941],[-126,1,-958],66)
],{areas:['hills']})
export const greenTown=Object.assign([
  {tick:2},
  still('beds',[478,1.7,49],[482.8,.3,52.6],62),
  still('beds-near',[481.4,1.3,50.2],[482.8,.4,52.2],58),
  still('crops',[626,1.6,3],[630,.3,8],62),
  still('beds2',[531,1.7,7.4],[536.4,.3,10.2],62)
],{areas:['oldtown']})
