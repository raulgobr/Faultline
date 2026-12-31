import {MAT as M,TAU,seeded} from '../common.js'
import {dressHouses} from './oldtown-houses.js'
import {dressCourthouse,dressTheatre,roofLetters} from './oldtown-halls.js'
import {bandstand,chimney,church,fountain,kettle,lamplighter,laneGate,lanternTower,marketHall} from './oldtown-landmarks.js'
import {cottage} from './oldtown-cottages.js'
import {furnish,lanterns,market,terrace} from './oldtown-street.js'

// Lantern Quarter, the old town behind the east bridge. Closed rows of houses
// line the main street at z=-56 and the red lantern lane behind it. South of
// the street the market square opens towards the church. The lanes between are
// cobbled and closed to cars. Around the core stand small gabled houses.
const quarter=TAU/4
const paint={
  ochre:{color:0xdcaa5e,trim:0xf2e6cf,tile:0xa5523a,shutters:0x3c6b5c},
  rose:{color:0xd99a86,trim:0xf4e9d8,tile:0x9c4d38,shutters:0x4b5f73},
  cream:{color:0xe9dcc0,trim:0xc9ab80,tile:0xa5523a,shutters:0x8a3a2e},
  sage:{color:0xbfc9a8,trim:0xf2ecdc,tile:0x4d5661,shutters:0x5a4030},
  sky:{color:0xaec3cc,trim:0xf4efe2,tile:0x57463f,shutters:0x2f4f6a},
  coral:{color:0xd0805c,trim:0xf2e2c8,tile:0x8f4632,shutters:0x35564a},
  brick:{color:0x8f4a37,trim:0xd8c9ac,tile:0x4d5661},
  oxblood:{color:0x743b30,trim:0xcdbd9f,tile:0x4a4f55},
  clay:{color:0xa5603f,trim:0xe2d3b6,tile:0x5a4038}
}
const house=(tone,bays,roof,more)=>({...paint[tone],bays,roof,...more})
const shop=(name,board,awning,more)=>({name,board,awning,blade:true,...more})
const red={board:0x6e1a16,ink:0xffd37a,lanterns:true}

// Every row: middle, bays and storeys, its houses from low to high.
const rows=[
  // North side of the main street. Its backs look onto the lantern lane.
  {x:530.6,z:-72.7,nx:6,nz:2,levels:4,fronts:[0,2],party:[1],strings:[{side:2,reach:4,kind:'paper'},{side:0,reach:11.6,high:9.2,sag:1.5,bays:[3,5]}],houses:[
    house('ochre',2,'gable',{flowers:true,shop:shop('BAKERY',0x35564a,0xb23a2c)}),
    house('brick',2,'terrace',{escape:true,shop:shop('BOOKS',0x23404f,0x2f6d63)}),
    house('sky',2,'gable',{bow:true,shop:shop('CLOCKS',0x31506a)})]},
  {x:562.1,z:-72.7,nx:6,nz:2,levels:5,fronts:[0,2],party:[1,3],strings:[{side:2,reach:4,kind:'paper'},{side:0,reach:11.6,high:9.2,sag:1.5,bays:[1]}],
    murals:null,houses:[
    house('oxblood',3,'eaves',{escape:true,shop:shop('TAVERN',0x2c1d18,null)}),
    house('cream',3,'terrace',{flowers:true,tank:true,shop:shop('CHEESE',0x8a3a2e,0xd3a03a)})]},
  {x:593.6,z:-72.7,nx:6,nz:2,levels:4,fronts:[0,2],party:[3],strings:[{side:2,reach:4,kind:'paper'}],houses:[
    house('coral',2,'gable',{bow:true,shop:shop('TOYS',0x35564a,0x35587a)}),
    house('sage',2,'flat',{flowers:true,shop:shop('TEA HOUSE',0x4a3626,0x2f6d63)}),
    house('clay',2,'gable',{shop:shop('WINE',0x4c1f2c)})]},
  {x:623.8,z:-72.7,nx:4,nz:2,levels:5,fronts:[0,2],party:[1],strings:[{side:0,reach:11.6,high:9.2,sag:1.5,bays:[0,2]}],
    murals:{side:3,rows:['rb','yb','yr','br','ww'],paint:{r:{color:0xc4543a,disc:0xe9b44c},b:0x2f5f73,y:{color:0xe9b44c,disc:0x2f5f73},w:0xe9dcc0}},houses:[
    house('rose',2,'terrace',{flowers:true,shop:shop('TAILOR',0x31506a,0x8a3a52)}),
    house('brick',2,'eaves',{escape:true,shop:shop('SPICES',0x7a4a1e,0xd3a03a)})]},
  // Restaurants on the far side of the lane.
  {x:530.6,z:-91.1,nx:6,nz:2,levels:3,fronts:[0,2],party:[1],strings:[{side:0,reach:4,kind:'paper'}],houses:[
    house('clay',3,'eaves',{shop:shop('NOODLES',0,0xa82e22,red)}),
    house('cream',3,'terrace',{shop:shop('RED LANTERN',0,null,red)})]},
  {x:562.1,z:-91.1,nx:6,nz:2,levels:4,fronts:[0,2],party:[3],strings:[{side:0,reach:4,kind:'paper'}],houses:[
    house('oxblood',2,'gable',{shop:shop('DUMPLINGS',0,0xa82e22,red)}),
    house('ochre',2,'flat',{escape:true,shop:shop('TEA HOUSE',0,null,red)}),
    house('sage',2,'gable',{shop:shop('SPICES',0,0xa82e22,red)})]},
  {x:593.6,z:-91.1,nx:6,nz:2,levels:3,fronts:[0,2],strings:[{side:0,reach:4,kind:'paper'}],
    murals:{side:1,rows:['oo','gr','cc'],paint:{o:{color:0xdf8a3c,disc:0xf2e6cf},g:0x3c6b5c,r:{color:0xa82e22,disc:0xdf8a3c},c:0xf2e6cf}},houses:[
    house('coral',3,'eaves',{shop:shop('NOODLES',0,0xa82e22,red)}),
    house('brick',3,'terrace',{shop:shop('LANTERN',0,null,red)})]},
  // South side, either side of the market square, and the sides of the square.
  {x:546.5,z:-39.3,nx:6,nz:2,levels:4,fronts:[2,0],strings:[{side:2,reach:11.6,high:9.2,sag:1.5,bays:[0,2,4]}],houses:[
    house('sage',2,'gable',{flowers:true,shop:shop('FLOWERS',0x35564a,0x8a3a52)}),
    house('oxblood',2,'terrace',{escape:true,shop:shop('CYCLE',0x31506a,0x35587a)}),
    house('ochre',2,'eaves',{bow:true,shop:shop('CAFE',0x4a2c1c,0xb23a2c)})]},
  {x:556.9,z:-18.2,nx:2,nz:6,levels:4,fronts:[1,3],party:[2],houses:[
    house('rose',2,'eaves',{flowers:true,shop:shop('DELI',0x8a3a2e,0x2f6d63)}),
    house('cream',2,'gable',{bow:true,shop:shop('GROCER',0x35564a,0xb23a2c)}),
    house('brick',2,'terrace',{escape:true,shop:shop('CHEESE',0x23404f,0xd3a03a)})]},
  {x:629.6,z:-39.3,nx:6,nz:2,levels:5,fronts:[2,0],strings:[{side:2,reach:11.6,high:9.2,sag:1.5,bays:[0,2]}],houses:[
    house('sky',3,'eaves',{bow:true,shop:shop('STUDIO',0x31506a,0x35587a)}),
    house('clay',3,'terrace',{escape:true,tank:true,shop:shop('WINE',0x4c1f2c,0x8a3a52)})]},
  {x:619.2,z:-20.8,nx:2,nz:5,levels:4,fronts:[3,1],party:[2],houses:[
    house('ochre',2,'gable',{shop:shop('BAKERY',0x6e3a1e,0xb23a2c)}),
    house('coral',3,'terrace',{flowers:true,shop:shop('CAFE',0x35564a,0x2f6d63)})]},
  // Further along the main street, and the hotel on the quay.
  {x:698.6,z:-72.7,nx:6,nz:2,levels:4,fronts:[0,2],houses:[
    house('cream',2,'gable',{shop:shop('TAILOR',0x23404f,0x35587a)}),
    house('brick',2,'terrace',{escape:true,shop:shop('GROCER',0x35564a,0xd3a03a)}),
    house('rose',2,'gable',{bow:true,flowers:true,shop:shop('BOOKS',0x4a3626)})]},
  {x:488,z:-100,nx:2,nz:6,levels:5,fronts:[3,1],name:'QUAY HOUSE',houses:[
    house('sky',2,'eaves',{bow:true,flowers:true,shop:shop('OYSTERS',0x23404f,0x35587a)}),
    house('cream',2,'terrace',{flowers:true,tank:true,shop:shop('QUAY HOUSE',0x31506a,0xd3a03a)}),
    house('coral',2,'eaves',{bow:true,shop:shop('CAFE',0x35564a,0xb23a2c)})]}
]
function buildRows(kit){
  for(const {x,z,nx,nz,levels,...dress} of rows)dressHouses(kit,kit.tower(x,z,{nx,nz,levels}),{name:'LANTERN QUARTER',...dress})
}
function buildHalls(kit){
  dressTheatre(kit,kit.tower(647.5,-77.9,{nx:5,nz:4,levels:3}),[3])
  dressCourthouse(kit,kit.tower(728,-22,{nx:6,nz:4,levels:3}))
  const brewery=kit.tower(628.6,-122.8,{nx:6,nz:3,levels:4})
  dressHouses(kit,brewery,{name:'BREWERY',use:'works',houses:[
    house('oxblood',2,'gable',{shop:shop('BREWERY',0x2c1d18,null)}),house('oxblood',4,'flat',{tank:true})]})
  roofLetters(kit,brewery,['BREWERY'],0,0xffd37a)
  chimney(kit,652,-121)
  kettle(kit,650,-134);kettle(kit,655.4,-134)
}

// Rows of small houses: first middle, step, count, turn.
const streets=[
  [519.5,-152.4,8.5,0,5,Math.PI],[518.4,-134,0,8.5,3,-quarter],[692,-152.4,8.5,0,3,Math.PI],[769.6,-134,0,8.5,2,quarter],
  [519.5,40.4,8.5,0,4,0],[690,40.4,8.5,0,3,0],[519.5,71.6,8.5,0,5,Math.PI],[690,71.6,8.5,0,3,Math.PI]
]
function buildCottages(kit){
  let n=0
  for(const [x,z,dx,dz,count,yaw] of streets)for(let i=0;i<count;i++,n++)
    cottage(kit,x+dx*i,z+dz*i,yaw,n,{lift:(n*5)%3===1?2:1,w:8.2,d:7+(n%3)*.5})
}
function buildLandmarks(kit){
  church(kit,588,20,Math.PI)
  lanternTower(kit,486,-20)
  marketHall(kit,603,-27)
  fountain(kit,584,-24)
  lamplighter(kit,588,-4.6,Math.PI)
  laneGate(kit,513.4,-81.9,quarter)
  laneGate(kit,612,-81.9,quarter)
  bandstand(kit,588,112)
}

function lawn(kit,x,z,w,d){kit.box(x,.255,z,w,.06,d,0x70834a,M.GRASS)}
function greenery(kit){
  const rng=seeded(5113),plane=(x,z,k=1.1)=>kit.tree(x+(rng()-.5)*.8,z+(rng()-.5)*.8,k+rng()*.25,'plane')
  for(let z=-160;z<=160;z+=13)if(z<-116||z>8)plane(491.6,z)
  for(const [x,z] of [[616,-103],[628,-101],[622,-92]])plane(x,z,1)
  for(const x of [706,717,739,750])plane(x,-43.4)
  // Gardens behind the lane, behind the small houses and round the bandstand.
  for(const [x,z,w,d] of [[548,-118,46,26],[728,-118,60,34],[588,112,60,40],[728,118,70,60],[545,18,44,24],[648,18,20,30],[728,18,70,22]])lawn(kit,x,z,w,d)
  for(const [x,z,w,d,n] of [[548,-118,40,20,7],[728,-118,54,28,9],[728,118,62,52,14],[545,18,38,18,5],[648,18,14,24,3],[728,18,62,14,6]])
    for(let i=0;i<n;i++)kit.tree(x+(rng()-.5)*w,z+(rng()-.5)*d,.8+rng()*.4,['pear','linden','plane'][i%3])
  for(let i=0;i<10;i++){
    const a=i*TAU/10
    plane(588+Math.sin(a)*22,112+Math.cos(a)*15)
  }
}
function furnishLanes(kit){
  market(kit)
  // Cafés on the quay, before the hotel and round the square.
  terrace(kit,474,-88,5,0,-5.6,0,0x35587a);terrace(kit,479,-90.6,4,0,-5.6,0,0xb23a2c)
  terrace(kit,472,2,7,0,6,0,0xb23a2c);terrace(kit,477,5,6,0,6,0,0xd3a03a)
  terrace(kit,611.2,-9,2,0,3.6,Math.PI,0x2f6d63);terrace(kit,564.4,-1,1,0,3,0,0xb23a2c)
  terrace(kit,618,-108,3,5,0,quarter,0xa82e22);terrace(kit,619,-88,2,5.4,0,quarter,0xa82e22)
  // Lanterns: main street on both sides, the quay, the court and the gardens.
  lanterns(kit,518,-64.7,658,-64.7,8);lanterns(kit,518,-47.3,558,-47.3,3);lanterns(kit,618,-47.3,658,-47.3,3)
  lanterns(kit,684,-64.7,772,-64.7,5);lanterns(kit,684,-47.3,772,-47.3,5)
  lanterns(kit,466,-160,466,-86,6);lanterns(kit,466,-30,466,160,12)
  lanterns(kit,612.6,-94,612.6,-110,2);lanterns(kit,566,98,610,98,3);lanterns(kit,566,126,610,126,3)
  for(const [x,z] of [[494,-34],[494,-6]])furnish.lantern(kit,x,z,true)
  // Courtyards: washing, casks, benches, bicycles.
  for(const [x,z,turn,n] of [[534,-104,0,1],[560,-105,0,2],[587,-104,.2,3],[540,-26,0,4],[545,-14,quarter,5],[634,-24,0,6],[640,-12,quarter,2],[700,-88,0,3],[694,-96,.3,1]])
    furnish.washing(kit,x,z,turn,n)
  for(const [x,z,n] of [[648,-110,1],[652.6,-110.6,0],[657,-111,1],[646.8,-126,0],[606.6,-79.4,0],[536,-79.2,1]])furnish.casks(kit,x,z,n)
  for(const [x,z,turn] of [[470,-20,-quarter],[470,-12,-quarter],[470,60,-quarter],[470,84,-quarter],[470,120,-quarter],[720,-40,Math.PI],[736,-40,Math.PI],
    [588,103,0],[579,112,quarter],[597,112,-quarter],[588,121,Math.PI],[624,-97,0]])furnish.bench(kit,x,z,turn)
  for(const [x,z,turn] of [[480,-34,0],[492,-13,0],[712,-37.6,quarter],[744,-37.6,quarter],[610.8,-66,0],[526,-79,quarter],[552,-84.7,quarter],[584,-79,quarter],[600,-84.7,quarter]])
    furnish.planter(kit,x,z,turn)
  for(const [x,z] of [[513.4,-66],[549,-46.4],[640,-46.4]])furnish.bikes(kit,x,z,quarter)
  for(const x of [565,569.5,574,594,598.5,603])furnish.bollard(kit,x,-47.8)
  furnish.board(kit,480.6,-29,-quarter)
}

// Setts from the pavement inwards, see setts.js in the renderer.
const PAVEMENT=4.1
function cobble(kit){
  for(const {x0,x1,z0,z1,street} of kit.lots){
    const [w,s,e,n]=street.map(on=>on?PAVEMENT:0),a=x0+w,b=x1-e,c=z0+n,d=z1-s
    kit.box((a+b)*.5,.235,(c+d)*.5,b-a,.03,d-c,0xa79a88,M.PAVING).param=1
  }
}
export function oldtown(kit){
  cobble(kit)
  buildRows(kit)
  buildHalls(kit)
  buildCottages(kit)
  buildLandmarks(kit)
  greenery(kit)
  furnishLanes(kit)
  kit.vehicle('truck',656,-104,0)
  kit.vehicle('patrol',704,-37.5,quarter)
  kit.vehicle('patrol',752,-37.5,quarter)
  kit.place('Market Square',584,-24,'crowd')
  kit.place('Lantern Lane',562,-82,'crowd')
  kit.place('Lantern Church',588,18,'church')
  kit.place('Palace Theatre',647.5,-66,'theatre')
  kit.place('Lantern Quay',476,16,'waterfront')
  kit.place('Lantern Tower',486,-20,'landmark')
  kit.place('Courthouse',728,-40,'courthouse')
  kit.place('Old Brewery',628.6,-112,'brewery')
}
