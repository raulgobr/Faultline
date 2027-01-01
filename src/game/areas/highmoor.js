import {MAT as M,TAU,rot,vec} from '../common.js'
import {chalet} from './highmoor-chalets.js'
import {hotel} from './highmoor-hotel.js'
import {hall} from './highmoor-ballroom.js'
import {chapel} from './highmoor-church.js'
import {square} from './highmoor-square.js'
import {works} from './highmoor-works.js'
import {gardens} from './highmoor-gardens.js'
import {FLOOR} from './hills-plots.js'
import {surface} from './hills-grounds.js'

// Highmoor, the village below the summit. The road over the pass comes in from
// the south at x=168. Chapel Lane, x=56, is its main street and ends at the
// valley station of the cableway. Between the two lies the square, with the grand
// hotel above it; chalets fill the slopes to the left and to the right.

// A chalet with its front towards `face`: 0 south, 1 east, 2 north, 3 west.
let count=0
export function home(kit,form,color,x,z,face=0,snowy=1){
  const {members,form:f,flue}=chalet(form,color,snowy,count++),{W,D}=f,s=face&1
  kit.structure({name:'Chalet',category:'structure',x,y:FLOOR,z,yaw:face*TAU/4,members:members.map(m=>({...m})),flue})
  // Floor and foot stay when the house is gone.
  surface(kit,x,z,s?D-.2:W-.2,s?W-.2:D-.2,0x8f7352,M.WOOD,.33,.1)
  surface(kit,x,z,s?D+.5:W+.5,s?W+.5:D+.5,0x9d988d,M.WALL,.3,.09)
  // Flagstones lead from the lane to the door.
  const way=6,at=vec(-W*.24,0,D/2+way/2+.3).applyQuaternion(rot(0,face*TAU/4))
  surface(kit,x+at.x,z+at.z,s?way:1.5,s?1.5:way,0xaaa496,M.PAVING,.258)
}
const COLORS=['honey','dark','red','grey','gold','black']
// Rows of them above and below the market lane, and the last ones east of the
// pass road. The middle, the side they face, more snow on those in the shade.
const HOMES=[
  ['broad',-88,-1547,2],['tall',-64,-1546,2],['hut',-42,-1548,2],['broad',-18,-1547,2],
  ['lodge',-84,-1514,0],['tall',-56,-1512,0],['long',-32,-1512,0],['broad',-6,-1513,0],
  ['hut',-90,-1478,0],['broad',-66,-1479,0],['tall',-40,-1478,0],['long',-14,-1480,0],
  ['tall',-86,-1432,2],['broad',-60,-1433,2],['hut',-36,-1433,2],
  ['long',-88,-1396,0],['broad',-62,-1398,0],['tall',-36,-1397,0],['broad',-10,-1398,0],
  ['broad',-84,-1366,0],['lodge',-54,-1368,0],['tall',0,-1367,0],['broad',28,-1366,0],
  ['tall',190,-1368,0],['broad',216,-1369,0],['hut',240,-1368,0],['long',260,-1372,0],['broad',246,-1404,3]
]
function homes(kit){
  HOMES.forEach(([form,x,z,face],i)=>home(kit,form,COLORS[(i*5+2)%6],x,z,face,face===2?1.4:.8))
}

export function highmoor(kit){
  count=0
  homes(kit)
  hotel(kit,112,-1500)
  hall(kit,112,-1531)
  kit.structure({...chapel(),x:34,y:FLOOR,z:-1428,yaw:TAU/4})
  square(kit)
  works(kit)
  gardens(kit,HOMES)
  kit.place(kit.area.name,56,-1430,'crowd')
  kit.place('Market square',98,-1416,'crowd')
  kit.place('Grand hotel',112,-1474,'crowd')
  kit.place('Highmoor chapel',46,-1428,'crowd')
}
