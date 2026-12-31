import {ID,MAT as M,PITCH,link,part,placed,rot,vec} from './common.js'

// Three small substations in the open, each of them the supply of a quarter of
// its shore: two transformers under a portal with insulators, behind a fence.
//   x, z, yaw   the middle of the yard, whose long side runs along its own Z
//   blocks      [left, right, top, bottom] lines of the lattice that it feeds
export const YARDS=[
  {name:'West Quay substation',x:-233.55,z:-84,yaw:0,blocks:[-4,0,-4,0]},
  {name:'East Quay substation',x:233.55,z:84,yaw:Math.PI,blocks:[0,4,0,4]},
  {name:'Northbank substation',x:-66,z:-480,yaw:Math.PI/2,blocks:[-2,1,-13,-9]}
]
const LONG=9.4,WIDE=3.5           // inside of the fence
const PAD=.16,HIGH=2.1
const GREY=0x848d8f,DARK=0x3c4245,OXIDE=0x6b3a2a,STEEL=0x767e81,STONE=0x9d9a92,AMBER=0xd9a21f

function transformer(){
  const parts=[part(0,.98,0,1.05,1.5,1.7,GREY,M.METAL),part(0,.12,0,1.2,.16,1.9,DARK,M.METAL),
    part(0,2.02,.1,.42,1.5,.42,GREY,M.METAL,rot(Math.PI/2),'drum'),part(0,1.77,0,1.12,.07,1.78,DARK,M.METAL)]
  // Cooling fins on both flanks.
  for(const side of [-1,1])for(let i=0;i<5;i++)parts.push(part(side*.66,.95,(i-2)*.33,.24,1.22,.07,GREY,M.METAL))
  for(let i=0;i<3;i++)parts.push(part(-.2,2.2,(i-1)*.52,.13,.8,.13,OXIDE,M.PLAIN,ID,'drum'),part(-.2,2.63,(i-1)*.52,.05,.12,.05,STEEL,M.METAL,ID,'drum'))
  return {kind:'transformer',s:vec(1.6,2.6,1.94),mass:3.6,parts,detail:[part(.53,1.1,.35,.01,.34,.34,AMBER,M.PLAIN),part(.53,.6,-.3,.05,.3,.22,DARK,M.METAL)]}
}
// The wires come in over it. Two posts and a beam, open in between.
function portal(){
  const reach=LONG*.5-.5,parts=[part(0,4.7,0,.2,.2,2*reach+.5,STEEL,M.METAL)]
  const hulls=[part(0,4.7,0,.2,.2,2*reach+.5)]
  for(const z of [-reach,reach]){
    parts.push(part(0,2.35,z,.18,4.7,.18,STEEL,M.METAL),link(vec(0,3.7,z),vec(0,4.62,z*.78),.09,STEEL,M.METAL,'box'))
    hulls.push(part(0,2.35,z,.2,4.7,.2))
  }
  for(let i=0;i<6;i++){
    const z=(i<3?-2.2:2.2)+(i%3-1)*.52
    parts.push(part(0,4.34,z,.12,.52,.12,OXIDE,M.PLAIN,ID,'drum'),link(vec(0,4.08,z),vec(-.2,2.7,z),.028,0x15181a,M.WIRE))
  }
  return {kind:'gantry',s:vec(.24,4.9,2*reach+.5),mass:.62,parts,hulls}
}
function fence(long){
  const parts=[],detail=[]
  for(const y of [.14,1.9])parts.push(part(0,y,0,.05,.05,long,STEEL,M.METAL))
  for(let i=0,n=Math.ceil(long/2.4);i<=n;i++)parts.push(part(0,1.05,(i/n-.5)*(long-.07),.07,HIGH,.07,STEEL,M.METAL))
  for(let i=1,n=Math.round(long/.3);i<n;i++)detail.push(part(0,1.02,(i/n-.5)*long,.022,1.8,.022,STEEL,M.METAL,ID,'rod'))
  return {kind:'fence',s:vec(.09,HIGH,long),mass:.022*long,parts,detail}
}

function build(city,{name,x,z,yaw,blocks:[left,right,top,bottom]}){
  const turn=rot(0,yaw)
  const put=(o,dx,dz,q=ID)=>{
    const down=vec(0,-o.s.y*.5,0),{detail,hulls}=o
    const prop={kind:o.kind,p:vec(dx,PAD+o.s.y*.5,dz).applyQuaternion(turn).add(vec(x,0,z)),q:turn.clone().multiply(q),
      s:o.s,mass:o.mass,parts:placed(o.parts,down)}
    if(detail)prop.streetDetail=placed(detail,down)
    if(hulls)prop.hulls=placed(hulls,down)
    city.props.push(prop)
    return prop
  }
  city.fixed.push(part(x,PAD*.5,z,WIDE+.3,PAD,LONG+.3,STONE,M.CONCRETE,turn))
  const units=[-2.2,2.2].map(dz=>put(transformer(),0,dz))
  put(portal(),0,0)
  for(const s of [-1,1]){
    put(fence(LONG),s*WIDE*.5,0)
    put(fence(WIDE),0,s*LONG*.5,rot(0,Math.PI/2))
  }
  const cells=[]
  for(let i=left;i<right;i++)for(let j=top;j<bottom;j++)cells.push([(i+.5)*PITCH,(j+.5)*PITCH])
  return {name,p:vec(x,1.4,z),blocks:cells,units}
}
// Only the city with the new districts has them.
export function substations(city){
  city.substations=YARDS.map(yard=>build(city,yard))
}
