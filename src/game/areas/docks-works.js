// Built things of the harbour that are neither houses nor cranes: the hull on the
// slip, the lighthouse on the south corner and the gate of the lorries. Structures
// of members, see steelwork.js.
import {ID,MAT as M,TAU,link,part,rot,vec} from '../common.js'
import {TOP,gate,light,slip} from './docks-plan.js'
import {beam,box,hull,member,trim} from './docks-cranes.js'

const LEAD=0x8c4330,PLATE=0x6f7577,WOOD=0x7a5c3c,STEEL=0x8b8f8d,DARK=0x3a4246,CREAM=0xcfc8b6,LAMP=0xffb35c

// Half the width of the hull at a height, for a frame that is `full` wide.
function outline(full,high){
  const w=slip.beam*.5*full
  return [[w*.45,1.5],[w*.86,2.5],[w,4.4],[w*1.03,high]]
}
// One rib, bent like the skin that it will carry.
function rib(z,full,high){
  const line=outline(full,high),out=[beam([-line[0][0],1.5,z],[line[0][0],1.5,z],.3,LEAD)]
  for(const s of [-1,1])for(let i=1;i<line.length;i++)
    out.push(beam([s*line[i-1][0],line[i-1][1],z],[s*line[i][0],line[i][1],z],.24,LEAD))
  return out
}
// Plates between two ribs. `rows` of them reach up the side.
function skin(z,long,full,high,rows,color){
  const line=outline(full,high),out=[box(0,1.42,z,line[0][0]*2,.14,long,color)]
  for(const s of [-1,1])for(let i=1;i<=rows;i++){
    const a=vec(s*line[i-1][0],line[i-1][1],0),b=vec(s*line[i][0],line[i][1],0),d=b.clone().sub(a),mid=a.clone().lerp(b,.5)
    out.push(part(mid.x+s*.1,mid.y,z,.1,d.length()+.04,long,color,M.METAL,rot(0,0,Math.atan2(-d.x,d.y))))
  }
  return out
}
// A coaster on the ways: the bow is plated, amidships the side is open, and aft
// nothing but ribs stand on the keel.
function vessel(kit){
  const {x,z,long,high}=slip,n=5,step=long/n,members=[]
  const full=[.5,.88,1,1,.92],rows=[3,3,2,1,0],colors=[LEAD,LEAD,PLATE,LEAD,LEAD]
  for(let i=0;i<n;i++){
    const at=-long*.5+(i+.5)*step,parts=[box(0,1.2,at,.7,.5,step,LEAD)]
    members.push(member('crib'+i,[],5,170,[-1,0,1].map(s=>box(s*2.3,.5,at,1.2,1,2.4,WOOD,M.WOOD)),[hull(0,.5,at,5.6,1,2.4)]))
    for(let k=0;k<4;k++)parts.push(...rib(at+(k-1.5)*step*.25,full[i]*(i?1:.72+.14*k),high-(i===4?1.6:0)))
    parts.push(...skin(at,step-.06,full[i],high,rows[i],colors[i]))
    if(i<3)parts.push(box(0,high-1.2,at,slip.beam*full[i]*.98,.16,step-.1,PLATE))
    if(i===0)for(const s of [-1,1])parts.push(part(s*1.45,5.4,at-step*.5-1.2,.12,high-2,3.9,LEAD,M.METAL,rot(0,s*.82)))
    const w=slip.beam*full[i]
    members.push(member('hull'+i,['crib'+i],64,900,parts,[hull(0,1.9,at,w*.9,1.2,step-.1),
      ...[-1,1].map(s=>hull(s*w*.5,high*.5+1,at,.5,high-2.2,step-.1))],i?{on:['crib'+i,'hull'+(i-1)]}:{}))
  }
  // Staging along both sides.
  for(const s of [-1,1])for(const d of [-14,2,17]){
    const X=s*(slip.beam*.5+1.6),parts=[]
    for(const a of [-.6,.6])for(const c of [-4,0,4])parts.push(box(X+a,4.6,d+c,.09,9.2,.09,STEEL,M.METAL,ID,'rod'))
    for(const y of [2.6,5,7.4])parts.push(box(X,y,d,1.35,.08,8.6,WOOD,M.WOOD),...trim([box(X+s*.6,y+1,d,.05,.05,8.4,STEEL)]))
    parts.push(link(vec(X+s*.6,.2,d-4),vec(X+s*.6,7.4,d+4),.07,STEEL,M.METAL))
    members.push(member('staging'+s+d,[],2.4,110,parts,[hull(X,4.4,d,1.3,6.4,8.6)]))
  }
  kit.structure({name:'HULL 114',category:'structure',x,y:TOP,z,yaw:0,members})
  kit.place('SLIPWAY',x,z,'yard')
}

function lighthouse(kit){
  const {x,z}=light,members=[]
  const ring=(y,r,h,color,mat=M.CONCRETE)=>box(0,y+h*.5,0,r*2,h,r*2,color,mat,ID,'barrel')
  const tube=(id,on,y,r,h,color,mass)=>member(id,on,mass,900,[ring(y,r,h,color),ring(y+h-.18,r+.1,.18,CREAM),
    part(0,y+h*.55,r-.04,.8,1.5,.16,0x1c2930,M.GLASS)],[hull(0,y+h*.5,0,r*1.8,h,r*1.8)])
  members.push(member('foot',[],160,2400,[ring(0,4.3,1.7,0x9a958a),ring(1.7,3.5,1.6,0xaba699),box(0,2.4,3.4,1.5,2.6,.5,DARK),
    box(0,.4,4.7,2.4,.8,1.4,0x9a958a,M.CONCRETE)],[hull(0,1.6,0,7.2,3.2,7.2)]))
  members.push(tube('low',['foot'],3.3,2.85,6.4,CREAM,92),tube('mid',['low'],9.7,2.55,6.2,0xa2432c,74),tube('high',['mid'],15.9,2.25,6,CREAM,56))
  const top=[ring(21.9,3,.35,DARK,M.METAL),ring(22.25,1.45,2.6,0x20323a,M.GLASS),box(0,23.4,0,.9,1.3,.9,0xffe3a4,M.GLOW,ID,'drum'),
    ring(24.85,1.75,.25,0xa2432c,M.METAL),box(0,25.8,0,3.3,1.7,3.3,0xa2432c,M.METAL,ID,'cone'),box(0,27.4,0,.1,1.6,.1,DARK,M.METAL,ID,'rod')]
  for(let i=0;i<8;i++){
    const a=i/8*TAU
    top.push(box(Math.sin(a)*2.85,22.75,Math.cos(a)*2.85,.06,1.1,.06,DARK,M.METAL,ID,'rod'),
      box(Math.sin(a+TAU/16)*2.68,23.25,Math.cos(a+TAU/16)*2.68,2.2,.06,.06,DARK,M.METAL,rot(0,a+TAU/16)))
  }
  members.push(member('lantern',['high'],14,340,top,[hull(0,22.1,0,5.2,.4,5.2),hull(0,24.2,0,2.6,4,2.6)]))
  kit.structure({name:'LIGHTHOUSE',category:'structure',x,y:TOP,z,yaw:0,members})
  kit.place('LIGHTHOUSE',x,z,'landmark')
}

function truckGate(kit){
  const {x,z}=gate,posts=[-14,-7,0,7,14],members=posts.map((d,i)=>
    member('post'+i,[],2.2,260,[box(d,2.9,0,.46,5.8,.46,STEEL),box(d,.45,0,1,.9,5,0xb0ab9f,M.CONCRETE),...trim([box(d,.5,2.52,.9,.6,.04,0xb98a2f,M.STRIPE),box(d,.5,-2.52,.9,.6,.04,0xb98a2f,M.STRIPE)])],
      [hull(d,.45,0,1,.9,5),hull(d,3.3,0,.5,5,.5)]))
  const roof=[box(0,6.1,0,32,.5,9.4,0x5f6b6c,M.METAL),box(0,6.95,4.6,32,1.5,.3,0x2f454c,M.METAL),box(0,6.95,-4.6,32,1.5,.3,0x2f454c,M.METAL),
    kit.sign('IRONSIDE DOCKS',0,6.98,4.77,13.4,1.05,0xe6dcc4),kit.sign('IRONSIDE DOCKS',0,6.98,-4.77,13.4,1.05,0xe6dcc4,rot(0,Math.PI))]
  for(const d of [-10.5,-3.5,3.5,10.5])roof.push(box(d,5.8,0,.4,.09,5.4,LAMP,M.GLOW),
    kit.sign('TRUCKS ONLY',d,5.35,4.7,2.6,.4,0xf0d69a),box(d,6.1,-4.9,.5,.5,.2,d<0?0x53d06a:0xd8432c,M.GLOW,ID,'drum'))
  members.push(member('roof',posts.map((_,i)=>'post'+i),26,700,roof,[hull(0,6.3,0,32,.9,9.4)],{needs:3}))
  kit.structure({name:'TRUCK GATE',category:'structure',x,y:TOP,z,yaw:0,members})
  kit.place('TRUCK GATE',x,z,'gate')
}

export function buildWorks(kit){
  vessel(kit)
  lighthouse(kit)
  truckGate(kit)
}
