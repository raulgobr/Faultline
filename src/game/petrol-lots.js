import {vec,quat,rot,part,placed,ID,MAT as M} from './common.js'
import {buildStation,ISLAND} from './petrol-model.js'

// Where the stations stand. Two take a quay park that had no building, the
// third one a broad lawn of the Northbank promenade. All towers keep their
// numbers. `turn` counts quarters from a front that faces south.
const sites=[
  {name:'Tidefuel South Quay',look:'tide',layout:'block',x:-84,z:196,turn:2,seed:1,tanker:true},
  {name:'Kittiwake Quay Gardens',look:'kitti',layout:'block',x:196,z:28,turn:3,seed:2},
  {name:'Redshank Tidewalk',look:'red',layout:'strip',x:-94,z:-484.7,turn:2,seed:3,north:true}
]
// Top of the pavement.
const GROUND=.22
const KERB=20.7,DRIVE=10.7,WIDTH=6.3
const verges={block:[[-12.4,-10.8,6.2,9.4],[11,-13,9,5]],strip:[]}
const within=(x,z,[cx,cz,w,d],margin=0)=>Math.abs(x-cx)<w*.5-margin&&Math.abs(z-cz)<d*.5-margin

// A frame that takes points of the city into the space of the lot.
function frame({x,z,turn}){
  const q=rot(0,turn*Math.PI/2),back=q.clone().invert(),origin=vec(x,GROUND,z),at=vec()
  return {q,origin,local:p=>at.copy(p).sub(origin).applyQuaternion(back)}
}

// Lawns, paths and fountains make room, and so does the kerbside furniture on
// the two driveways. Trees that stand on a verge of the station stay.
function clear(city,site,{lot},local){
  const block=site.layout==='block',beds=verges[site.layout]
  const inside=(p,m)=>p.x>lot.left-m&&p.x<lot.right+m&&p.z>lot.back-m&&p.z<lot.front+m
  const grate=(a,p)=>block&&(a.mat===M.BARK||a.shape==='grate')&&p.z>lot.front&&p.z<KERB&&Math.abs(p.x)<16
  const drive=p=>block&&p.z>lot.front-.5&&p.z<KERB+.5&&Math.abs(Math.abs(p.x)-DRIVE)<WIDTH*.5+1
  city.props=city.props.filter(o=>{
    const p=local(o.p)
    // Nothing may hide the pumps from the street.
    if(drive(p)||block&&o.kind==='tree'&&p.z>lot.front&&p.z<KERB&&Math.abs(p.x)<16)return false
    return !inside(p,.6)||o.kind==='tree'&&beds.some(b=>within(p.x,p.z,b,1.2))
  })
  city.fixed=city.fixed.filter(a=>{
    const p=local(a.p)
    if(a.p.y>4||a.s.x*a.s.z>700)return true
    if(block&&a.s.z>40&&Math.abs(p.x)<1&&Math.abs(p.z-KERB)<.1)return false
    return !inside(p,0)&&!((drive(p)||grate(a,p))&&Math.max(a.s.x,a.s.z)<3)
  })
}

// Dropped kerbs and the slabs that lead over the pavement.
function driveways(site,{lot}){
  const list=[]
  if(site.layout!=='block'){
    for(const s of [-1,1])list.push(part(s*13,.012,lot.front+.2,WIDTH,.03,1.2,0xa39f96,M.CONCRETE))
    return list
  }
  const kerb=(a,b)=>list.push(part((a+b)*.5,-.04,KERB,b-a,.16,.38,0xbcb8b1,M.CONCRETE))
  const near=DRIVE-WIDTH*.5,far=DRIVE+WIDTH*.5
  kerb(-20.74,-far);kerb(-near,near);kerb(far,20.74)
  for(const s of [-1,1])list.push(
    part(s*DRIVE,.011,(lot.front+KERB)*.5,WIDTH,.03,KERB-lot.front+.4,0xa39f96,M.CONCRETE),
    part(s*DRIVE,-.105,KERB+.76,WIDTH,.05,1.22,0x8f8c85,M.CONCRETE,rot(.178)))
  return list
}
function greens(site){
  const list=[]
  for(const [x,z,w,d] of verges[site.layout]){
    list.push(part(x,.03,z,w,.05,d,0x70834a,M.GRASS))
    for(const s of [-1,1])list.push(part(x,.03,z+s*d*.5,w+.24,.14,.14,0xbdb7aa),part(x+s*w*.5,.03,z,.14,.14,d,0xbdb7aa))
  }
  return list
}

// Who is there when the city opens. Cars stand beside an island with the
// filler on its side. The driver waits between the two, as far from the car as
// walkers like to keep, or the crowd would push them there.
const ASIDE=1.76
function customers(site,plan){
  const [cx,cz]=plan.canopy,[tx,tz]=plan.tanks,cars=[],people=[]
  const fill=(x,island,kind,heading)=>{
    const lane=cz+island*ISLAND.z+ISLAND.d*.5+.2
    cars.push({x,z:lane+ASIDE,turn:heading,kind})
    people.push({x:x+Math.sin(heading)*.9+.25,z:lane,face:Math.sin(heading)*.5})
  }
  fill(cx-2.5,1,site.seed%2?'suv':'car',-Math.PI/2)
  if(site.seed!==3)fill(cx+2.2,-1,site.seed%2?'car':'cab',Math.PI/2)
  if(site.tanker){
    cars.push({x:tx-3,z:tz+1.2,turn:Math.PI,kind:'tanker'})
    people.push({x:tx-.9,z:tz+3.1,face:Math.PI*.5})
  }
  return {cars,people}
}

function open(city,site){
  const {q,origin,local}=frame(site),{pieces,ground,plan,look}=buildStation(site)
  const world=(x,z,y=0)=>vec(x,y,z).applyQuaternion(q).add(origin)
  clear(city,site,plan,local)
  city.fixed.push(...placed([...ground,...greens(site),...driveways(site,plan)],origin,q))
  // The tanks lie under the forecourt, their fillers at the edge of it.
  const [cx,cz]=plan.canopy,[tx,tz]=plan.tanks
  const station={kind:'petrol',name:site.name,p:world(cx,cz),fill:world(tx,tz),tank:world(cx+(tx-cx)*.66,cz+(tz-cz)*.72),
    shop:world(...plan.shop),alive:true,look,pieces}
  for(const o of pieces){
    o.p.applyQuaternion(q).add(origin)
    o.q=quat().multiplyQuaternions(q,o.q??ID)
    o.station=station
  }
  const {cars,people}=customers(site,plan)
  station.customers=cars.map(c=>({p:world(c.x,c.z),turn:c.turn+site.turn*Math.PI/2,kind:c.kind}))
  station.drivers=people.map(a=>({p:world(a.x,a.z),turn:a.face+site.turn*Math.PI/2}))
  city.parks=city.parks.filter(p=>p.x!==site.x||p.z!==site.z)
  return station
}

// Call once every other object of the city is in place. The filters below
// never draw a random number, so nothing else in the city moves.
export function petrolStations(city){
  city.petrol=sites.filter(a=>city.expanded||!a.north).map(a=>open(city,a))
}
