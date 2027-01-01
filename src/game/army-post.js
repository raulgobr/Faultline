import {vec,rot,part,placed,ID,MAT as M} from './common.js'
import {barrier,cone} from './street-furniture.js'

// Supply posts on the plaza and where the bridge reaches Northbank. The soldiers in the
// trucks of the army load up there: once the crates and drums of one are gone the next
// truck takes longer, see command.js. All tanks are kept at Fort Calder, see areas/fort.js.
const camps=[{x:28,z:75.4,yaw:0},{x:28.6,z:-473.4,yaw:-Math.PI/2}]

const sand=[0x9c8f6c,0x8d8160,0xa69a78,0x837856],olive=0x4d5439,shade=0x3b4130
const model=(kind,w,h,d,mass,parts,hulls)=>({kind,s:vec(w,h,d),mass,parts,hulls})
// Four courses of filled sacks, each laid across the joints below.
function sandbags(length){
  const parts=[],n=Math.round(length/.54)
  for(let row=0;row<4;row++)for(let i=0;i<n-row%2;i++){
    const wobble=((row*7+i*5)%6-2.5)*.02
    parts.push(part(wobble,.1+row*.185,(i-(n-1-row%2)/2)*.54,.44-row*.03,.2,.56,sand[(row*3+i*5)%4],M.PLAIN,rot(0,wobble*3),'trim'))
  }
  return model('sandbags',.46,.76,length,.42,parts)
}
function crates(){
  const parts=[],box=(x,y,z,turn)=>{
    const q=rot(0,turn)
    parts.push(part(x,y+.21,z,.5,.42,.94,olive,M.PLAIN,q),part(x,y+.4,z,.53,.05,.97,shade,M.PLAIN,q),part(x,y+.21,z,.52,.07,.96,shade,M.PLAIN,q))
  }
  box(-.29,0,.03,.03);box(.29,0,-.05,-.05);box(.02,.43,0,.14)
  return model('crates',1.14,.86,1.02,.21,parts)
}
function drums(){
  const parts=[]
  for(const [x,z,c] of [[-.31,-.2,olive],[.31,-.26,shade],[.02,.33,olive]]){
    parts.push(part(x,.44,z,.56,.88,.56,c,M.METAL,ID,'drum'))
    for(const y of [.3,.6])parts.push(part(x,y,z,.585,.03,.585,shade,M.METAL,ID,'drum'))
  }
  return model('drums',1.2,.88,1.2,.3,parts)
}
// A net on four poles that hangs through between them, in patches of colour.
function net(){
  const parts=[],poles=[]
  for(const x of [-1.62,1.62])for(const z of [-2.2,2.2])poles.push(part(x,1.36,z,.07,2.72,.07,0x59523f,M.PLAIN,ID,'rod'))
  const tones=[olive,0x6b6a48,0x5a4d38,shade]
  for(let i=0;i<4;i++)for(let k=0;k<5;k++){
    const x=(i-1.5)*.86,z=(k-2)*.94,sag=.5*(1-(x/1.7)**2)*(1-(z/2.4)**2)
    parts.push(part(x,2.7-sag,z,.93,.03,1.02,tones[(i*3+k*k)%4],M.PLAIN,rot(z*.12*(1-(x/1.7)**2),0,-x*.16*(1-(z/2.4)**2))))
  }
  return model('net',3.4,2.76,4.6,.12,[...poles,...parts],[...poles.map(a=>part(a.p.x,1.36,a.p.z,.09,2.72,.09)),part(0,2.45,0,3.4,.14,4.6)])
}

const GROUND=.22
// Sacks, crates, drums and a net between the stands. They are street furniture
// like any other: one blast and they fly. The seeded city knows nothing of them.
// Puts them up, with a mark on the map. `arena.supplies` is {x,z,goods} of each, and what
// has been moved or destroyed leaves `goods`.
export function stockPosts(arena){
  arena.supplies=camps.map(({x,z})=>({x,z,goods:new Set(),down:false}))
  for(const [i,camp] of camps.entries()){
    const {goods}=arena.supplies[i]
    arena.city?.places?.push({name:'Supply post',x:camp.x,z:camp.z,kind:'supply'})
    for(const o of campOf(camp)){
      if(o.kind==='crates'||o.kind==='drums'){
        goods.add(o)
        o.uprooted=()=>goods.delete(o)
      }
      arena.objects.push(o)
      arena.physics.mount(o)
    }
  }
}
function campOf(camp){
  const props=[],turn=rot(0,camp.yaw)
  const put=(m,x,z,yaw=0)=>{
    const p=vec(x,0,z).applyQuaternion(turn).add(vec(camp.x,GROUND+m.s.y*.5,camp.z)),down=vec(0,-m.s.y*.5,0)
    const o={kind:m.kind,p,q:rot(0,camp.yaw+yaw),s:m.s,mass:m.mass,parts:placed(m.parts,down)}
    if(m.detail?.length)o.streetDetail=placed(m.detail,down)
    if(m.hulls)o.hulls=placed(m.hulls,down)
    props.push(o)
  }
  put(sandbags(2.7),-3,-1.7,Math.PI/2)
  put(sandbags(2.7),3,-1.7,Math.PI/2)
  put(net(),0,.4,Math.PI/2)
  put(crates(),-1.15,.5,.2)
  put(crates(),-.1,.9,1.4)
  put(drums(),1.3,.6)
  put(barrier(true),0,-3.1,Math.PI/2)
  put(cone(),-1.5,-3)
  put(cone(),1.5,-3)
  return props
}
