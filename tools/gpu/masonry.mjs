// Brick, limestone and deco fronts from the pavement and from a window's height.
const still=(name,eye,target,fov=60)=>({shot:name,eye,target,fov})
export const masonry=[
  {tick:1},
  still('brick-street',[-52,1.75,96],[-44,7.6,84],62),
  still('brick-near',[-49.6,7.4,89],[-43.4,7,82.6],58),
  still('brick-shade',[-9.5,7.2,87],[-12.8,7.1,83.4],56),
  still('stone-street',[-52,1.75,-16],[-44,8.4,-28],62),
  still('stone-near',[-49.6,10.4,-23],[-43.4,10,-29.4],58),
  still('deco-street',[62,1.75,16],[70,9,28],62),
  still('deco-near',[64.6,10.4,24],[68.5,10.2,27.6],56)
]
