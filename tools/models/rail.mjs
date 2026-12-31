import {BOX,NOOK,WALL} from '../../src/game/rail-shapes.js'
import {doorway,end,leaf,roof,wall} from './rail-car.mjs'
import {belly,bogie} from './rail-below.mjs'
import {bars,bench,lining} from './rail-inside.mjs'
import {across,column,deck,girders,keel,lamp,seat,signal,tie} from './rail-viaduct.mjs'

// All shapes of the railway, each as it is seen from afar and, with a plus, from near by.
// Shade belongs to corners, so the long edges of a close-up are divided first. Dirt settles
// wherever the shade is deep (see soiled() in src/render/materials/finishes.js): too much of
// it on wide panels of bare metal would cover them with blotches.
const PANEL=.12
const both=function*(name,build,edge,strength=.9){
  yield {name,box:BOX[name],parts:build(false),shade:{reach:.4,strength:Math.min(.5,strength)}}
  yield {name:name+'+',box:BOX[name],parts:build(true),shade:{reach:.4,strength},edge}
}
export default function*(){
  yield* both('viaDeck',deck,1.6,PANEL)
  yield* both('viaTie',tie,0)
  yield* both('viaBeam',girders,1.1)
  yield* both('viaKeel',fine=>keel(fine,false),1.1)
  yield* both('viaKeelEnd',fine=>keel(fine,true),1.1)
  yield* both('viaCross',across,1)
  yield* both('viaColumn',column,.9)
  yield* both('viaSeat',seat,0)
  yield* both('viaLamp',lamp,0)
  yield* both('viaSignal',signal,0)
  yield* both('carWall',fine=>wall(WALL,2,fine),1.8,PANEL)
  yield* both('carNook',fine=>wall(NOOK,1,fine),0,PANEL)
  yield* both('carDoorway',doorway,0,PANEL)
  yield* both('carLeaf',leaf,1.2,PANEL)
  yield* both('carRoof',roof,2.4,PANEL)
  yield* both('carEnd',end,1,PANEL)
  yield* both('carBogie',bogie,0)
  yield* both('carBelly',belly,2.4)
  yield* both('carLining',fine=>lining(WALL,2,fine),1.2)
  yield* both('carShort',fine=>lining(NOOK,1,fine),1.2)
  yield* both('carBench',bench,1.8)
  yield* both('carBars',bars,0)
}
