import {glassBay} from './curtain-glass.mjs'
import {gridBay,pierBay,pierFin,steelBay,steelFin} from './curtain-frames.mjs'
import {course,ledge,post} from './curtain-trim.mjs'
import {W,H,FRONT} from './curtain-kit.mjs'

// Close-up bays of the glass, metal and concrete towers. Each is one bay of one
// storey, in the box of the flat panel that it replaces. src/game/close-towers.js
// picks them, src/render/materials/facade-curtain.js paints them.
const shade={reach:.35,strength:.9},p=[0,0,0]
const bay=(name,b)=>({name,box:{p,s:[W,H,FRONT*2]},parts:b.parts,shade})
const piece=(name,s,b)=>({name,box:{p,s},parts:b.parts,shade})

export default function*(){
  for(const n of [3,4])for(const [low,sill] of [['Low',.05],['High',.78]]){
    yield bay(`curtain${n}${low}A`,glassBay({n,sill}))
    yield bay(`curtain${n}${low}B`,glassBay({n,sill,open:[n===3?1:2]}))
    yield bay(`curtain${n}${low}S`,glassBay({n,sill,shade:true}))
    yield bay(`curtain${n}${low}P`,glassBay({n,sill,plant:true}))
  }
  for(const [wide,pier] of [['Slim',.26],['Wide',.31]])for(const [low,sill] of [['Low',.76],['High',.95]])for(const kind of ['a','b'])
    yield bay(`grid${wide}${low}${kind.toUpperCase()}`,gridBay({pier,sill,kind}))
  for(const [n,pier] of [[2,.3],[4,.17]])for(const kind of ['a','b','c','p'])
    yield bay(`piers${n}${kind.toUpperCase()}`,pierBay({n,pier,kind}))
  for(const kind of ['a','b','c','p'])yield bay('steel'+kind.toUpperCase(),steelBay({kind}))
  yield piece('pierFin',[.28,4,.93],pierFin())
  yield piece('steelFin',[.123,4,1.39],steelFin())
  yield piece('towerLedge',[W,.235,.88],ledge())
  yield piece('towerCourse',[W,.235,.88],course())
  yield piece('towerPost',[.435,4,.435],post())
}
