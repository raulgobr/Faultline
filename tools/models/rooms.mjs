import {Model} from './rooms-kit.mjs'
import * as kit from './kit.mjs'
import {roomBox} from '../../src/game/furniture-shapes.js'
import * as doors from './rooms-doors.mjs'
import * as walls from './rooms-walls.mjs'
import * as lamps from './rooms-lamps.mjs'
import * as stairs from './rooms-stairs.mjs'

// The rooms themselves: doors, walls, ceilings, lamps, windows from inside,
// stairs and lifts. What stands in them is in furniture.mjs. Most names come
// twice, plain and with a plus sign for the close-up.
const box=(s,p=[0,0,0])=>({p,s})
const known=name=>({p:roomBox(name).p.toArray(),s:roomBox(name).s.toArray()})
const {w,h,d}=walls.WALL
const tray=m=>{for(const [f,mesh] of kit.cableTray({l:2.4,w:.3,cables:m.fine?7:3,hangers:m.fine?2:0,step:m.fine?.25:1.2}))m.add(f,mesh)}
const both={
  panelDoor:[doors.panelDoor,known('doorLeaf')],officeDoor:[doors.officeDoor,known('doorLeaf')],
  homeFrame:[doors.homeFrame,known('doorFrame')],officeFrame:[doors.officeFrame,known('doorFrame')],
  liftDoor:[doors.liftDoor,box([1.18,2.24,.08],[0,1.12,.04]),false],liftPanel:[doors.liftPanel,box([.12,.3,.02],[0,0,.01])],
  wallX:[walls.wall,box([w,h,d],[0,h/2,0]),false],wallZ:[walls.turnedWall,box([d,h,w],[0,h/2,0]),false],
  cornice:[walls.cornice,box([1,.096,.082],[0,-.048,.041]),false],
  radiator:[walls.radiator,box([1.2,.6,.14],[0,.3,.07])],socket:[walls.socket,box([.153,.082,.01],[0,0,.005])],
  curtains:[walls.curtains,box([1.9,2.9,.13],[0,1.45,.085])],blind:[walls.blind,box([1.2,1.7,.05],[0,-.85,.035])],
  airOutlet:[walls.airOutlet,box([.6,.01,.6],[0,-.005,0]),false],smokeDetector:[walls.smokeDetector,box([.104,.044,.104],[0,-.022,0])],
  sprinkler:[walls.sprinkler,box([.072,.056,.072],[0,-.028,0])],
  panelLamp:[lamps.panelLamp,box([1.2,.014,.3]),false],downlight:[lamps.downlight,box([.17,.016,.17]),false],stripLamp:[lamps.stripLamp,box([1.5,.07,.09],[0,.02,0]),false],
  airDuct:[lamps.airDuct,box([lamps.DUCT,.42,.42])],cableTray:[tray,box([2.4,.05,.3],[0,.025,0])],
  hoseCabinet:[stairs.hoseCabinet,box([.66,.72,.18],[0,0,.09])],
  flightA:[stairs.flight(1),box([1.26,stairs.RISING,stairs.RUN],[0,stairs.RISING/2,stairs.RUN/2])],
  flightB:[stairs.flight(-1),box([1.26,stairs.RISING,stairs.RUN],[0,stairs.RISING/2,stairs.RUN/2])]
}
// Close-ups of shapes that the game builds itself.
const twins={pendant:[lamps.pendant,known('pendant')],globe:[lamps.globe,known('globe')],floorLamp:[lamps.floorLamp,known('floorLamp')],tableLamp:[lamps.tableLamp,known('tableLamp')]}
const shade={reach:.35,strength:.9}

const draw=(build,fine)=>{
  const m=new Model(fine)
  build(m)
  return m.parts
}
export default function*(){
  for(const [name,[build,b,dark]] of Object.entries(both))for(const fine of [false,true])
    yield {name:name+(fine?'+':''),box:b,parts:draw(build,fine),shade:dark===false?false:shade}
  for(const [name,[build,b]] of Object.entries(twins))yield {name:name+'+',box:b,parts:draw(build,true),shade}
}
