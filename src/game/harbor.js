import {EDGE,PITCH} from './common.js'

// Bridges use a common shore-local frame: lane offsets, deck span and the
// centers and sizes of their foundations.
export const roads=[PITCH,-PITCH,null,-PITCH]
export const end=462,span=end-EDGE,pylons=[EDGE+PITCH,end-PITCH]
export const footing=[21,4,9],tower=[2.35,54,3.6],deck=[15,1.4,span]
