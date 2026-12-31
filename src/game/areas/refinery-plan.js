import {paint} from './refinery-parts.js'

// Where things stand at Cinder Point: the bunds of the tank farm with their
// tanks, the gas spheres, the columns and the flare. World coordinates, metres.
export const CELLS={x:[[-658,-611],[-602,-561],[-558,-517]],z:[[350,391],[394,441],[449,490]]}
export const middle=([a,b])=>(a+b)*.5
// Column and row of the bund, then the tanks in it as an offset and a size.
export const FARM=[
  [0,0,[[0,0,{d:36,h:15,stairs:.6,name:'TANK 11',band:paint.teal,rust:5}]]],
  [1,0,[[0,0,{d:33,h:16,stairs:3.6,name:'TANK 12',rust:7}]]],
  [2,0,[[0,0,{d:32,h:14,stairs:2.2,name:'TANK 13',color:paint.cream,rust:9}]]],
  [0,1,[[0,0,{d:40,h:14,stairs:1.5,name:'TANK 21',rust:6}]]],
  [1,1,[[-10,-11.5,{d:14,h:15,roof:'cone',name:'T 31'}],[10,-11.5,{d:12,h:16,roof:'cone',color:paint.cream,name:'T 32'}],
    [-9.5,11,{d:16,h:13,roof:'cone',color:0xb4b9ba,name:'T 33'}],[10,11,{d:14,h:15,roof:'cone',name:'T 34'}]]],
  [2,1,[[0,0,{d:34,h:17,stairs:4.4,name:'TANK 22',color:0x9a6a47,band:paint.cream,rust:14}]]],
  [0,2,[[-12,0,{d:19,h:16,roof:'cone',stairs:.4,name:'TANK 41'}],[12,0,{d:19,h:14,stairs:5.2,name:'TANK 42',color:paint.cream}]]],
  [1,2,[[0,0,{d:30,h:18,stairs:.9,name:'TANK 43',rust:8}]]],
  [2,2,[[0,0,{d:28,h:15,roof:'cone',stairs:5.6,name:'TANK 44',band:paint.red,rust:5}]]]
]
// How far the contents of a tank throw things when they go up.
export const reachOf=d=>Math.round(9+d*.42)
export const SPHERES=[[-755,372,19],[-727,372,19],[-699.5,372,17]]
export const COLUMNS=[[-648,229,{d:3.4,h:34}],[-634,226,{d:6.2,h:48,slim:.7}],[-619.5,229,{d:4,h:55,color:0xb7bcbe}],[-606,227,{d:3,h:40,color:paint.white}],
  [-593,229,{d:4.8,h:45}],[-580,227,{d:2.8,h:31,color:paint.white}]]
export const FLARE_AT=[-481,528]
