import {MAT as M,TAU,rot} from '../common.js'
import {flightControl,floodlight,hangar,radar,radioMast,radome,waterTower,watchtower} from './fort-steel.js'
import {battery,bunker,fuelPoint,gatehouse} from './fort-works.js'
import {barracks,headquarters,messHall} from './fort-buildings.js'
import {block,camouflage,cans,container,crates,dropArm,drums,fence,fieldGun,flagpole,generator,hedge,notice,obstacles,put,sandbags,stand,tent,windsock,yardLamp} from './fort-yard.js'

// Fort Calder, the army base in the north west. Sentry Street runs through the
// middle of it, z=-336. South of the road lives the garrison: the main gate on
// the quay, an avenue between the barracks, the parade ground, headquarters.
// North of it are the halls with their apron, the helipads and the magazines.
const SOUTH={x0:-771,x1:-517,z0:-323,z1:-181},NORTH={x0:-771,x1:-517,z0:-491,z1:-349}
const AXIS=-252,CROSS=-613          // the avenue, and the road that joins both halves
const TAR=0x55585a,PALE=0x8f8c83,GRAVEL=0x8b8068,TURF=0x70834a,LINE=0xe0ded2,YELLOW=0xd8a53a,DUST=0xa38f68
const TURN=TAU/4,SIDES=[-1,1],PANEL=17.4
const GRASS=.255,ROAD=.28,PAINT=.296

// ---- the ground ----
const slab=(kit,x0,z0,x1,z1,color,mat,top)=>kit.box((x0+x1)/2,top-.02,(z0+z1)/2,x1-x0,.04,z1-z0,color,mat)
const line=(kit,x,z,w,d,color=LINE,q)=>kit.box(x,PAINT,z,w,.02,d,color,M.MARK,q)
function ring(kit,x,z,r,wide,color,n){
  for(let i=0;i<n;i++){
    const a=i/n*TAU
    line(kit,x+Math.sin(a)*r,z+Math.cos(a)*r,TAU*r/n+.06,wide,color,rot(0,a))
  }
}
// Concrete that was cast in fields of about eight metres.
function apron(kit,x0,z0,x1,z1){
  slab(kit,x0,z0,x1,z1,PALE,M.CONCRETE,ROAD-.012)
  const nx=Math.round((x1-x0)/8),nz=Math.round((z1-z0)/8)
  for(let i=1;i<nx;i++)kit.box(x0+(x1-x0)*i/nx,ROAD-.004,(z0+z1)/2,.07,.02,z1-z0,0x55534c,M.MARK)
  for(let i=1;i<nz;i++)kit.box((x0+x1)/2,ROAD-.004,z0+(z1-z0)*i/nz,x1-x0,.02,.07,0x55534c,M.MARK)
}
// The track along the fence, with its corners cut for the watchtowers.
function track(kit,{x0,x1,z0,z1}){
  const o=4.5,w=3.6,c=8,mid=(a,b)=>(a+b)/2,l=Math.hypot(c-o,c-o)+1.6
  for(const z of [z0+o,z1-o])slab(kit,x0+c,z-w/2,x1-c,z+w/2,GRAVEL,M.MARK,ROAD-.01)
  for(const x of [x0+o,x1-o])slab(kit,x-w/2,z0+c,x+w/2,z1-c,GRAVEL,M.MARK,ROAD-.014)
  for(const [x,s] of [[x0,1],[x1,-1]])for(const [z,t] of [[z0,1],[z1,-1]])
    kit.box(x+s*mid(o,c),ROAD-.033,z+t*mid(o,c),w,.04,l+1.4,GRAVEL,M.MARK,rot(0,-s*t*TAU/8))
}
// The paving in front of headquarters, and the paths that lead away from it.
function forecourt(kit){
  slab(kit,-704,AXIS-17,-690.9,AXIS+17,PALE,M.CONCRETE,ROAD-.012)
  for(let i=-3;i<=3;i++)kit.box(-697.5,ROAD-.004,AXIS+i*4.8,13,.02,.07,0x55534c,M.MARK)
  const path=(x0,z0,x1,z1,k)=>slab(kit,x0,z0,x1,z1,GRAVEL,M.MARK,ROAD-.015-k*.002)
  path(-766,-233.2,-692,-231,0);path(-741.6,-300,-739.4,-231,1);path(-766,-282,-732,-279.8,2);path(-743,-231,-740.8,-214,3)
  path(-700,-315,-697.8,AXIS-17,4);path(-700,AXIS+17,-697.8,-189,5)
}
function groundwork(kit){
  for(const a of [SOUTH,NORTH]){
    slab(kit,a.x0,a.z0,a.x1,a.z1,TURF,M.GRASS,GRASS)
    track(kit,a)
  }
  // Roads: the avenue, the cross road with both its gates.
  slab(kit,-691,AXIS-4.5,-511.5,AXIS+4.5,TAR,M.MARK,ROAD)
  forecourt(kit)
  slab(kit,-530,AXIS-6.5,-511.5,AXIS+6.5,TAR,M.MARK,ROAD+.003)
  slab(kit,CROSS-3.5,-328.5,CROSS+3.5,-189,TAR,M.MARK,ROAD+.004)
  slab(kit,CROSS-4,-404,CROSS+4,-343.5,TAR,M.MARK,ROAD)
  for(let x=-610;x<-532;x+=6)line(kit,x+1.5,AXIS,3,.13,YELLOW)
  for(let z=-321;z<-192;z+=6)if(Math.abs(z-AXIS)>8)line(kit,CROSS,z+1.5,.13,3,YELLOW)
  for(let z=-400;z<-350;z+=6)line(kit,CROSS,z+1.5,.13,3,YELLOW)
  for(const s of SIDES)line(kit,-512.6,AXIS+s*3.8,.45,4.6)
}

// ---- the fence ----
// Whole panels between two corners. `out` is the side that the wire leans to.
function run(kit,x0,z0,x1,z1){
  const length=Math.hypot(x1-x0,z1-z0),n=Math.round(length/PANEL),l=length/n,yaw=Math.atan2(-(z1-z0),x1-x0)
  for(let i=0;i<n;i++){
    const t=(i+.5)/n
    put(kit,fence(l),x0+(x1-x0)*t,z0+(z1-z0)*t,yaw)
  }
}
function perimeter(kit){
  const {x0,x1,z0,z1}=SOUTH,n=NORTH,gap=8.8,way=5
  run(kit,x0,z1,x1,z1);run(kit,x1,z1,x1,AXIS+gap);run(kit,x1,AXIS-gap,x1,z0)
  run(kit,x1,z0,CROSS+way,z0);run(kit,CROSS-way,z0,x0,z0);run(kit,x0,z0,x0,z1)
  run(kit,x0,n.z1,CROSS-way,n.z1);run(kit,CROSS+way,n.z1,x1,n.z1)
  run(kit,x1,n.z1,x1,n.z0);run(kit,x1,n.z0,x0,n.z0);run(kit,x0,n.z0,x0,n.z1)
  for(const [z,s] of [[z0,1],[n.z1,-1]]){
    // The two gates on Sentry Street have arms and blocks, but no house.
    put(kit,dropArm(),CROSS-way+.6,z+s*1.2,0)
    for(const u of SIDES)put(kit,block(2.4),CROSS+u*(way+1.4),z+s*2.8,0)
    put(kit,sandbags(2.2,2.6),CROSS+way+4.8,z+s*4.4,s>0?Math.PI:0)
  }
  const c=2.4
  for(const [x,z,yaw] of [[n.x0+c,n.z0+c,Math.PI],[n.x1-c,n.z0+c,Math.PI],[n.x1-c,n.z1-c,0],[n.x0+c,n.z1-c,0],[x0+c,z1-c,Math.PI],[x1-c,z1-c,Math.PI]])
    watchtower(kit,x,z,yaw)
}

// ---- south: the garrison ----
function gate(kit){
  const x=SOUTH.x1-1
  gatehouse(kit,x,AXIS,TURN)
  // An arm on each lane, in and out, and blocks that make a driver slow down.
  for(const s of SIDES){
    put(kit,dropArm(),x-2.3*s,AXIS+s*1.5,-s*TURN)
    for(let i=0;i<2;i++)put(kit,block(2.6),SOUTH.x1-11-i*7,AXIS+s*(i?2.2:5.4),TURN)
    put(kit,sandbags(2.6,2.8),SOUTH.x1-5,AXIS+s*12.2,TURN)
    put(kit,notice(kit,'ALL VEHICLES STOP'),SOUTH.x1+2.2,AXIS+s*10.6,TURN)
  }
  kit.place('Fort Calder gate',SOUTH.x1,AXIS,'gate')
}
function parade(kit){
  const x0=-691,x1=-620,z0=-284,z1=-220,x=(x0+x1)/2
  slab(kit,x0,z0,x1,z1,0x63625e,M.MARK,ROAD+.002)
  for(const s of SIDES){line(kit,x,AXIS+s*30.4,68,.18);line(kit,x+s*34,AXIS,.18,61)}
  // Where the companies fall in: rows of short marks on both sides of the badge.
  for(const s of SIDES)for(let r=0;r<3;r++)for(let i=0;i<9;i++)line(kit,x+(i-4)*6.4,AXIS+s*(19+r*3.6),2.4,.12)
  ring(kit,x,AXIS,12.5,.5,LINE,48);ring(kit,x,AXIS,11.5,.16,YELLOW,48)
  // The badge of the fort: beacon, two beams and a wave, upright for headquarters.
  const mark=(u,v,w,h,a=0,c=LINE)=>line(kit,x+v,AXIS-u,h,w,c,rot(0,a))
  mark(0,-1.2,2.3,7);mark(0,3.6,3.2,1.6,0,YELLOW)
  for(const s of SIDES){mark(s*4.9,5,6.6,1.1,-s*.32);mark(s*4.9,3,6,.9)}
  for(let i=-3;i<=3;i++)mark(i*2.5,-6.6+(i%2?.4:-.4),2.9,1,i%2?.3:-.3)
  for(let i=0;i<5;i++)put(kit,flagpole(i===2?14:12,[0x7d2f26,0x2f4a63,0x33472f,0xb08a3c,0x4a4f55][i],i===3?0x2b2f2a:0xece6d2),-696,AXIS+(i-2)*6,TURN)
  for(const s of SIDES){
    put(kit,fieldGun(),-698,AXIS+s*21,TURN)
    for(const [u,l] of [[24.5,5],[30.5,5]])hedge(kit,-693.4,AXIS+s*u,l,false)
  }
  put(kit,stand(),x,-216.6,Math.PI)
  headquarters(kit,-716.5,AXIS)
  messHall(kit,x,-301)
  for(const s of SIDES)floodlight(kit,x1+1.6,AXIS+s*34,-TURN-s*TURN/2)
  // The visiting column faces down the avenue, with room between hulls to
  // board either side. The centre tank has a straight run to the main gate.
  for(const dz of [0,-14,14])kit.vehicle('tank',-680,AXIS+dz,-TURN)
  for(const dz of [-28,-21,-7,7,21])kit.vehicle('truck',-680,AXIS+dz,-TURN)
  for(let i=-4;i<=4;i++)for(const s of SIDES)line(kit,-680,AXIS+i*7+s*2.7,10,.14,YELLOW)
  kit.place('Parade ground',x,AXIS,'place')
  kit.place('Calder headquarters',-716.5,AXIS,'headquarters')
}
function quarters(kit){
  const names=['ALPHA HOUSE','BRAVO HOUSE','CEDAR HOUSE','DELTA HOUSE']
  let n=0
  for(const z of [-302,-274,-230,-202])for(const x of [-588,-548]){
    barracks(kit,x,z,names[n>>1],n%3===1?2:3,n)
    n++
    // A path of concrete flags to the door in the third bay, and a lawn beside it.
    slab(kit,x-3.9,z+9.9,x-1.3,z+12.6,PALE,M.CONCRETE,ROAD-.012)
    hedge(kit,x+5.6,z+10.6,12,true);hedge(kit,x-10.4,z+10.6,8,true)
  }
  for(const z of [-289.5,-217.5])slab(kit,-609.5,z-1.1,-527,z+1.1,PALE,M.CONCRETE,ROAD-.016)
  for(const s of SIDES)for(const x of [-602,-589,-576,-561,-548,-535])kit.tree(x,AXIS+s*8.4,.8+.25*kit.rng())
}
function training(kit){
  slab(kit,-691,-213,-620,-189,DUST,M.MARK,ROAD-.006)
  const lanes=[['hurdles','wall','tyres','net','pipes','beam'],['ropes','beam','bars','hurdles','wall','tyres']]
  lanes.forEach((lane,k)=>lane.forEach((name,i)=>put(kit,obstacles[name](),-684+i*11.4,-207+k*11,0)))
  kit.place('Obstacle course',-655,-201,'place')
}
function signals(kit){
  radioMast(kit,-745,-212)
  waterTower(kit,-748,-301,.4)
  radome(kit,-748,-262,TURN)
  put(kit,crates(3,2),-739,-271,.3);put(kit,drums(6),-741,-279,1.2)
  for(const [x,z] of [[-757,-284],[-751,-318],[-733,-296],[-736,-306],[-762,-240],[-731,-228],[-728,-190],[-701,-190]])kit.tree(x,z,.9+.35*kit.rng())
  put(kit,generator(),-741,-258,0);put(kit,generator(),-741,-253.5,0);put(kit,cans(),-744,-249.5,TURN)
  kit.place('Radio mast',-745,-212,'mast')
}

// ---- north: vehicles, helicopters, ammunition ----
function motorPool(kit){
  apron(kit,-612,-455,-523,-404)
  for(const [i,x] of [-597,-567,-537].entries()){
    slab(kit,x-11.8,-483,x+11.8,-455,0x7d7b74,M.CONCRETE,ROAD-.012)
    hangar(kit,x,-469,0,{name:'HALL '+(i+1),skin:[0x6b7350,0x8f8a72,0x6b7350][i]})
    for(const s of SIDES)line(kit,x+s*8.2,-450,.25,9,YELLOW)
    put(kit,crates(2,2),x-9.6,-477,TURN);put(kit,drums(6),x+9.4,-474,.2)
  }
  // Bays for the line of vehicles, whose noses point to the road.
  const bays=[-605,-598,-591,-578,-572,-566,-553,-547,-541]
  for(const x of bays){for(const s of SIDES)line(kit,x+s*2.6,-434,.14,9.6);line(kit,x,-438.8,5.3,.14)}
  const kinds=['tank','tank','tank','apc','apc','apc','truck','truck']
  kinds.forEach((kind,i)=>kit.vehicle(kind,bays[i],-434,Math.PI))
  kit.vehicle('tank',-567,-466,Math.PI)
  for(const [x,yaw] of [[-618,2.2],[-527,-2.2]])floodlight(kit,x,-407,yaw)
  fuelPoint(kit,-594,-381,0)
  slab(kit,-609,-379,-579,-363,TAR,M.MARK,ROAD-.002)
  kit.place('Motor pool',-567,-445,'hangars')
  kit.place('Fuel point',-594,-381,'fuel')
}
function stores(kit){
  slab(kit,-574,-399,-524,-355,GRAVEL,M.MARK,ROAD-.008)
  put(kit,camouflage(),-565,-389);put(kit,camouflage(),-552,-388,.12);put(kit,camouflage(),-565,-366,-.08)
  kit.vehicle('truck',-565,-389,Math.PI,{under:3.4})
  for(const [i,z] of [-394,-386.5].entries())put(kit,container(i?0x8f8566:OLIVES[0],kit,i?null:'FORT CALDER'),-532,z,TURN)
  put(kit,container(OLIVES[1],kit,'RESTRICTED AREA'),-532,-394,TURN,.22+2.6)
  put(kit,container(OLIVES[2],kit),-541.5,-394,TURN)
  for(const [x,z,k] of [[-552,-390,2],[-550,-386,3],[-567,-364,2],[-562.5,-367,2],[-545,-372,3],[-540,-367,2]])put(kit,crates(k,2),x,z,k*.4)
  put(kit,cans(),-535,-374,.1);put(kit,cans(),-535.4,-372,-.05);put(kit,cans(),-582,-371,TURN);put(kit,drums(6),-530,-364,.3);put(kit,drums(6),-548,-360,1)
  put(kit,notice(kit,'MOTOR POOL'),CROSS+6.4,-357.5,0)
}
const OLIVES=[0x5d6545,0x4f573d,0x747354]
function pad(kit,x,z,yaw){
  slab(kit,x-13,z-13,x+13,z+13,PALE,M.CONCRETE,ROAD-.012)
  ring(kit,x,z,10.4,.42,YELLOW,40)
  for(const s of SIDES){
    line(kit,x+s*2.1,z,.8,7.4)
    for(const t of SIDES)kit.box(x+s*12.4,.33,z+t*12.4,.3,.14,.3,0x8befbf,M.GLOW,undefined,'drum')
  }
  line(kit,x,z,3.6,.8)
  kit.vehicle('helicopter',x,z,yaw)
}
function helipads(kit){
  const x=-657
  slab(kit,-646,-421,-609,-411,PALE,M.CONCRETE,ROAD-.016)
  // The inland row faces away from the control tower. The quay row has
  // open water immediately ahead and stays clear of the landing craft slip.
  for(const z of [-378,-416,-454])pad(kit,x,z,TURN)
  for(const z of [-424,-456,-488])pad(kit,-478,z,-TURN)
  slab(kit,x-1.6,-441,x+1.6,-391,PALE,M.CONCRETE,ROAD-.02)
  put(kit,windsock(),-640,-398);put(kit,cans(),-641,-374,.5);put(kit,crates(2,1),-640.5,-458,1.2)
  put(kit,sandbags(2.4,2.8),-641,-436,TURN)
  for(const [z,yaw] of [[-397,2.4],[-435,.7]])floodlight(kit,-676,z,TURN+(yaw-1.57)*.4)
  flightControl(kit,-629,-394,TURN*2)
  slab(kit,-630.6,-411.5,-627.4,-397.4,PALE,M.CONCRETE,ROAD-.017)
  slab(kit,-640,-402,-618,-398,PALE,M.CONCRETE,ROAD-.0175)
  put(kit,drums(6),-621,-392,.4);put(kit,crates(3,1),-637,-390,TURN)
  for(const [u,w] of [[-637,-378],[-622,-374],[-624,-452],[-634,-466],[-676,-470],[-650,-476]])kit.tree(u,w,.9+.4*kit.rng())
  kit.place('Calder helipads',x,-416,'helipads')
  kit.place('Quay helipads',-478,-456,'helipads')
}
// Two parallel takeoff lanes along the north quay. The fighters launch east
// over water. Breakwater Field's longer civilian runway is the landing strip.
function airstrip(kit){
  const x0=-780,x1=-468,z=-525.5
  slab(kit,x0,z-11.8,x1,z+11.8,0x484b4f,M.ROAD,ROAD-.012)
  for(const s of SIDES){
    line(kit,(x0+x1)/2,z+s*11.6,x1-x0,.27)
    for(let x=x0+4;x<x1;x+=12){
      line(kit,x,z+s*6.4,5,.24)
      kit.box(x,.33,z+s*11.9,.26,.12,.26,0x89e2ec,M.GLOW,undefined,'drum')
    }
    for(let i=0;i<6;i++)line(kit,x0+7,z+s*(1.6+i*1.72),9,1.08)
    kit.vehicle('jet',-755,z+s*6.4,-TURN)
  }
  line(kit,(x0+x1)/2,z,x1-x0,.24,YELLOW)
  kit.place('Calder airstrip',-732,z,'airstrip')
}
function magazines(kit){
  const road=-431
  slab(kit,-767,road-3.5,-690,road+3.5,TAR,M.MARK,ROAD-.003)
  slab(kit,-693.5,road-3.5,-686.5,-353,TAR,M.MARK,ROAD-.001)
  slab(kit,-693.5,-357,CROSS,-350.6,TAR,M.MARK,ROAD-.002)
  ;[-757,-737,-717].forEach((x,i)=>{
    bunker(kit,x,-444,0,i+1);bunker(kit,x,-418,Math.PI,i+4)
    slab(kit,x-2.4,-436.4,x+2.4,road-3.5,PALE,M.CONCRETE,ROAD-.012);slab(kit,x-2.4,road+3.5,x+2.4,-425.6,PALE,M.CONCRETE,ROAD-.012)
  })
  put(kit,notice(kit,'RESTRICTED AREA',4,0x7a2a20),-699,road-5.4,TURN);put(kit,dropArm(),-700,road+3.9,TURN)
  for(const z of [road-7.4,road+7.4])put(kit,sandbags(2.4,2.8),-702,z,TURN)
  put(kit,crates(2,1),-747,road+4.8,.2);put(kit,crates(2,1),-727,road-4.8,-.2)
  radar(kit,-752,-377,2.2)
  for(const x of [-728,-719,-710])for(const z of [-385,-371])put(kit,tent(),x,z,0)
  put(kit,crates(3,2),-735,-376,TURN);put(kit,drums(6),-703.5,-378,.6);put(kit,camouflage(),-738.5,-364)
  for(let i=0;i<9;i++)kit.tree(-762+i*7.2,-466-(i%3)*6.5,1+.4*kit.rng())
  for(const [x,z] of [[-763,-398],[-742,-399],[-700,-399],[-704,-447],[-706,-415],[-698,-466],[-690,-476]])kit.tree(x,z,.95+.35*kit.rng())
  kit.place('Magazines',-737,road,'bunkers')
  kit.place('Search radar',-752,-377,'radar')
}

// The quay of the fort, where supplies come in. The lane in its middle leads
// down to the water and stays free for landing craft.
function quay(kit){
  const x=-483,slip=-336
  for(const [i,z] of [-398,-390.5,-383].entries())put(kit,container(OLIVES[i],kit,i===1?'FORT CALDER':null),x,z,TURN)
  put(kit,container(OLIVES[1],kit),x,-398,TURN,.22+2.6)
  for(const [u,z,k] of [[-486,-374,3],[-481,-372,2],[-486,-366,2],[-479,-362,3]])put(kit,crates(k,2),u,z,k*.3)
  put(kit,drums(6),-482,-366,.5);put(kit,cans(),-475,-370,.2);put(kit,cans(),-475.4,-367.6,.1)
  for(const s of SIDES){
    put(kit,sandbags(2.6,2.8),-472,slip+s*11,TURN)
    put(kit,notice(kit,'RESTRICTED AREA'),-490,slip+s*8.4,TURN)
    for(let i=0;i<3;i++)put(kit,block(2.6),-486+i*4.4,slip+s*5.8,TURN)
  }
  floodlight(kit,-489,-404,TURN*.4)
  // Two guns of the old harbour fort still look out over the water.
  for(const s of SIDES)battery(kit,-480,AXIS+s*38,TURN)
  kit.place('Harbour battery',-480,AXIS-38,'battery')
  kit.place('Calder quay',-480,-380,'quay')
}

function lamps(kit){
  for(let i=0;i<5;i++)for(const s of SIDES)yardLamp(kit,-538-i*17-(s>0?8:0),AXIS+s*5.6,s*TURN)
  for(const z of [-312,-284,-222,-194])yardLamp(kit,CROSS+4.6,z,0)
  for(const z of [-392,-362])yardLamp(kit,CROSS-5.2,z,Math.PI)
  for(const x of [-752,-722])yardLamp(kit,x,-435.6,-TURN)
  for(const z of [-276,-228])yardLamp(kit,-694,z,0)
}

export function fort(kit){
  groundwork(kit)
  perimeter(kit)
  gate(kit)
  parade(kit)
  quarters(kit)
  training(kit)
  signals(kit)
  motorPool(kit)
  stores(kit)
  helipads(kit)
  airstrip(kit)
  magazines(kit)
  quay(kit)
  lamps(kit)
}
