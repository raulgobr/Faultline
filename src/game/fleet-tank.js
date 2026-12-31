import {ID,MAT as M,part,rot} from './common.js'
import {ACROSS,ROAD_WHEEL,WHEELS,DRIVE,axle,end,spacing,stretches,leaning,advanceBelts} from './tank-belt.js'
import {boxes} from './tank-boxes.js'

// The battle tank. Its shapes are modelled in tools/models/tank*.mjs and carry
// their own finishes, so hull, turret and gun are one part each. ARMOUR sends the
// paint to materials/armour.js. Hulls, seat, muzzle and axes belong to the game.
export const ARMOUR=5200
const SAND=0xae9b77,PALE=0xcbbb98,DARK=0x776a51
const GLASS=0x193043,LAMP=0xffefcb,STOP=0xe4271b
const SIDES=[-1,1],ALONG=rot(Math.PI*.5),BACKWARD=rot(-Math.PI*.5),TURNED=rot(0,Math.PI)
// Floor of the turret, the axis it turns around, and the trunnion of the gun.
const FLOOR=1.57,AXIS=-.213,BORE=2.0315,TRUNNION=-1.873
export const LAMPS=[1.19,1.345,-3.41],TAILS=[1.38,1.31,3.72],SIGHT=[-.541,2.722,-.945]

export function tank(m){
  const {u,box,hull,joint}=m
  hull(0,.924,.121,3.418,1.099,7.078,48)
  hull(0,1.967,-.073,2.846,.981,3.622,21)
  hull(0,1.141,-3.232,3.181,.58,.855,7,rot(-.365))
  // `thin` parts are left out by the canvas fallback, which draws only boxes.
  const shape=(name,color,more)=>Object.assign(box(...boxes[name].p,...boxes[name].s,color,M.PLAIN,ID,name),{param:ARMOUR},more)
  shape('tankTub',DARK)
  shape('tankHull',SAND)
  shape('tankSkirts',SAND,{thin:true})
  shape('tankSkirtsOdd',PALE,{thin:true})
  for(const side of SIDES){
    hull(side*ACROSS,.518,0,.625,1.036,6.604,12)
    box(side*LAMPS[0],LAMPS[1],LAMPS[2],.15,.03,.15,LAMP,M.GLOW,ALONG,'drum')
    box(side*TAILS[0],TAILS[1],TAILS[2],.1,.03,.1,STOP,M.GLOW,BACKWARD,'drum')
  }
  runningGear(m)
  shape('tankBelts',DARK,{far:true,param:0})
  turret(m,shape)
  // The shadow is that of the plain shapes, with a block for wheels and belts.
  const casts=new Set(['tankHull','tankSkirts','tankTurret','tankRoof','tankMantlet','tankBarrel'])
  u.casters=[...u.parts.filter(a=>casts.has(a.shape)),...SIDES.map(side=>part(side*ACROSS,.36-u.s.y*.5,0,.5,.6,5.6,DARK))]
}
function runningGear({u,box,joint}){
  u.belts=[]
  const wheel=(side,y,z,r,shape,s)=>{
    const x=side*ACROSS,j=joint(x,y,z,()=>{
      Object.assign(box(x,y,z,...s,SAND,M.PLAIN,side>0?ID:TURNED,shape),{param:ARMOUR})
    })
    j.radius=r
    u.wheels.push(j)
  }
  for(const side of SIDES){
    for(let i=0;i<WHEELS;i++)wheel(side,axle.y,-axle.z+i*spacing,ROAD_WHEEL,'tankWheel',boxes.tankWheel.s)
    wheel(side,end.y,-end.z,DRIVE,'tankIdler',boxes.tankIdler.s)
    wheel(side,end.y,end.z,DRIVE,'tankSprocket',boxes.tankSprocket.s)
    for(const stretch of stretches){
      const name='tankBelt'+stretch.shape
      const a=box(side*ACROSS,stretch.y,stretch.z,...boxes[name].s,DARK,M.PLAIN,leaning(stretch),name)
      Object.assign(a,{tread:true,param:ARMOUR})
      u.belts.push({a,stretch})
    }
  }
  advanceBelts(u)
}
function turret({u,box,joint,muzzle},shape){
  u.recoil=.431
  u.turret=joint(0,FLOOR,AXIS,()=>{
    shape('tankTurret',SAND)
    shape('tankTurretOdd',PALE,{thin:true})
    shape('tankRoof',SAND,{thin:true})
    shape('tankStowage',DARK,{thin:true})
    u.sightGlass=box(...SIGHT,.3,.19,.05,GLASS,M.GLASS)
    u.gun=joint(0,BORE,TRUNNION,()=>{
      shape('tankBarrel',SAND)
      muzzle(0,BORE,TRUNNION-4.478)
    })
    // Follows the gun up and down, but stays where it is when that recoils.
    u.mantlet=joint(0,BORE,TRUNNION,()=>shape('tankMantlet',PALE,{thin:true}))
  })
}
