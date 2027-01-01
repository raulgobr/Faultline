import {ID,MAT as M,TAU,part,rot,seeded,vec} from '../common.js'
import {IRON,bench,carriage,flag,gun,lamp,put,quarter,run,sledge,signpost,table} from './highmoor-square.js'
import {moor} from './highmoor-models.js'
import {surface} from './hills-grounds.js'
import {yards} from './highmoor-yards.js'

// Everything green, white and small: the garden of the hotel, the yard of the
// chapel, fences and walls of the chalets, trees, snow in the shade, parked cars.
const GRAVEL=0xb9ac94
export const bed=(kit,x,z,sx=1,sz=1,turn=0)=>kit.fixed(moor('moorBed',0xffffff,M.PLAIN,{at:vec(x,.24,z),q:rot(0,turn),sx,sz}))
export const tub=(kit,x,z)=>put(kit,'planter',x,z,vec(.8,1.5,.8),[moor('moorTub',0xffffff)],.08)

function hotelGarden(kit,x,z){
  // z is the front of the middle block; the lane lies 26 m before it.
  const end=-1463.6,deep=end-z
  surface(kit,x,z+deep/2,7,deep,GRAVEL,M.CONCRETE,.262)
  for(const s of [-1,1]){
    surface(kit,x+s*26,z+deep/2-2.6,3.4,deep+5.2,GRAVEL,M.CONCRETE,.262)
    surface(kit,x+s*13,z+6,20,3,GRAVEL,M.CONCRETE,.26)
    bed(kit,x+s*8.4,z+13,1.2,1.7);bed(kit,x+s*17.4,z+13,1.2,1.7);bed(kit,x+s*35.5,z+10,1.4,1.7)
    for(let i=0;i<4;i++)tub(kit,x+s*4.4,z+5+i*5.4)
    for(let i=0;i<3;i++)table(kit,x+s*(7.6+i*4.2),z+5.6+(i%2)*.8,s>0?0x9c2f26:0x35624a,i)
    kit.tree(x+s*22,z+18.5,.86,'linden');kit.tree(x+s*41,z+16,1,'linden')
    lamp(kit,x+s*5,end-1.2,s>0?-quarter:quarter);lamp(kit,x+s*29,end-1.2)
    flag(kit,x+s*11,end-1.4,s>0?0:1,.2);flag(kit,x+s*20,end-1.4,s>0?2:3,.2)
    bench(kit,x+s*13,z+9.4,0)
  }
}
// The chapel stands in a yard behind a wall of dry stones.
function chapelYard(kit){
  surface(kit,42,-1428,13,5,GRAVEL,M.CONCRETE,.262)
  run(kit,'wall',46.6,-1447,46.6,-1431.4);run(kit,'wall',46.6,-1424.6,46.6,-1409)
  run(kit,'wall',46.6,-1409,11,-1409);run(kit,'wall',11,-1409,11,-1424);run(kit,'wall',11,-1432,11,-1446.8)
  kit.tree(40,-1414,1.15,'linden');kit.tree(18,-1414.5,1,'oak');kit.tree(20,-1442,.95,'linden')
  bench(kit,39.4,-1436,quarter);bench(kit,39.4,-1420,quarter)
  bed(kit,38,-1432.4,.5,.6);bed(kit,38,-1423.6,.5,.6)
}
// Fences along the lanes, with gaps where the paths begin.
const FENCES=[[-104,-1464.4,-74,-1464.4],[-68,-1464.4,-46,-1464.4],[-40,-1464.4,-20,-1464.4],[-104,-1447.8,-70,-1447.8],[-64,-1447.8,-40,-1447.8],
  [-104,-1381.4,-72,-1381.4],[-104,-1352.6,-60,-1352.6],[-54,-1352.6,-6,-1352.6],[0,-1352.6,46,-1352.6],
  [178,-1352.6,206,-1352.6],[214,-1352.6,270,-1352.6]]
const WALLS=[[-104,-1498,-104,-1536],[-104,-1386,-104,-1420],[176.4,-1546,176.4,-1512],[48,-1552,48,-1524]]
// Snow where the sun does not reach: north of the houses and along the walls.
function winter(kit){
  const rng=seeded(1407),heap=(x,z,k,turn)=>kit.fixed(moor('moorHeap',0xffffff,M.PLAIN,{at:vec(x,.2,z),q:rot(0,turn),sx:k,sy:.55+k*.25,sz:k}))
  for(const [x,z,wide] of [[103,-1512.8,7],[121,-1512.8,7],[86,-1512.6,20],[138,-1512.6,20],[25,-1435.6,14],[206,-1543.6,18],[206,-1492,18],[98,-1370,60],[142,-1369.4,12]])
    for(let i=0;i<wide/5;i++)heap(x+(rng()-.5)*wide,z-rng()*1.6,.6+rng()*.7,(rng()-.5)*.4)
  // What the plough has left at the kerbs.
  for(let i=0;i<22;i++){
    const side=i%2?-1:1
    heap(-96+i*8.6+rng()*3,-1456+side*(9.4+rng()*.8),.45+rng()*.4,(rng()-.5)*.3)
    const z=-1551+i*8.8+rng()*3
    if(Math.abs(z+1456)>14)heap(56+side*(9+rng()),z,.35+rng()*.4,quarter+(rng()-.5)*.3)
  }
}
const drift=(kit,x,z,w,d,turn=0)=>kit.fixed(moor('moorDrift',0xffffff,M.PLAIN,{at:vec(x,.235,z),q:rot(-TAU/4).premultiply(rot(0,turn)),sx:w/4,sy:d/3,sz:1}))
export function meadowSnow(kit){
  const rng=seeded(977)
  for(let i=0;i<46;i++){
    const lot=[[-104,-1560,-24,-1466],[-104,-1446,8,-1354],[178,-1446,270,-1354],[214,-1560,246,-1504]][i%4],[x0,z0,x1,z1]=lot
    const w=3+rng()*6
    drift(kit,x0+4+rng()*(x1-x0-8),z0+4+rng()*(z1-z0-8),w,w*(.4+rng()*.4),rng()*TAU)
  }
}
// Small cars: along the lane before the hotel, behind the shops, at the chalets.
function cars(kit){
  const kinds=['hatch','car','suv','hatch','van','hatch'],customers=[],add=(x,z,turn)=>customers.push({p:vec(x,.25,z),turn,kind:kinds[customers.length*5%6]})
  surface(kit,112,-1361.6,80,7,0x8d8778,M.CONCRETE,.262)
  for(let i=0;i<9;i++)if(i%4!==2)add(80+i*7.6,-1361.6,i%2?0:TAU/2)
  for(const [x,z,t] of [[-76,-1388,0],[-48,-1386,0],[-23,-1387,TAU/2],[-74,-1424,quarter],[-24,-1500,0],[-44,-1500,TAU/2],[-74,-1500,0],[224,-1360,0],[250,-1388,quarter]])add(x,z,t)
  ;(kit.city.yards??=[]).push({area:kit.area.id,customers})
}
const TREES=[[-98,-1558,'oak'],[-30,-1556,'linden'],[-74,-1530,'linden'],[-46,-1496,'pear'],[-20,-1496,'pear'],[-98,-1470,'linden'],[-26,-1470,'pear'],[-48,-1440,'pear'],[-74,-1414,'linden'],
  [-46,-1414,'pear'],[-20,-1418,'linden'],[4,-1392,'pear'],[-74,-1360,'pear'],[-40,-1356,'pear'],[14,-1360,'linden'],[42,-1392,'linden'],[180,-1400,'linden'],[228,-1420,'oak'],[226,-1386,'pear'],[268,-1420,'linden'],[180,-1500,'linden'],[232,-1530,'linden'],[186,-1552,'pear']]
// The lane from the square to the cable cars is as wide as a street of the city. Two rows
// of lindens and lines of pennants over the lamps make an avenue of it.
const LAMPS=[-1540,-1516,-1480,-1428,-1392,-1366],AVENUE=[-1549,-1528,-1504,-1492,-1410,-1379]
// Every lamp holds its half of a line on a thin mast: when it falls the line parts.
const pennants=()=>[part(0,5.25,0,.07,2.8,.07,IRON,M.METAL,ID,'drum'),moor('moorPennant',0x35624a,M.PLAIN,{at:vec(0,6.55,0),q:rot(0,-quarter)})]
function avenue(kit){
  // No lamp stands before the door of the chapel, and so no line of pennants.
  for(const z of LAMPS)for(const s of [-1,1])if(s>0||z!==-1428)lamp(kit,56+s*9.2,z,s>0?-quarter:quarter,z===-1428?[]:pennants())
  for(const [i,z] of AVENUE.entries())for(const s of [-1,1])kit.tree(56+s*9.7,z,.62+.05*((i*3+s+1)%4),'linden')
}
export function gardens(kit,homes){
  hotelGarden(kit,112,-1489.6)
  chapelYard(kit)
  for(const a of FENCES)run(kit,'fence',...a)
  for(const a of WALLS)run(kit,'wall',...a)
  winter(kit)
  meadowSnow(kit)
  yards(kit,homes)
  cars(kit)
  for(const [x,z,name] of TREES)kit.tree(x,z,.8+((x*7+z*3)%5+5)%5*.08,name)
  avenue(kit)
  for(const x of [-84,-52,-20,14])lamp(kit,x,-1447.2,TAU/2)
  signpost(kit,47.4,-1557.6,2.2)
  gun(kit,232,-1514,2.4);gun(kit,250,-1476,.6)
  sledge(kit,46.4,-1470,.4);sledge(kit,45.4,-1470.6,.9)
  carriage(kit,66,-1536,0)
}
