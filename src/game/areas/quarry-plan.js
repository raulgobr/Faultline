import {vec} from '../common.js'

// Where everything of Greyrock Quarry stands. The face climbs the hillside behind the
// streets in three benches of ten metres. In front of it, in the eastern lot, lies the
// pit: a tongue of rock that is being blasted away, the excavator at its foot, the haul
// road to the crusher and the heaps. The cement works fill the western lot.
export const FLOOR=.25                 // metres, the upper face of the yard is below it
export const PITCH=8,BENCH=10,DEEP=4.6 // metres along the face, up it and into it

// The rows of the great face. `at` is the line of its front, `from` and `to` run along
// it. A row looks south, west, north or east.
export const ROWS=[
  {key:'n0',level:0,look:'south',at:-1635,from:712,to:1024},
  {key:'n1',level:1,look:'south',at:-1652,from:716,to:1036},
  {key:'n2',level:2,look:'south',at:-1671,from:724,to:1052},
  {key:'e0',level:0,look:'west',at:1018,from:-1638,to:-1446},
  {key:'e1',level:1,look:'west',at:1036,from:-1656,to:-1512},
  {key:'e2',level:2,look:'west',at:1054,from:-1672,to:-1552},
  // Where the benches end they turn into the hill.
  {key:'w0',level:0,look:'west',at:709,from:-1652,to:-1636},
  {key:'w1',level:1,look:'west',at:713,from:-1670,to:-1654},
  {key:'w2',level:2,look:'west',at:721,from:-1698,to:-1674},
  {key:'s0',level:0,look:'south',at:-1445,from:1020,to:1068},
  {key:'s1',level:1,look:'south',at:-1511,from:1038,to:1078},
  {key:'s2',level:2,look:'south',at:-1551,from:1056,to:1080}
]
// What cannot be broken behind them: x0,x1,y0,y1,z0,z1.
export const CORES=[
  [713,1096,0,10,-1702,-1638.6],[717,1096,10,20,-1704,-1655.6],[725,1096,20,30,-1708,-1674.6],
  [1021.6,1088,0,10,-1640,-1449],[1039.6,1092,10,20,-1658,-1515],[1057.6,1094,20,30,-1677,-1555]
]
// The tongue of rock in the pit. The quarry itself blasts these rows, in this order.
export const TONGUE={x0:958,x1:1000,z0:-1616,z1:-1566,core:[966.8,996,0,10,-1612,-1574.8]}
export const SHOTS=['t0','t1','t2','t3']
export const TONGUE_ROWS=[
  {key:'t0',level:0,look:'west',at:958,from:-1614,to:-1566},
  {key:'t1',level:0,look:'south',at:-1566,from:958,to:998},
  {key:'t2',level:0,look:'west',at:963,from:-1613,to:-1573},
  {key:'t3',level:0,look:'south',at:-1571,from:964,to:996},
  {key:'t4',level:0,look:'north',at:-1616,from:960,to:1000},
  {key:'t5',level:0,look:'east',at:1000,from:-1612,to:-1564}
]
export const DIGGER={x:939.5,z:-1588,yaw:-Math.PI/2}
export const MUCK=[[951.5,-1604,.1],[951,-1587,3.3],[952,-1572,.3],[972,-1559.5,1.65]]
export const PIT={x0:847.5,x1:1000.5,z0:-1616.5,z1:-1407.5}
export const WORKS={x0:735.5,x1:832.5,z0:-1616.5,z1:-1407.5}
// The crusher is fed from above: ramp, pad and ramp, both ramps 12 m wide.
export const PAD={x0:893,x1:932,z0:-1513,z1:-1484,y:6}
export const RAMPS=[{x:913,low:-1560,high:-1513},{x:925.5,low:-1436,high:-1484}]
export const CRUSHER={x:884.5,z:-1500}
export const TOWER={x:868,z:-1560}
export const HEAPS=[{x:859,z:-1595,r:10,look:0},{x:883,z:-1600,r:11,look:1},{x:893,z:-1575,r:8.5,look:2},{x:861,z:-1526,r:8,look:3}]
// Bays for sand and chippings south of the crusher, open to the gate, and the stock of blocks.
export const BAYS={x:857,z:-1463,wide:9.6,deep:11,high:2.4,count:5}
export const STOCK={x:970,z:-1541,rows:4,count:5,apart:6,pitch:3.5,high:1.42}
// Every heap that can slide: those below the screens, and one in each bay.
export const PILES=[...HEAPS,...Array.from({length:BAYS.count},(_,i)=>({x:BAYS.x+(i+.5)*BAYS.wide,z:BAYS.z+5.3,r:4.3,look:4+i}))]
export const POND={x:978,z:-1428,w:38,d:28}
export const HUT={x:985,z:-1470}
// Two haul trucks with explosives for the next blasts: beside the store and at the gate.
export const LOADED=[{x:951,z:-1450,yaw:0},{x:868,z:-1418,yaw:Math.PI}]
// Where the hillside comes down on Quarry Road when the store goes up, and from where.
export const SLIDE={x:840,z:-1346,from:871}
export const SHELTER={x:954,z:-1520,yaw:.35},CRATE={x:979.8,y:.25,z:-1467.6}
// The cement works, from the preheater in the north to the silos by the gate.
export const CEMENT={
  tower:{x:785,z:-1586},kiln:{x:785,z:-1577,long:15,count:4,high:9.4,fall:.5},
  stack:{x:757,z:-1600,high:72},filter:{x:767,z:-1582},clinker:{x:777,z:-1482,r:9,high:24},
  silos:{x:812,z:-1486,pitch:11.6,count:4,r:5.4,legs:6.4,high:26},fuel:{x:747,z:-1456}
}
export const middle=({x0,x1,z0,z1})=>vec((x0+x1)/2,0,(z0+z1)/2)
