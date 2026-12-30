// What the inside of a building looks like: entrances from the street, then
// one storey of each kind from eye height.
const still=(name,eye,target,fov=72,extra={})=>({shot:name,eye,target,fov,...extra})
export const rooms=[
  {tick:2},
  still('door-lobby',[26.6,1.9,51],[28.6,1.8,41],62),
  still('door-shop',[-29.4,1.9,107],[-28,1.8,97],62),
  still('door-front',[84,1.9,-60],[84,1.8,-71],62)
]
