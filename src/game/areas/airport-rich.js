import {BoxGeometry,CylinderGeometry,TorusGeometry} from 'three'
import {ID,MAT as M,part} from '../common.js'

// Close-ups of whole things. Seen from afar a member or a prop of the airport is made
// of boxes and tubes. Near the eye one baked mesh takes the place of all of them, see
// tools/models/terminal.mjs. The boxes therefore have names of their own here: they
// look like the common shapes, and their close-ups are empty.
const flattened=g=>{
  const {position,normal,uv}=(g.index?g.toNonIndexed():g).attributes,n=position.count,data=new Float32Array(n*8)
  for(let i=0;i<n;i++){
    data.set(position.array.subarray(i*3,i*3+3),i*8)
    data.set(normal.array.subarray(i*3,i*3+3),i*8+3)
    data.set(uv.array.subarray(i*2,i*2+2),i*8+6)
  }
  return data
}
const plain={
  box:()=>new BoxGeometry(),rod:()=>new CylinderGeometry(.5,.5,1,6),drum:()=>new CylinderGeometry(.5,.5,1,12),
  barrel:()=>new CylinderGeometry(.5,.5,1,36),ring:()=>new TorusGeometry(.47,.03,8,36),cone:()=>new CylinderGeometry(.025,.5,1,24)
}
const own=shape=>'ramp'+shape[0].toUpperCase()+shape.slice(1)
export const STAND_INS=Object.keys(plain).map(own)
// What they look like, by name.
export const standFor={...Object.fromEntries(Object.keys(plain).map(name=>[own(name),name])),rampWheel:'barrel',rampBag:'box'}
// The models themselves. From afar they are one triangle without a size.
export const WHOLE=['hallColumn','hallFront','hallDoor','hallGallery','hallTitle','hallBoard','hallDesk','hallSeats','hallTrolleys',
  'bridgePost','bridgeInner','bridgeOuter','bridgeLegs','bridgeCab','bridgePassage',
  'towerFoot','towerShaft','towerCollar','towerCab','towerRoof','towerMast',
  'rampCart','rampTractor','rampPusher','rampStairs','rampLoader','rampFreight','rampPower','rampFuelTank','rampFuelCab','rampTender','rampTenderBody',
  'kerbBench','kerbShelter','kerbTaxi','kerbBarrier','kerbMast','kerbBoard','kerbCone']
const whole=new Set(WHOLE)
export const isWhole=name=>whole.has(name)
export function richShapes(){
  const nothing=new Float32Array(24)
  for(const i of [0,8,16])nothing[i+4]=1
  return {rampBag:flattened(plain.box()),rampWheel:flattened(plain.barrel()),
    ...Object.fromEntries(Object.entries(plain).map(([name,make])=>[own(name),flattened(make())])),
    ...Object.fromEntries(WHOLE.map(name=>[name,nothing]))}
}

// What shines, what one looks through and what one reads stays what it is.
const stays=a=>a.mat===M.GLASS||a.mat===M.GLOW||a.mat===M.SIGN||!plain[a.shape]
// The parts of a thing with its close-up. `keep` picks more parts that stay. The model
// stands at (x,y,z), one unit to the metre, and paints itself in this colour. All
// wheels share one close-up of their own.
export function rich(name,parts,{x=0,y=0,z=0,q=ID,wide=1,tall=1,long=1,color=0xeef0ee,mat=M.PLAIN,keep=()=>false}={}){
  const model=Object.assign(part(x,y,z,wide,tall,long,color,mat,q,name),{cosmetic:true,whole:true})
  return [...parts.map(a=>stays(a)||keep(a)?a:{...a,shape:a.mat===M.TIRE?'rampWheel':own(a.shape),far:a.shape}),model]
}
