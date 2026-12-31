// Districts filled to the budget of the brief, for measuring before (and
// against) the real ones: 16 buildings with 900 bays x storeys, 350 props, 40
// structures with 500 members, 6000 parts of the ground and 12 parked vehicles
// each. Takes the place of src/game/areas/index.js, see stand-in.mjs.
import {AREAS} from '../../src/game/world.js'
import {makeKit} from '../../src/game/areas/kit.js'
import {MAT as M,part,rot,seededChoice,vec} from '../../src/game/common.js'

const LIMIT={towers:16,volume:900,props:350,structures:40,members:500,fixed:6000,vehicles:12}
const crate=()=>[part(0,.6,0,1.2,1.2,1.2,0x8a6f4c,M.WOOD),part(0,1.23,0,1.26,.06,1.26,0x5b4a35,M.WOOD),
  ...[-1,1].flatMap(x=>[-1,1].map(z=>part(x*.6,.6,z*.6,.09,1.24,.09,0x4a3b2a,M.WOOD)))]
const drum=()=>[part(0,.45,0,.6,.9,.6,0x2f5a7a,M.METAL,undefined,'drum'),part(0,.3,0,.63,.05,.63,0x203f55,M.METAL,undefined,'drum'),
  part(0,.6,0,.63,.05,.63,0x203f55,M.METAL,undefined,'drum')]
const bench=()=>[part(0,.45,0,1.8,.07,.5,0x7a5b3a,M.WOOD),part(0,.8,-.24,1.8,.4,.06,0x7a5b3a,M.WOOD),
  ...[-.8,.8].map(x=>part(x,.22,0,.08,.44,.46,0x33383c,M.METAL))]
const loose=[['crate',vec(1.2,1.2,1.2),crate],['barrel',vec(.6,.9,.6),drum],['bench',vec(1.8,1,.5),bench]]

// Places on a raster inside a lot, in a random order.
function places(rng,lots,pitch,margin){
  const list=[]
  for(const {x0,x1,z0,z1} of lots)for(let x=x0+margin;x<=x1-margin;x+=pitch)for(let z=z0+margin;z<=z1-margin;z+=pitch)
    list.push([x,z,rng()])
  return list.sort((a,b)=>a[2]-b[2])
}
function towers(kit){
  const {rng,city,area}=kit,before=city.towers.length
  let volume=LIMIT.volume
  for(const [x,z] of places(rng,kit.lots,36,17)){
    const left=LIMIT.towers-(city.towers.length-before)
    if(!left)break
    const nx=5+Math.floor(rng()*2),nz=4+Math.floor(rng()*2)
    const levels=Math.max(1,Math.min(9,Math.round(volume/left/(nx*nz)*(.6+rng()*.8))))
    if(nx*nz*levels>volume)continue
    volume-=nx*nz*levels
    const b=kit.tower(x,z,{nx,nz,levels,style:Math.floor(rng()*6)})
    b.name??=area.name+' '+left
  }
}
function props(kit){
  const {rng}=kit
  let n=0
  for(const [x,z] of places(rng,kit.lots,9,3)){
    if(n>=LIMIT.props)break
    n++
    if(n%3===0)kit.tree(x,z,.7+rng()*.5)
    else if(n%5===0)kit.lamp(x,z,Math.floor(rng()*4))
    else{
      const [kind,size,parts]=seededChoice(rng,loose)
      kit.prop(kind,x,z,size,parts(),rot(0,rng()*6))
    }
  }
}
// Kerbs, slabs, painted lines, drains, rails: what a builder puts on the ground.
function paving(kit){
  const {rng,city,lots}=kit,sum=lots.reduce((s,l)=>s+(l.x1-l.x0)*(l.z1-l.z0),0)
  let left=LIMIT.fixed-lots.length-kit.area.streets.length
  for(const l of lots){
    const w=l.x1-l.x0,d=l.z1-l.z0,n=Math.round(LIMIT.fixed*w*d/sum)
    for(let i=0;i<n&&left>0;i++,left--){
      const x=l.x0+rng()*w,z=l.z0+rng()*d,k=i%6
      if(k===0)kit.box(x,.23,z,4+rng()*8,.02,4+rng()*8,0x9d9a92,M.CONCRETE)
      else if(k===1)kit.box(x,.235,z,.12,.015,6+rng()*20,0xe3aa45,M.MARK)
      else if(k===2)kit.box(x,.3,z,.3,.18,6+rng()*8,0xbcb8b1,M.CONCRETE)
      else if(k===3)kit.box(x,.24,z,.7,.04,.7,0x32353a,M.VENT,undefined,'drum')
      else if(k===4)kit.box(x,.7,z,.06,1,.06,0x484f55,M.METAL,undefined,'rod')
      else kit.box(x,1.15,z,3+rng()*5,.06,.06,0x484f55,M.METAL)
    }
  }
}
// A mast of members that stand on each other, by the contract of steelwork.js.
function structures(kit){
  const {rng}=kit,each=Math.floor(LIMIT.members/LIMIT.structures)
  places(rng,kit.lots,24,8).slice(0,LIMIT.structures).forEach(([x,z],n)=>{
    const members=Array.from({length:each},(_,i)=>({id:'m'+i,mass:2,hp:60,on:i?['m'+(i-1)]:[],
      parts:[part(0,i*2+1,0,1.2,2,1.2,0xb8562c,M.METAL),part(.5,i*2+1,.5,.12,2,.12,0x8a3c1c,M.METAL),part(-.5,i*2+1,-.5,.12,2,.12,0x8a3c1c,M.METAL)]}))
    kit.structure({name:'Mast '+n,category:'structure',x,z,yaw:rng()*3,members})
  })
}
function fill(kit){
  towers(kit);props(kit);paving(kit);structures(kit)
  places(kit.rng,kit.lots,14,6).slice(0,LIMIT.vehicles).forEach(([x,z],i)=>kit.vehicle(['truck','patrol','apc'][i%3],x,z,kit.rng()*6))
}
export function buildAreas(city,which,tools){
  for(const area of AREAS){
    if(which!==true&&!which.includes(area.id))continue
    const kit=makeKit(city,area,tools)
    kit.ground()
    fill(kit)
    city.areas.push(area)
  }
}
