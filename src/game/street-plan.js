import {vec,rot,part,placed,seeded,ID,PITCH,SIDE,TAU,MAT as M} from './common.js'
import {treeGrate,newsBoxes,mailbox,meter,payStation,signPost,bollard,planter,bags,cafe,vendor,barrier,cone,
  steamStack,cabinet,kiosk,bikeRack,shedBay,SHED} from './street-furniture.js'

// Where kerbside objects stand. Every block side is laid out in its own frame: the
// kerb at x=-20.5, the building toward +x and z along the pavement. Walkers keep
// to 16.7 to 17.85 and turn aside for anything centred within .88 m, so the middle
// stays empty: objects stand on the kerb strip or on the forecourt of a set-back tower.
export const STRIP=-19.3,FORECOURT=-15.72
export const WALK=[-18.72,-15.81]
// Crossings start at 17.6. Keep every corner open for people and turning trucks.
const REACH=16.5,DOOR=4.7
const awnings=[0xb5402f,0x2f6a63,0xd7a13a,0x32506f,0xcfc8b6,0x8c3d52]
const hoarding=[0x2c5a4a,0x27507a,0x35604c]

function sideOf(city,near,x,z,k){
  const q=rot(0,k*TAU/4),back=q.clone().invert(),origin=vec(x,0,z),local=vec()
  const side={x,z,k,q,origin,taken:[],front:0,rest:false}
  for(const b of near.towers){
    const reach=k%2?b.d*.5+Math.abs(b.z-z):b.w*.5+Math.abs(b.x-x)
    side.front=Math.max(side.front,reach)
  }
  for(const o of near.props){
    local.copy(o.p).sub(origin).applyQuaternion(back)
    if(local.x>-16.6||local.x< -20.6||Math.abs(local.z)>20.6)continue
    if(o.kind==='shelter')side.rest=true
    const along=o.kind==='shelter'||o.kind==='bench'?Math.max(o.s.x,o.s.z)*.5+.35:
      o.kind==='tree'?1.05:o.kind==='hydrant'?1.25:.75
    side.taken.push({z:local.z,r:along,o})
  }
  return side
}

function put(city,side,m,x,z,turn=0){
  const base=vec(x,0,z).applyQuaternion(side.q).add(side.origin),offset=vec(0,-m.s.y*.5,0)
  const o={kind:m.kind,p:base.setY(.22+m.s.y*.5),q:rot(0,side.k*TAU/4+turn),s:m.s,mass:m.mass,parts:placed(m.parts,offset)}
  if(m.detail.length)o.streetDetail=placed(m.detail,offset)
  if(m.hulls)o.hulls=placed(m.hulls,offset)
  city.props.push(o)
  return o
}
const free=(side,z,half)=>Math.abs(z)+half<=REACH&&side.taken.every(t=>Math.abs(z-t.z)>half+t.r)
// Stand an object on the kerb strip where nothing else is in the way.
function stand(city,side,m,x,z,turn=0){
  const half=(turn?m.s.x:m.s.z)*.5
  if(!free(side,z,half))return false
  side.taken.push({z,r:half+.3})
  put(city,side,m,x,z,turn)
  return true
}
function fit(city,side,rng,m,x=STRIP,turn=0){
  for(let n=0;n<14;n++)if(stand(city,side,m,x,(rng()*2-1)*(REACH-m.s.z*.5),turn))return true
  return false
}

function works(city,side,rng){
  // A utility crew's pitch: an open cover between barriers, cones and a steam stack.
  const half=2.5
  for(let n=0;n<14;n++){
    const z=(rng()*2-1)*(REACH-half)
    if(!free(side,z,half))continue
    side.taken.push({z,r:half+.3})
    for(const s of [-1,1])put(city,side,barrier(s>0),STRIP,z+s*1.32,TAU/4)
    put(city,side,steamStack(),STRIP-.05,z+(rng()-.5)*.6)
    for(const s of [-1,1])put(city,side,cone(),STRIP+.1+s*.25,z+s*2.2)
    return
  }
}

const deck=[
  [.85,(c,s,r)=>fit(c,s,r,newsBoxes(r))],[.4,(c,s,r)=>fit(c,s,r,mailbox())],[.42,(c,s,r)=>fit(c,s,r,bags(r),STRIP-.2)],
  [.5,(c,s,r)=>fit(c,s,r,planter(r,1.5+r()*.7))],[.5,(c,s,r)=>fit(c,s,r,bikeRack(r))],[.22,(c,s,r)=>fit(c,s,r,vendor(r,awnings[Math.floor(r()*6)]),STRIP+.08)],
  [.2,(c,s,r)=>fit(c,s,r,kiosk(r))],[.13,works],[.3,(c,s,r)=>fit(c,s,r,cabinet(r),STRIP-.35)]
]

function kerb(city,side,rng){
  // Signs face the traffic at the corner. Meters and parking plates line the kerb.
  if(rng()<.8)stand(city,side,signPost(rng,[0,1,3][Math.floor(rng()*3)]),-20.12,rng()<.5?-15.95:15.95)
  const paid=rng()
  if(paid<.42)for(const z of [-12.7,-6.3,3.7,8.9])stand(city,side,meter(),-20.14,z)
  else if(paid<.8){
    fit(city,side,rng,payStation(),-19.95)
    for(const z of [-6.6,8.6])stand(city,side,signPost(rng,2),-20.14,z)
  }
  let count=0
  for(let i=deck.length-1,list=[...deck];i>=0&&count<4;i--){
    const [[chance,place]]=list.splice(Math.floor(rng()*list.length),1)
    if(rng()<chance&&place(city,side,rng))count++
  }
}

function forecourt(city,side,rng){
  const use=rng(),sign=rng()<.5?-1:1
  if(use<.42){
    const color=awnings[Math.floor(rng()*awnings.length)],n=2+Math.floor(rng()*2.3)
    for(let i=0;i<n;i++)put(city,side,cafe(rng,color),FORECOURT,sign*(DOOR+1.6+i*2.75))
    if(rng()<.6)put(city,side,planter(rng,1.4),FORECOURT+.02,-sign*(DOOR+1.4))
  }else if(use<.8){
    for(let z=DOOR;z<13;z+=1.75)for(const s of [-1,1])put(city,side,bollard(),FORECOURT-.02,s*z)
  }else for(const s of [-1,1])put(city,side,planter(rng,2.1),FORECOURT+.02,s*(DOOR+1.9))
}

// Scaffold sheds stand where a tower is set back, clear of its entrance canopy.
// Trees make way for them: the crew has not planted under a deck.
function shed(city,side,rng){
  const n=4,from=(rng()<.5?-1:1)*2.2,color=hoarding[Math.floor(rng()*hoarding.length)]
  const middle=z=>from+(z-(n-1)*.5)*SHED.bay
  const lo=middle(-.5)-.6,hi=middle(n-.5)+.6
  const cleared=new Set(side.taken.filter(t=>t.o?.kind==='tree'&&t.z>lo-1.6&&t.z<hi+1.6).map(t=>t.o))
  city.props=city.props.filter(o=>!cleared.has(o))
  side.taken=side.taken.filter(t=>!cleared.has(t.o))
  for(let i=0;i<n;i++)put(city,side,shedBay(rng,color,i===0,i===n-1),-19.85,middle(i))
}

// Flat covers and hatches are part of the paving. They need no body of their own.
function covers(city,side,rng){
  const flat=[]
  for(let i=0;i<2;i++)if(rng()<.7)flat.push(part(-19.5+rng()*.4,.229,(rng()*2-1)*15.6,.62,.022,.62+.4*(i*1),0x575d5f,M.METAL))
  if(rng()<.45){
    // Cellar doors: two steel leaves with a dark seam.
    const z=(rng()<.5?-1:1)*(7+rng()*6)
    for(const s of [-1,1])flat.push(part(-16.02,.232,z+s*.47,1.1,.03,.9,0x666c6d,M.METAL),part(-15.62,.25,z+s*.12,.14,.02,.03,0x2a2f31,M.METAL))
    flat.push(part(-16.02,.228,z,1.2,.022,1.98,0x2f3436,M.METAL))
  }
  // The ones in the road lie all but level with it, or tyres would hit them.
  if(rng()<.6)flat.push(part(-23.9-rng()*1.4,.003,(rng()*2-1)*14,.72,.02,.72,0x3a3e41,M.VENT,ID,'drum'))
  if(rng()<.5)flat.push(part(-22.2,.003,(rng()*2-1)*14,.26,.018,.26,0x44494b,M.METAL,ID,'drum'))
  city.fixed.push(...placed(flat,side.origin,side.q))
}

export function dressStreets(city){
  const rng=seeded(52711),sides=[]
  const blocks=new Map(),key=(x,z)=>Math.floor(x/PITCH)*64+Math.floor(z/PITCH)
  const at=(x,z)=>{
    const k=key(x,z)
    if(!blocks.has(k))blocks.set(k,{towers:[],props:[]})
    return blocks.get(k)
  }
  for(const b of city.towers)at(b.x,b.z).towers.push(b)
  for(const o of city.props)at(o.p.x,o.p.z).props.push(o)
  for(let i=-SIDE;i<SIDE;i++)for(let j=-SIDE;j<SIDE;j++)for(let k=0;k<4;k++){
    const x=(i+.5)*PITCH,z=(j+.5)*PITCH
    sides.push(sideOf(city,at(x,z),x,z,k))
  }
  const setBack=side=>side.front>9&&side.front<13.2
  // Spread the sheds over the city: one in every six suitable fronts.
  const sheds=new Set(sides.filter(s=>setBack(s)&&!s.rest&&!s.taken.some(t=>t.o.kind==='bench')).filter((_,i)=>i%6===2))
  for(const side of sides){
    if(sheds.has(side))shed(city,side,rng)
    else if(setBack(side))forecourt(city,side,rng)
    kerb(city,side,rng)
    covers(city,side,rng)
    for(const {o} of side.taken)if(o?.kind==='tree')city.fixed.push(...treeGrate(o.p.x,.215,o.p.z))
  }
}
