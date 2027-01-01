import {MAT as M,rot,vec} from '../common.js'
import {QUARTER,lying,moved,paint} from './refinery-parts.js'
import {storageTank} from './refinery-tanks.js'
import {bund} from './refinery-ground.js'
import {board,hydrant,lorryRack,monitor} from './refinery-yard.js'
import {reachOf} from './refinery-plan.js'
import {works} from './works-models.js'
import {loose,parked} from './cargo-parts.js'
import {FLOOR} from './airport-parts.js'
import {FARM} from './cargo-plan.js'

// The fuel of the airport: six tanks in three bunds, foam, pumps, and the line that
// leads to the stands. Its fire goes the way of the one at Cinder Point, from vessel to
// vessel, see refinery-fire.js; what runs out of it is in cargo-fire.js.
const D=16.8,H=13

export function fuelFarm(kit){
  const {x,z,step,gap}=FARM
  let seed=60
  for(const [k,cx] of x.entries()){
    const tanks=[-1,1].map(s=>[0,s*gap/2])
    bund(kit,[cx-step/2+.6,cx+step/2-.6],[z-gap/2-D/2-2.6,z+gap/2+D/2+2.6],tanks.map(([u,v])=>[cx+u,z+v,D]))
    kit.structure({name:'Kerosene tanks '+(k*2+1)+' and '+(k*2+2),category:'tankfarm',x:cx,z,yaw:0,members:tanks.flatMap(([u,v],i)=>
      moved(storageTank({d:D,h:H,roof:(k+i)%2?'float':'cone',color:(k+i)%3?paint.white:paint.cream,band:0xc2491f,fuel:reachOf(D),name:'JET A-1',seed:++seed}),u,v,'t'+i))})
  }
  const x0=x[0]-step/2,x1=x.at(-1)+step/2,north=z-gap/2-D/2-4.6
  // Pipes along the bunds, with a valve at every tank.
  for(let u=x0+6;u<x1;u+=12.4){
    const parts=[lying(0,.55,-.5,.46,12,paint.silver,'x'),lying(0,.45,.25,.34,12,0xc2491f,'x'),...[-4,0,4].map(v=>works('worksPallet',paint.concrete,{at:vec(v,0,-.1),k:[.3,1.6,1.4]})),works('worksValve',paint.red,{at:vec(3,.55,-.5),k:1.1})]
    loose(kit,'pipes',u,north,[12,.9,1.8],parts,0,1.8)
  }
  for(let i=0;i<4;i++)loose(kit,'pump',x1+4+i*3.4,z-15,[2.4,1.3,.9],[works('worksPump',i%2?paint.blue:0xc2491f)],QUARTER,.9)
  for(const [u,v] of [[x0-1.4,-14],[x0-1.4,14],[x1+1.6,14],[x0+step,-23.4]])monitor(kit,u,z+v,kit.rng()*6)
  for(const u of [x0+8,x1-8])hydrant(kit,u,north-2)
  board(kit,x0+step*.5,north-1.6,'NO SMOKING',Math.PI);board(kit,x1-step*.5,north-1.6,'JET A-1',Math.PI,0xc2491f,0xf4f2e6)
  // Red bottles of foam beside the pumps, and the trucks that fill up here.
  foam(kit,x1+9,z+4)
  kit.place('Fuel farm',x[1],z,'works')
  kit.structure({name:'Filling rack',category:'structure',x:x0-10.6,y:FLOOR,z:z+6,yaw:QUARTER,members:lorryRack({bays:2,pitch:8,fuel:11}).map(m=>({...m,parts:m.parts.filter(a=>a.mat!==M.SIGN)}))})
  // Whoever takes one of these drives a bomb.
  parked(kit,['tanker',x0-7.3,z+5,0],['fueller',x0-13.9,z+8,Math.PI],['fueller',x0-10,z-15,2.9],['fueller',x0-5,z-22,1.45])
}
function foam(kit,x,z){
  const tank=u=>works('bulletTrim',paint.white,{at:vec(u,0),k:[.36,.86,.86],q:rot(0,QUARTER)})
  loose(kit,'exchanger',x,z,[6,3.3,7.4],[...[-1.6,1.6].flatMap(u=>[lying(u,1.95,0,2.6,7,paint.red,'z'),tank(u)]),works('worksPump',paint.blue,{at:vec(0,0,4.2)})],0,9).foam=true
}
