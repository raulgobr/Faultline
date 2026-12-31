import {bodyFragment} from '../../src/render/people-shaders.js'

// The line of the people shader that leaves out pixels of somebody who fades,
// as a function here: what it says for a coverage and a value of the pattern.
const line=bodyFragment.match(/if\((coverage<0\.[^\n]*?)\)discard;/)[1]
const test=line.replaceAll('ign(gl_FragCoord.xy,0.)','pattern').replace(/(\d)\.(?=\D|$)/g,'$1')
export const ignored=new Function('coverage','pattern','return '+test)
