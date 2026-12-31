import {FINISH as F} from '../../src/game/finishes.js'
import {merge} from '../../src/game/automotive-mesh.js'
import {HELI} from '../../src/game/helicopter-shapes.js'
import {Bench,grain} from './heli-forms.mjs'
import {onlySeen,screenOf} from './unseen.mjs'
import {pane} from './heli-hull.mjs'
import {PANES,skinOf,door} from './heli-body.mjs'
import {engines} from './heli-engine.mjs'
import {tail,tailRotor} from './heli-tail.mjs'
import {mast,rotorHead,blade} from './heli-rotor.mjs'
import {wings,fuelTank,turret,chinGun,doorGun,doorMount} from './heli-arms.mjs'
import {mainGear,noseBall,noseFittings,searchlight} from './heli-gear.mjs'
import {lining,cabin,cockpit,crew} from './heli-cabin.mjs'
import {marks} from './heli-marks.mjs'

// The armed helicopter of the city's forces, an own design: a square cabin
// between two turbines, wings with rocket pods, a gun under the nose. Each
// piece is built twice, once for the street and once for two metres away.
function* build(fine){
  const b=new Bench(),end=fine?'+':''
  grain.fine=fine
  skinOf(b,fine)
  door(b,fine)
  engines(b,fine)
  tail(b,fine)
  mast(b,fine)
  wings(b,fine)
  fuelTank(b,fine)
  doorMount(b,fine)
  mainGear(b,fine)
  noseBall(b,fine)
  noseFittings(b,fine)
  searchlight(b,fine)
  marks(b,fine)
  lining(b,fine)
  cabin(b,fine)
  cockpit(b,fine)
  crew(b,fine)
  turret(b,fine)
  chinGun(b,fine)
  rotorHead(b,fine)
  tailRotor(b,fine)
  blade(b,fine)
  const glass=merge(...Object.entries(PANES).map(([,o])=>pane(o,fine?.16:.5,-.012)))
  const doorPanes=b.parts('glass')
  // Shade is left to the renderer: the corners of the wide panels lie too far
  // apart to carry it. Fixed pieces hide each other, those that turn only themselves.
  const fixed=['shell','trim','dark','room','desk','crew'],screen=screenOf(fixed.flatMap(n=>b.parts(n).map(([,m])=>m)))
  const shown=(list,by=screenOf(list.map(([,m])=>m)))=>onlySeen(list,by)
  const make=(name,parts)=>{const [p,s]=HELI[name];return {name:name+end,box:{p,s},parts,shade:false}}
  yield make('heliSkin',[...shown(b.parts('shell'),screen),...doorPanes])
  yield make('heliTrim',shown(b.parts('trim'),screen))
  yield make('heliDark',shown(b.parts('dark'),screen))
  yield make('heliMarks',b.parts('marks'))
  yield make('heliGlass',[[F.OWN,glass.both()]])
  yield make('heliRoom',shown(b.parts('room'),screen))
  yield make('heliDesk',shown(b.parts('desk'),screen))
  yield make('heliCrew',shown(b.parts('crew'),screen))
  yield make('heliTurret',shown(b.parts('turret')))
  yield make('heliGun',shown(b.parts('gun')))
  for(const [tag,s] of [['L',-1],['R',1]]){
    const own=new Bench()
    doorGun(own,fine,s)
    yield make('heliDoorGun'+tag,shown(own.parts('door')))
  }
  yield make('heliHead',shown(b.parts('head')))
  yield make('heliBlade',b.parts('blade'))
  yield make('heliFan',shown(b.parts('fan')))
}
export default function*(){
  yield* build(false)
  yield* build(true)
}
