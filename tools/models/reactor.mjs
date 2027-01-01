import {REACTOR_BOX as BOX} from '../../src/game/areas/reactor-models.js'
import * as core from './reactor-core.mjs'
import * as site from './reactor-site.mjs'

// The machines of the two reactors of Dynamo Flats, each in a version for the whole
// building and in one, with a +, for a few metres. Wide flat fronts are split, so that
// what shades their corners does not darken all of them.
const FLAT={nuPanel:.5,nuDesk:.7,nuCask:1.2}
export const MODELS={nuHead:core.head,nuSteam:core.steam,nuGirder:core.girder,nuTrolley:core.trolley,nuMotor:core.pump,
  nuCask:site.cask,nuCamera:site.camera,nuHorns:site.horns,nuTurbine:site.turbine,nuDesk:site.desk,nuPanel:site.panel,nuMimic:site.mimic}
export default function*(){
  for(const [name,build] of Object.entries(MODELS)){
    const [p,s]=BOX[name]
    for(const close of [false,true])yield {name:name+(close?'+':''),box:{p,s},parts:build(close),edge:close?FLAT[name]??0:0,shade:name==='nuMimic'?false:close?{reach:.3,strength:.8}:{reach:.6,strength:.7}}
  }
  const [p,s]=BOX.nuTower
  yield {name:'nuTower',box:{p,s},parts:site.tower(),shade:{reach:.3,strength:.7}}
}
