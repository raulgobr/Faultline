// Northbank's hospitals and market halls: entrances, windows, roof and stalls
// from the distances at which one stands before them. See run.mjs.
const still=(name,eye,target,fov=58)=>({shot:name,eye,target,fov})
export const hospital=[
  {tick:1},
  still('hospital-door',[20.5,1.75,-506.4],[26.4,2.2,-516.4],62),
  still('hospital-near',[23.2,1.75,-510.4],[25.6,1.9,-516.4],62),
  still('hospital-canopy',[33.5,1.8,-509.2],[28,2.4,-516.4],66),
  still('hospital-corner',[7.4,1.9,-507.5],[14.5,4.4,-516.4],64),
  still('hospital-bay',[49.6,1.8,-522.5],[43.6,2.2,-531.5],66),
  still('hospital-wall',[33,11.8,-505.5],[31,12.2,-516.4],56),
  still('hospital-window',[31.2,10.6,-512.6],[30.2,10.3,-516.4],52),
  still('hospital-roof',[9,50,-503],[27,41,-531],62),
  still('hospital-pad',[37.6,42.2,-520.4],[29,40.9,-531.5],66),
  still('hospital-plant',[33,42.4,-539.5],[27,41.2,-545],66),
  still('hospital-union',[186.4,1.8,-564.6],[193,2.6,-575],62),
  still('market-hall',[97.1,4.2,-507],[83,3.51,-519],56),
  still('market-door',[77.6,1.75,-511.6],[81.6,2.2,-519],62),
  still('market-stall',[88.9,1.7,-514.4],[91.6,1.0,-517.8],56),
  still('market-row',[85.2,1.7,-516.2],[95.5,1.6,-517.9],62),
  still('market-arch',[88.6,5.6,-511.4],[90.2,6.1,-519],58),
  still('market-side',[62.6,1.8,-524],[68.4,2.6,-532],62),
  still('market-far',[62,6,-470],[84,4,-519],36),
  still('market-harbor',[-76,1.75,-677.6],[-82.4,2.4,-687],62)
]
