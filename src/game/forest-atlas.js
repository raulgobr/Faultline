// Where the twigs lie in public/art/pbr/needles-color.webp, one of the layers of
// the photographed surfaces: x, y, width and height in texels, rows from the top.
// tools/art/build-needles.py paints it with the same table. The stem end of every
// sprite is at the bottom. The small ones are whole boughs, for trees further away.
const SIDE=1024
const cells={
  spruce:[0,0,256,512],fringe:[256,0,256,512],larch:[512,0,256,512],birch:[768,0,256,512],
  pine:[0,512,256,256],pine2:[256,512,256,256],beech:[512,512,256,256],beech2:[768,512,256,256],
  bare:[0,768,256,256],beard:[256,768,256,256],
  spruceBough:[512,768,128,128],pineBough:[640,768,128,128],larchBough:[768,768,128,128],birchBough:[896,768,128,128],
  beechBough:[512,896,128,128],bareBough:[640,896,128,128],spruceSkirt:[768,896,128,128],pineCap:[896,896,128,128]
}
const names=Object.keys(cells),INSET=1.5
// The number of a sprite, and its box as left, top, right, bottom from 0 to 1.
export const CELL=Object.freeze(Object.fromEntries(names.map((name,i)=>[name,i])))
export const cellBox=names.map(name=>{
  const [x,y,w,h]=cells[name]
  return [(x+INSET)/SIDE,(y+INSET)/SIDE,(x+w-INSET)/SIDE,(y+h-.5)/SIDE]
})
