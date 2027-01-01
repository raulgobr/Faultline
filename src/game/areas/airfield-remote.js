import {MAT as M,ID,part,vec} from '../common.js'
import {REMOTE} from '../airfield-plan.js'
import {TYPES} from '../airliner-types.js'
import {blastFence} from './airport-field.js'
import {BLACK,CHALK,FLOOR,GALV,SAFETY,SIDES,YELLOW,quarter} from './airport-parts.js'
import {airliner} from './airport-planes.js'
import {beltLoader,cone,freight,fuelTruck,luggageTrain,powerCart,pusher,stairs} from './airport-props.js'

// The concrete between the piers and taxiway A: planes that wait for a crew or a spare
// part, and everything that the ground crews park between them, each kind in a row of
// its own. RAMP drives at z 919..935 and on the roads of SERVICE: nothing stands there,
// nor below the wings of those that roll along the lanes.
const TINTS=[0xaeb5b8,0xb9a98a,0x8fa0a8,0x7f8f86]
const row=(n,x,z,dx,dz,put)=>{for(let i=0;i<n;i++)put(x+i*dx,z+i*dz,i)}

// Blocks before and behind the wheels, cones around the wings, steps at the door.
function resting(kit,{x,z,size,livery},number){
  const t=TYPES[size],wing=t.span/2,half=t.long/2,[small,big]=t.gear.tyre
  airliner(kit,{type:size,livery,number,x,z})
  for(const [u,v,r,w] of [[0,t.gear.nose,small,.7],...t.gear.main.flatMap(([u,v])=>SIDES.map(s=>[s*u,v,big,1.2]))])
    for(const s of SIDES)kit.box(x+u,FLOOR+.09,z+v+s*(r+.1),w,.18,.22,YELLOW,M.PLAIN)
  for(const [u,v] of [[-wing-.8,2.4],[wing+.8,2.4],[-1.6,-half-.9],[1.6,-half-.9],[0,half+1]])cone(kit,x+u,z+v)
  powerCart(kit,x+t.r+2.2,z-half+4.2,.15)
  if(size==='narrow')stairs(kit,x-t.r-2.7,z+t.doors[0][0],-quarter)
}
// The tow bars that fit the different noses, side by side on trestles.
function towBars(kit,x,z){
  const parts=[...SIDES.map(s=>part(0,.34,s*1.5,3.2,.1,.12,GALV,M.METAL)),...SIDES.flatMap(s=>SIDES.map(e=>part(e*1.45,.17,s*1.5,.1,.34,.5,GALV,M.METAL)))]
  for(let i=0;i<5;i++){
    const u=(i-2)*.62
    parts.push(part(u,.46,0,.13,.13,4.6,[YELLOW,SAFETY,CHALK][i%3],M.METAL),part(u,.46,-2.4,.42,.1,.3,BLACK,M.METAL),part(u,.4,1.2,.3,.3,.12,BLACK,M.PLAIN))
  }
  Object.assign(kit.prop('rack',x,z,vec(3.2,.6,5),parts,ID,null,FLOOR),{mass:.5})
}
const crate=(kit,yaw=0)=>(x,z,i)=>freight(kit,x,z,yaw+((i*7)%5-2)*.02,TINTS[i%TINTS.length])
const trains=(kit,n,x,z,carts)=>row(n,x,z,3.6,0,(a,b)=>luggageTrain(kit,a,b,0,carts))

export function remoteStands(kit){
  REMOTE.forEach((stand,i)=>resting(kit,stand,i+1))
  // Below the closed end of pier A, and the yard east of it.
  row(7,467,895.5,3.2,0,crate(kit))
  row(4,466,902.5,3.3,0,(x,z)=>stairs(kit,x,z,0))
  row(3,483,903,3.4,0,(x,z)=>beltLoader(kit,x,z,0))
  towBars(kit,495.6,903)
  row(4,466,910.5,2.8,0,(x,z)=>powerCart(kit,x,z,0))
  row(3,482,909.6,4.4,0,(x,z)=>pusher(kit,x,z,0))
  trains(kit,3,545,888,4)
  for(const [k,n] of [5,5,4].entries())row(n,560,888+k*3,3.1,0,crate(kit))
  for(const [i,x] of [546,551.5].entries())fuelTruck(kit,x,909.5,0,3+i)
  row(4,560,909,3.3,0,(x,z)=>stairs(kit,x,z,0))
  // West of pier B, below its end, and east of it.
  row(5,689,889.5,3.3,0,(x,z)=>beltLoader(kit,x,z,0))
  trains(kit,3,709,887,4)
  row(5,689,899,2.9,0,(x,z)=>powerCart(kit,x,z,0))
  for(const k of [0,1])row(6,689,906+k*3,3.1,0,crate(kit))
  towBars(kit,714,911)
  row(5,733,900,3.5,0,(x,z)=>stairs(kit,x,z,0))
  row(2,737,909.6,5,0,(x,z)=>pusher(kit,x,z,0))
  for(const [i,x] of [798,803.5].entries())fuelTruck(kit,x,892,0,5+i)
  for(const k of [0,1,2])row(7,811,888+k*3,3.1,0,crate(kit))
  trains(kit,2,798,903,2)
  row(6,812,905,3.3,0,(x,z)=>beltLoader(kit,x,z,0))
  // Along the eastern edge, with their noses to the road.
  const east=965.5
  row(5,east,814,0,3.4,(x,z)=>beltLoader(kit,x,z,quarter))
  row(5,east,833,0,3.4,(x,z)=>stairs(kit,x,z,quarter))
  row(6,east,851,0,2.7,(x,z)=>powerCart(kit,x,z,quarter))
  row(7,east,871,0,2.8,crate(kit,quarter))
  // Who rolls along lane P1 turns his engines towards the field: lamellae in the west,
  // with gaps behind the stands. A plane that is pushed back and turns to the south
  // sweeps over them with its tail.
  for(const [z,n] of [[756,6],[827,6],[878,5]])blastFence(kit,331,z,quarter,n)
}
