import {vec,ID,TAU,MAT as M} from '../common.js'
import {Plot,hedge,boards,shed,FLOOR,PAVEMENT} from './hills-plots.js'
import {surface,seat,crops} from './hills-grounds.js'

// What fills the open lots of Fernhill: gardens at Hill Road, the ball field and the
// car park of the school, the yard behind the shops, and the cars that stand around.
// Most of it lies flat on the ground and costs next to nothing.
const ASPHALT=0x5f6167,LINE=0xd8d5cd,PATH=0xbba88a,CLAY=0x9a5c3c
const KINDS=['car','suv','hatch','car','van']

// A parked car with its nose along `turn`. Traffic makes the cars of a yard.
export function parked(kit,x,z,turn,kind){
  (kit.city.yards??=[]).push({area:kit.area.id,customers:[{p:vec(x,.25,z),turn,kind}]})
}
export function driveway(kit,plot,house,k){
  const [x,z]=plot.at(house.drive,house.v-house.D/2-2)
  parked(kit,x,z,plot.face*TAU/4+(k%2?TAU/2:0),KINDS[k%5])
}

// Allotments: beds of vegetables on both sides of a path, two sheds, a hedge toward
// the avenue with a gate in the middle.
const GREENS=[0x6f9a4a,0xa3b552,0xd0ae4e,0x7db25f,0xa283b4,0x8aa34c]
export function allotments(kit,x,z){
  const plot=new Plot(kit,x,z,0,25,87),gate=43
  for(const [from,to] of [[1,gate-2.5],[gate+2.5,86]])hedge(plot,from,to,{side:11.7,high:1})
  const lay=(u,v,w,d)=>{const [px,pz]=plot.at(u,v);surface(kit,px,pz,w,d,PATH,M.CONCRETE,.262)}
  lay(-1,43.5,1.5,85)
  lay(8.2,gate,17,1.8)
  for(let i=0;i<7;i++)for(const s of [-1,1]){
    if(i===3)continue
    const [px,pz]=plot.at(-1+s*(s<0?5.6:5.9),6.6+i*12.2)
    crops(kit,px,pz,s<0?9.4:10,10.4,GREENS[(i*2+(s>0))%6],[1.3,1.7,1.5][i%3])
  }
  const members=[shed(-6.6,0,1,0x7b8f86),{...shed(7,-5.6,3,0x9c5a45),id:'shed2'}],[sx,sz]=plot.at(0,gate-2.8)
  kit.structure({name:'Garden sheds',category:'structure',x:sx,y:FLOOR,z:sz,yaw:0,members})
  seat(kit,...plot.at(-9.6,gate-3),TAU/4)
  for(const [u,v] of [[-10,gate+2.6],[4.2,gate-3.6],[2,gate+3.6]])plot.tree(u,v,.95+.2*kit.rng(),'pear')
}

// Home plate at x,z: first base lies along x and third base along -z.
export function ballField(kit,x,z){
  const B=24,mid=B/2,line=(dx,dz,w,d)=>kit.box(x+dx,.27,z+dz,w,.012,d,0xe8e5da,M.MARK)
  surface(kit,x+mid,z-mid,B+8,B+8,CLAY,M.BARK,.254)
  surface(kit,x+mid,z-mid,B-6,B-6,0x64843f,M.GRASS,.26)
  kit.box(x+mid,.27,z-mid,3.4,.06,3.4,CLAY,M.BARK,ID,'drum')
  line(18,0,36,.12)
  line(0,-18,.12,36)
  for(const [u,v] of [[0,0],[B,0],[B,-B],[0,-B]])kit.box(x+u,.285,z+v,.5,.04,.5,0xf0ede2,M.MARK)
  // Boards behind the batter, and a bench for each side.
  const back=new Plot(kit,x,z,0,1,1)
  boards(back,-3.6,5.4,{v:-3.8,color:0x3f5f4a})
  boards(back,-3.4,5.4,{side:-3.8,color:0x3f5f4a})
  seat(kit,x+11,z+3,TAU/2)
  seat(kit,x-3,z-11,TAU/4)
}

// One row of `n` bays with the nose away from the street, and the way in.
export function bays(kit,x,z,n,taken,entry){
  const w=n*3+1
  surface(kit,x,z,w,12,ASPHALT,M.ROAD,.258,.04)
  if(entry)surface(kit,x-w/2+3.4,z+6+PAVEMENT/2,6,PAVEMENT,ASPHALT,M.ROAD,.258,.04)
  for(let i=0;i<=n;i++)kit.box(x-n*1.5+i*3,.262,z-3.2,.11,.014,5.4,LINE,M.MARK)
  for(const i of taken)parked(kit,x-n*1.5+1.5+i*3,z-3.2,i%4===1?TAU/2:0,KINDS[i%5])
}
export function schoolLot(kit,x,z){
  bays(kit,x,z,9,[1,2,4,7,8],true)
  hedge(new Plot(kit,x,z,0,28,1),-13.5,13.5,{v:7,high:.9})
}
// Vans deliver behind the shops. A tall hedge hides that from the school.
export function deliveries(kit,x,z,long){
  surface(kit,x,z,9,long,ASPHALT,M.ROAD,.258,.04)
  for(const [dz,turn,kind] of [[-13,0,'van'],[9,TAU/2,'van'],[17,TAU/2,'hatch']])parked(kit,x+1.6,z+dz,turn,kind)
  hedge(new Plot(kit,x,z,0,1,long),-long/2,long/2,{side:6,high:1.8})
}
