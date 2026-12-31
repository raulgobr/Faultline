import {BOX} from '../../src/game/station-shapes.js'
import {deck,planks,screen,trestle} from './stations-platform.mjs'
import {board,canopy,clock,roof} from './stations-canopy.mjs'
import {flight,landing,portal,railing} from './stations-stairs.mjs'
import {bench,bin,booth,gate,leg,poster} from './stations-things.mjs'

// All shapes of the stations of the elevated railway, each as it is seen from afar and,
// with a plus, from near by.
const both=function*(name,build,near={},far={}){
  yield {name,box:BOX[name],parts:build(false),shade:{reach:.5,strength:.8},...far}
  yield {name:name+'+',box:BOX[name],parts:build(true),shade:{reach:.4,strength:1},...near}
}
// Boards whose corners hide in their frames would be dark all over: they get corners in
// between near by, and no shade from afar.
const framed=[{edge:.4},{shade:false}],open=[{shade:false},{shade:false}]
export default function*(){
  yield* both('staDeck',deck)
  yield* both('staPlanks',planks)
  yield* both('staScreen',screen)
  yield* both('staTrestle',trestle)
  yield* both('staCanopy',canopy)
  yield* both('staRoof',roof)
  yield* both('staBoard',board,...framed)
  yield* both('staClock',clock,...open)
  yield* both('staFlight',flight)
  yield* both('staLanding',landing)
  yield* both('staRailing',railing)
  yield* both('staPortal',portal,...framed)
  yield* both('staLeg',leg)
  yield* both('staBench',bench)
  yield* both('staBin',bin)
  yield* both('staPoster',poster,...framed)
  yield* both('staBooth',booth,...framed)
  yield* both('staGate',gate,...framed)
}
