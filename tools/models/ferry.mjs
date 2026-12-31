import {FERRY_BAY} from '../../src/game/ferry-model.js'
import * as deck from './ferry-deck.mjs'
import {endOf,waistOf} from './ferry-hull.mjs'
import * as saloon from './ferry-saloon.mjs'
import * as top from './ferry-top.mjs'
import * as launch from './ferry-launch.mjs'
import * as aloft from './ferry-launch-top.mjs'

// The harbour ferry. Every piece comes twice: a plain one for the whole harbour
// and a close-up. src/game/ferry-model.js says where each of them stands.
const beside=make=>[[0,4,2.3],[FERRY_BAY,2.8,4.6],make],over=make=>[[0,6.8,1.9],[6,2.5,3.8],make]
const pieces={
  ferryWaist:[[0,.9,0],[42,3.4,10.4],waistOf],ferryEnd:[[14.2,.9,0],[14,3.4,10.4],endOf],
  ferryDeckW:beside(deck.windowBay),ferryDeckD:beside(deck.doorBay),ferryDeckV:beside(deck.ventBay),
  ferryDeckE:beside(f=>deck.portalBay(f,1)),ferryDeckF:beside(f=>deck.portalBay(f,-1)),
  ferrySaloonW:over(saloon.windowBay),ferrySaloonD:over(saloon.doorBay),
  ferrySaloonE:over(f=>saloon.endBay(f,1)),ferrySaloonF:over(f=>saloon.endBay(f,-1)),
  ferryBridge:[[9.5,9.35,0],[3.6,2.3,4.6],top.bridge],ferryFunnel:[[0,10,0],[2.4,3.6,2],top.funnel],
  ferryMast:[[9.5,12.6,0],[.14,4.4,.14],top.mast],ferryRaft:[[4,8.7,3.2],[3.4,.8,1.1],top.raft],ferryBoat:[[0,8.9,-3.25],[4.6,.8,1.5],top.rescue]
}
// The sightseeing boat of the same line, see src/game/launch-model.js.
Object.assign(pieces,{
  launchBow:[[4.5,.35,0],[9,1.8,4.7],launch.bow],launchStern:[[-4.5,.35,0],[9,1.8,4.7],launch.stern],
  launchCabin:[[1.6,2.3,0],[5.2,1.9,3.9],launch.cabin],
  launchDeckFore:[[1.8,3.35,0],[5.6,.18,4.3],aloft.deckFore],launchDeckAft:[[-3.8,3.35,0],[5.6,.18,4.3],aloft.deckAft],
  launchWheelhouse:[[2.2,4.2,0],[2.6,1.6,2.5],aloft.wheelhouse],launchMast:[[2.2,6,0],[.1,2.2,.1],aloft.mast]
})
const names=['GULL ISLAND','LANTERN BAY','TIDE RUNNER']
export default function*(){
  const only=process.env.ONLY?.split(','),wanted=name=>!only||only.includes(name)
  for(const [name,[p,s,make]] of Object.entries(pieces))for(const fine of [false,true])
    if(wanted(name))yield {name:name+(fine?'+':''),box:{p,s},parts:make(fine).parts,shade:{reach:fine?.6:1.2,strength:.9}}
  for(const [i,text] of names.entries())if(wanted('ferryName'+i))yield {name:'ferryName'+i,box:{p:[0,8.75,4.12],s:[6.4,.5,.1]},parts:top.board(text)().parts,shade:false}
}
