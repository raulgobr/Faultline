// The street doors of the towers: portals, canopies, leaves and house numbers.
// The game puts them together in src/game/portal.js.
import {F,kit,shape} from './lobby-kit.mjs'
import * as doors from './lobby-doors.mjs'
import * as portals from './lobby-portal.mjs'
import * as canopies from './lobby-canopy.mjs'
import * as hall from './lobby-hall.mjs'
import {revolving} from './lobby-revolving.mjs'

// Digits of a house number, .2 m high, bent from flat bar.
const oval=(rx,ry,y,from=0,to=2*Math.PI,n=22)=>Array.from({length:n+1},(_,i)=>[rx*Math.sin(from+(to-from)*i/n),y+ry*Math.cos(from+(to-from)*i/n)])
const DIGITS=[
  [oval(.05,.1,0)],[[[-.032,.062],[0,.1],[0,-.1]],[[-.032,-.1],[.032,-.1]]],
  [[...oval(.048,.046,.054,-1.35,1.9,12),[-.05,-.1],[.052,-.1]]],[[...oval(.044,.045,.055,-1.2,2.9,12),...oval(.05,.053,-.047,.25,4.5,14)]],
  [[[.028,-.1],[.028,.1],[-.054,-.04],[.055,-.04]]],[[[.042,.1],[-.034,.1],[-.042,.012],...oval(.05,.058,-.042,-.7,4.3,16)]],
  [[[.036,.1],[-.03,.03],...oval(.049,.054,-.046,-1.1,5.2,20)]],[[[-.05,.1],[.05,.1],[-.016,-.1]]],
  [oval(.042,.046,.054),oval(.05,.054,-.046)],[[[-.036,-.1],[.03,-.03],...oval(.049,.054,.046,2.04,8.3,20)]]
]
const digit=strokes=>strokes.map(line=>[F.OWN,kit.tubeMesh(line.map(([x,y])=>[x,y,.022]),.0115,{n:7,flat:.7,caps:'round'})])
  .concat([[0,.08],[0,-.08]].map(([x,y])=>[F.DARK_STEEL,kit.bar([x,y,0],[x,y,.02],.004,5)]))

export default function*(){
  for(const kind of ['deco','modern','house']){
    const name=kind[0].toUpperCase()+kind.slice(1)
    yield shape('portal'+name,portals[kind](),{edge:1,shade:{reach:.45}})
    yield shape('canopy'+name,canopies[kind](),{edge:1.2,shade:{reach:.5}})
    yield shape('leafLeft'+name,doors[kind](-1))
    yield shape('leafRight'+name,doors[kind](1))
  }
  yield shape('revolvingDeco',revolving(F.BRASS,F.BRASS))
  yield shape('revolvingModern',revolving(F.ALUMINIUM,F.STEEL))
  for(const [i,strokes] of DIGITS.entries())yield shape('houseDigit'+i,digit(strokes),{shade:false})
  // The entrance hall. Its parts have the size of their piece, with a light
  // version for the other end of the room and for the storeys that lie open.
  for(const [name,make,box] of [['receptionDesk',hall.desk,hall.deskBox],['chandelier',hall.lamp,hall.lampBox],['wallField',hall.wall,hall.wallBox],
    ['floorRose',hall.rose,hall.roseBox],['ribbedMat',hall.mat,hall.matBox],['ropePosts',hall.rope,hall.ropeBox]]){
    yield {name,box,parts:kit.gather(make(false)),shade:{reach:.5}}
    yield {name:name+'+',box,parts:kit.gather(make(true)),shade:name==='floorRose'?false:{reach:.4}}
  }
  for(const [name,make,box] of [['letterWall',hall.letters,hall.lettersBox],['nameBoard',hall.board,hall.boardBox]]){
    yield {name,box,parts:[[F.OWN,hall.plainBox(...box.s,...box.p)]],shade:false}
    yield {name:name+'+',box,parts:kit.gather(make()),shade:{reach:.3}}
  }
}
