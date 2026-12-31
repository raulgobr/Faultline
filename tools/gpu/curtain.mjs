// The glass, metal and concrete towers from a few metres away: 21 glass, 32
// clad piers, 27 concrete frames, 15 black steel.
const still=(name,eye,target,fov=60,extra={})=>({shot:name,eye,target,fov,...extra})
export const curtain=[
  {tick:2},
  still('glass-near',[18.5,14,47],[23,14.8,41],56),
  still('glass-2m',[22.2,14.1,43.4],[23.7,14.7,41],62),
  still('glass-street',[20,1.8,52],[27,9.5,41],60),
  still('piers-near',[22,12,118],[28,13,124.4],56),
  still('piers-2m',[25,14,121.8],[26.6,14.6,124.4],62),
  still('grid-near',[80,12,62],[86,13,68.4],56),
  still('grid-2m',[82.4,14,65.6],[84.2,14.6,68.4],62),
  still('steel-near',[22,12,-8.4],[28,13,-15],56),
  still('steel-2m',[24.4,14,-12.2],[26.4,14.6,-15],62),
  still('corner',[11,16,46],[15.6,16.4,40.6],54),
  still('piers-street',[23,1.8,113],[29,10,124.4],60)
]
