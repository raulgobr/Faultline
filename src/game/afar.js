// What is left of a thing several hundred metres away, where a pixel is as wide
// as half a metre: its large parts, and plain boxes for what is too small to show
// a shape. So a district that nobody is near costs few rows and, because boxes
// are in the picture anyway, hardly a call of its own.
const LEAST=1.2       // metres that a part has to measure in two directions
const SHAPED=12       // metres from which a shape can still be told from a box
const plain=new Set(['box','rod','drum','ball'])
// One looks through these. A box in their place would be a wall, and wires are
// thinner than a pixel however long they are.
const airy=/fence|veil|net|rope|lattice|truss|rail|ladder|stair|climb|bars|staging|hoop|rack|trestle|rods/i
const threads=/^wires|washLines|rope/i
const kept=new WeakMap()

// The second of three sizes: the width of a beam, the height of a wall.
export const breadth=({x,y,z})=>x>y?y>z?y:Math.min(x,z):x>z?x:Math.min(y,z)
export const slight=a=>breadth(a.s)<LEAST
const long=({x,y,z})=>Math.max(x,y,z)>=SHAPED
const shown=a=>!slight(a)&&!a.cosmetic&&!a.fine&&!threads.test(a.shape)&&(long(a.s)||!airy.test(a.shape))
const simple=a=>plain.has(a.shape)||long(a.s)?a:{...a,shape:'box'}
export function afar(parts){
  let list=kept.get(parts)
  if(!list)kept.set(parts,list=parts.filter(shown).map(simple))
  return list
}
