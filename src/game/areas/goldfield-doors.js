import {part,ID,MAT as M} from '../common.js'

// The leaves of the great barn doors: their size, and their parts from the hinge on.
export const LEAF={w:2.3,h:3.6,d:.12}
export const leafParts=color=>[part(LEAF.w/2,LEAF.h/2,0,LEAF.w,LEAF.h,LEAF.d,color,M.WOOD,ID,'farmLeaf')]
