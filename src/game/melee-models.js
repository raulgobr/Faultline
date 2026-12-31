import {vec,quat,rot,part,link,UP,ID,TAU,MAT as M,damp,clamp} from './common.js'

const rubber=0x171b1e,leather=0x39362f,canvas=0x514b3d,steel=0xa9b4ba,edge=0xe6edf2
const iron=0x46525b,blue=0x1e2d36,brass=0xc39454,orange=0xe5621d,ivory=0xd6c9ac
const across=rot(0,0,-Math.PI/2),front=rot(Math.PI/2),left=rot(0,0,Math.PI/2)

// Each station gives its height, cutting edge, grind line, spine and
// half thickness, in metres. The sword sweeps back into the point and
// the forged axe flares out below the eye into a bearded heel.
const blade=[
  [.124,-.023,-.013,.023,.0052],[.292,-.022,-.012,.023,.0049],
  [.506,-.018,-.008,.025,.0045],[.703,-.011,-.002,.029,.0041],
  [.836,-.004,.005,.033,.0037],[.898,.001,.010,.036,.0034],
  [.923,.013,.022,.037,.0028],[.941,.029,.034,.038,.0016],
  [.949,.038,.0385,.039,.0003]
]
const head=[
  [.494,-.173,-.171,-.168,.003],[.51,-.175,-.159,-.146,.008],
  [.54,-.18,-.147,-.103,.014],[.561,-.182,-.144,-.055,.019],
  [.579,-.183,-.143,-.019,.025],[.59,-.183,-.143,.073,.03],
  [.646,-.181,-.145,.077,.034],[.69,-.177,-.138,.074,.032],
  [.706,-.173,-.135,.059,.026],[.714,-.17,-.135,-.034,.022],
  [.728,-.165,-.136,-.106,.013],[.74,-.158,-.156,-.155,.002]
]
const surfaces={
  forgedBlade:[blade,false,.007,.036,.0104],
  polishedBlade:[blade,true,-.018,.011,.0064],
  forgedCheek:[head,false,-.031,.215,.068],
  polishedBit:[head,true,-.162,.041,.022]
}

function profile([rows,polished,x,w,d]){
  const y=rows[0][0],h=rows.at(-1)[0]-y,axe=rows===head
  const shape=polished?[[0,.042],[.16,.19],[1,axe?.32:.58]]:
    axe?[[0,.32],[.36,.63],[.55,.76],[.65,.99],[.86,1],[1,.77]]:
    [[0,.58],[.47,.97],[.58,1],[.62,.76],[.72,.74],[.766,.97],[.9,.97],[1,.52]]
  const side=sign=>rows.map(([t,l,m,r,z])=>shape.map(([u,f])=>
    vec(polished?l+(m-l)*u:m+(r-m)*u,t,z*f*sign)))
  const plus=side(1),minus=side(-1),data=[]
  const vertex=(p,n)=>data.push((p.x-x)/w,(p.y-y)/h-.5,p.z/d,
    n.x,n.y,n.z,(p.x-x)/w+.5,(p.y-y)/h)
  // The instance shader rotates normals directly. Bake the angles from
  // the actual millimetre-scale cross section before normalising vertices.
  const triangle=(a,b,c)=>{
    const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    vertex(a,n);vertex(b,n);vertex(c,n)
  }
  const quad=(a,b,c,d)=>{triangle(a,b,c);triangle(a,c,d)}
  for(let i=1;i<rows.length;i++){
    const p=plus[i-1],q=plus[i],r=minus[i-1],s=minus[i]
    for(let j=1;j<shape.length;j++){
      quad(p[j-1],p[j],q[j],q[j-1])
      quad(r[j],r[j-1],s[j-1],s[j])
      if(i===1)quad(r[j-1],r[j],p[j],p[j-1])
      if(i===rows.length-1)quad(q[j-1],q[j],s[j],s[j-1])
    }
    if(polished)quad(r[0],p[0],q[0],s[0])
    else quad(p.at(-1),r.at(-1),s.at(-1),q.at(-1))
  }
  return new Float32Array(data)
}

export function meleeShapes(){
  return Object.fromEntries(Object.entries(surfaces).map(([name,spec])=>[name,profile(spec)]))
}

export function add(arr,x,y,z,w,h,d,color,shape='trim',q=ID,finish=0,mat=M.DEVICE){
  const turned=shape==='barrel'||shape==='rod'||shape==='drum'
  arr.push(part(x,y,z,w,h,d,color,mat,q,shape,finish+(turned?8:0)))
}

function forging(arr,name,color,paint=false){
  const [rows,,x,w,d]=surfaces[name],lo=rows[0][0],hi=rows.at(-1)[0]
  add(arr,x,(lo+hi)*.5,0,w,hi-lo,d,color,name,ID,paint?2:1)
}

export function stud(arr,x,y,z,r,q=front){
  const a=vec(x,y,z).addScaledVector(UP.clone().applyQuaternion(q),.0025)
  add(arr,x,y,z,r*2,.005,r*2,steel,'drum',q,1)
  add(arr,a.x,a.y,a.z,r,.001,r,rubber,'rod',q)
}

function sword(){
  const a=[]
  forging(a,'forgedBlade',steel)
  forging(a,'polishedBlade',edge)
  add(a,0,-.045,0,.048,.282,.039,0xbdab8b,'barrel',ID,2)
  // Crossed bands leave the light grip backing visible in diamonds.
  for(let i=0;i<13;i++)for(const side of [-1,1]){
    const y=-.166+i*.019
    for(const dir of [-1,1])add(a,0,y,.0174*side,.051,.0098,.007,
      dir>0?blue:0x101c25,'trim',rot(0,0,dir*.41),0,M.WIRE)
  }
  for(const [y,w,h,c] of [[-.182,.052,.022,iron],[-.194,.047,.005,brass],
    [.072,.052,.023,blue],[.083,.055,.006,brass],[.09,.132,.011,blue],
    [.092,.134,.003,brass],[.096,.125,.006,iron],[.101,.066,.005,brass]]){
    add(a,0,y,0,w,h,w*.82,c,'barrel',ID,1)
  }
  for(let i=0;i<8;i++){
    const q=rot(0,i*TAU/8)
    const p=vec(.047,0,0).applyQuaternion(q)
    add(a,p.x,.099,p.z*.82,.018,.002,.006,brass,'trim',q,1)
  }
  add(a,0,.118,0,.055,.032,.02,brass,'trim',ID,1)
  add(a,0,.134,0,.052,.002,.018,0xe7be78,'box',ID,1)
  for(let i=0;i<4;i++)add(a,-.009+i*.005,.118,.0101,.002,.013,.0007,
    0x594128,'box',rot(0,0,-.25),1)
  return a
}

function axe(){
  const a=[]
  forging(a,'forgedCheek',0xcb4224,true)
  forging(a,'polishedBit',edge)
  add(a,0,.242,0,.052,.812,.047,0xa97948,'barrel',ID,0,M.WOOD)
  add(a,0,.447,0,.061,.284,.052,0x714931,'barrel',ID,0,M.WOOD)
  for(const [y,h,r,c] of [[-.164,.029,.065,blue],[-.146,.011,.061,orange],
    [.004,.304,.058,rubber],[.168,.02,.057,orange],[.53,.1,.07,iron],[.581,.02,.074,steel],
    [.709,.012,.069,iron],[.717,.007,.051,0x876646]]){
    add(a,0,y,0,r,h,r*.861,c,'barrel',ID,c===orange?2:1,c===rubber?M.WIRE:M.DEVICE)
  }
  for(let i=0;i<19;i++)add(a,0,-.127+.015*i,0,.059,.005,.052,0x343834,'drum',ID,0,M.WIRE)
  for(let i=0;i<4;i++)add(a,0,.493+.022*i,0,.072,.005,.061,rubber,'drum',ID,1)
  add(a,.078,.642,0,.019,.106,.061,iron,'trim',ID,1)
  add(a,.089,.641,0,.006,.094,.053,steel,'box',ID,1)
  for(const side of [-1,1]){
    const q=side>0?front:rot(-Math.PI/2)
    add(a,.009,.644,side*.032,.079,.053,.008,0x953422)
    add(a,.009,.644,side*.036,.069,.043,.005,iron,'trim',ID,1)
    for(let i=0;i<3;i++)add(a,.003+i*.01,.644,side*.039,.004,.03,.002,brass,'box',rot(0,0,-.45),1)
    stud(a,-.016,.643,side*.039,.006,q)
    stud(a,.034,.643,side*.039,.006,q)
  }
  return a
}

export function tube(a,from,to,w,color,mat=M.WIRE){
  const tube=link(from,to,w,color,mat,'drum')
  tube.param=mat===M.WIRE?8:9
  a.push(tube)
}

// The chain runs around a drive sprocket inside the clutch cover and
// a smaller-looking exposed nose, on a single continuous pitch line.
const barX=-.08,barY=.002,drive=-.057,nose=-.843,R=.063
const run=drive-nose,lap=2*run+TAU*R,links=62
function chainsaw(){
  const a=[]
  const box=(...args)=>add(a,...args)
  const shaft=(x,y,z,diameter,length,c)=>box(x,y,z,diameter,length,diameter,c,'barrel',left,1)
  box(barX,barY,(drive+nose)*.5,.015,R*2,run,steel,'box',ID,1)
  for(const z of [drive,nose])shaft(barX,barY,z,R*2,.015,steel)
  shaft(barX,barY,nose,.079,.016,iron)
  shaft(barX,barY,nose,.06,.017,steel)
  for(let i=0;i<5;i++){
    const u=i*TAU/5
    shaft(barX,barY+.021*Math.cos(u),nose+.021*Math.sin(u),.007,.019,blue)
  }
  for(const side of [-1,1]){
    const x=barX+.008*side
    for(const k of [-1,1])box(x,barY+k*.053,-.5,.001,.005,.664,iron,'box',ID,1)
    box(x,.002,-.539,.0015,.048,.207,iron,'trim',ID,2)
    for(let i=0;i<3;i++)box(x+.00084*side,.002,-.61+i*.024,.001,.037,.014,ivory,'box',rot(-.35),2)
    box(x+.00084*side,.002,-.505,.001,.019,.104,orange,'box',ID,2)
  }
  // Engine block, clutch housing, fuel cell and the vented orange hood.
  box(.008,-.064,.006,.243,.12,.275,ivory,'trim',ID,2)
  box(.006,-.119,-.002,.225,.025,.244,rubber,'trim',ID,0,M.WIRE)
  box(0,.01,0,.233,.158,.295,blue)
  box(.006,.069,.018,.223,.118,.217,orange,'trim',ID,2)
  box(.006,.126,.024,.195,.024,.202,0xb5441c,'trim',ID,2)
  box(.006,.14,.026,.188,.024,.19,orange,'trim',ID,2)
  box(.014,.153,.045,.147,.009,.118,blue)
  for(let i=0;i<8;i++)box(.014,.159,.094-i*.014,.143,.005,.007,iron,'trim',ID,1)
  for(const x of [-.073,.089])stud(a,x,.151,-.049,.006,ID)
  for(const side of [-1,1]){
    const q=side<0?left:across
    box(.113*side,.038,.033,.016,.081,.157,0xba431a,'trim',ID,2)
    for(let i=0;i<7;i++)box(.122*side,.042,-.012+.017*i,.008,.05,.009,rubber,'box',rot(.28),0,M.WIRE)
    box(.119*side,-.036,-.104,.038,.139,.144,iron,'trim',ID,1)
    box(.14*side,-.031,-.104,.014,.112,.12,0xa9a89a,'trim',ID,2)
    for(const z of [-.135,-.073])stud(a,.147*side,-.029,z,.013,q)
    shaft(.118*side,-.069,.072,.062,.025,rubber)
    shaft(.132*side,-.069,.072,.046,.017,blue)
    box(.14*side,-.069,.072,.006,.011,.036,orange,'trim',ID,2)
  }
  // Chain brake, kickback shield, felling dogs and the tubular front handle.
  for(const x of [-.109,.102]){
    tube(a,vec(x,-.071,-.081),vec(x,.15,-.225),.02,iron,M.DEVICE)
    for(let i=0;i<4;i++)box(x,.029-i*.036,-.168,.008,.023,.056,steel,'trim',rot(-.46),1)
  }
  box(.003,.149,-.221,.267,.099,.022,rubber,'trim',rot(-.24),0,M.WIRE)
  box(.003,.17,-.218,.241,.039,.014,iron,'trim',rot(-.24))
  for(let i=0;i<5;i++)box(.003,.132+i*.012,-.2-i*.003,.223,.004,.006,0x2a3237)
  const rail=[vec(-.11,-.066,.074),vec(-.166,-.044,.048),vec(-.166,.149,-.082),
    vec(-.126,.188,-.102),vec(.077,.188,-.102),vec(.144,.14,-.095),vec(.127,-.05,-.015)]
  for(let i=1;i<rail.length;i++){
    tube(a,rail[i-1],rail[i],.033,rubber)
    box(...rail[i].toArray(),.034,.034,.034,rubber,'ball',ID,0,M.WIRE)
  }
  for(const x of [-.122,.05])box(x,.188,-.102,.039,.015,.039,0x383c3c,'drum',across)
  // Rear handle leaves a real opening behind the throttle lever.
  tube(a,vec(.029,-.094,.088),vec(.029,-.097,.253),.038,blue)
  tube(a,vec(.029,-.097,.253),vec(.029,.073,.216),.042,rubber)
  tube(a,vec(.029,.073,.216),vec(.029,.069,.106),.047,blue)
  box(.028,.03,.203,.022,.049,.015,orange,'trim',rot(-.19),2)
  box(.029,.078,.172,.03,.016,.071,rubber,'trim',ID,0,M.WIRE)
  box(-.061,.049,.141,.032,.024,.021,orange,'trim',ID,2)
  box(-.049,-.038,.144,.095,.028,.009,0xe49e39,'box',ID,2,M.STRIPE)
  return a
}

// The thumb crosses the upper two fingers. The knuckle pads and seams
// turn with each glove, while the forearm follows its wrist separately.
export function glove(sign){
  const a=[]
  const pad=(x,y,z,w,h,d,c,shape='trim',q=ID)=>add(a,sign*x,y,z,w,h,d,c,shape,q,0,M.WIRE)
  const at=(x,y,z)=>vec(sign*x,y,z)
  pad(.021,0,.028,.089,.121,.073,leather,'hand',rot(0,.33*sign))
  pad(.026,-.007,.047,.07,.092,.032,canvas,'trim',rot(0,.32*sign,-.13*sign))
  pad(.028,-.013,.064,.043,.039,.007,rubber,'trim',rot(0,.32*sign,-.14*sign))
  for(let i=0;i<3;i++)pad(.016+i*.009,-.013,.07-i*.003,.004,.024,.004,
    i===0?orange:0x797869,'box',rot(0,.32*sign,.38*sign))
  for(let i=0;i<4;i++){
    const y=.037-i*.024,w=i===3?.021:.0245
    const k=at(.043,y,.016),m=at(.035,y+.002,-.024),u=at(-.008,y+.003,-.036)
    const tip=at(-.029+(i===3?.014:0),y+.002,-.018)
    tube(a,k,m,w,leather)
    tube(a,m,u,w,0x322d27)
    tube(a,u,tip,w,rubber)
    pad(.037,y+.001,-.022,.028,w,.029,rubber,'ball')
    pad(.047,y,.019,.035,w*.93,.039,0x222728,'trim',rot(0,.15*sign))
    pad(.048,y,.036,.024,w*.75,.013,0x424644)
  }
  tube(a,at(.027,.009,.052),at(-.012,.041,.046),.039,leather)
  tube(a,at(-.012,.041,.046),at(-.034,.04,.018),.034,canvas)
  pad(-.032,.04,.017,.032,.035,.032,rubber,'ball')
  return a
}

const linkSize=vec(.023,.013,lap/links*.95),pinSize=vec(.009,.027,.009)
const tooth=vec(.013,.018,.017),rightAxis=vec(1),pick=rot(.4)
function chain(batch,p,q,phase){
  const offset=vec(),delta=vec(),joint=quat(),side=quat()
  for(let i=0;i<links;i++){
    const distance=(phase+i*lap/links)%lap
    const back=distance>=lap*.5
    const d=back?distance-lap*.5:distance
    const sign=back?-1:1,angle=Math.max(0,d-run)/R
    const z=(back?nose:drive)-sign*(Math.min(run,d)+R*Math.sin(angle))
    offset.set(barX,barY+sign*R*Math.cos(angle),z).applyQuaternion(q).add(p)
    joint.setFromAxisAngle(rightAxis,-angle-(back?Math.PI:0)).premultiply(q)
    batch.add('box',offset,linkSize,joint,i%3?blue:iron,M.DEVICE,1)
    batch.add('rod',offset,pinSize,side.multiplyQuaternions(joint,left),steel,M.DEVICE,9)
    if(i%2===0){
      offset.add(delta.set(i%4?.007:-.007,.009,-.003).applyQuaternion(joint))
      batch.add('box',offset,tooth,side.copy(joint).multiply(pick),edge,M.DEVICE,1)
    }
  }
}

// Grip poses in view space, in metres and radians. Interpolate through
// contact with a continuous velocity, slowing at either end of the swing.
const rest={
  katana:[.278,-.216,-.54,-.822,.22,.10],
  axe:[.319,-.25,-.566,-.413,.18,.12],
  chainsaw:[.332,-.264,-.749,.18,.54,-.076]
}
const arcs={
  slash:[[.425,-.06,-.505,-.26,.12,-.58],[.092,-.169,-.74,-1.31,.06,.075],[-.285,-.253,-.64,-.925,.74,.45]],
  reverse:[[-.315,-.143,-.61,-.68,.78,.45],[-.073,-.155,-.715,-1.33,-.06,-.056],[.427,-.177,-.506,-.485,-.36,-.72]],
  thrust:[[.19,-.204,-.441,-1.204,.20,.43],[.044,-.095,-.834,-1.47,.04,.044],[.05,-.109,-.795,-1.44,.05,.083]],
  heavy:[[.36,.06,-.51,.21,.12,-.59],[.109,-.121,-.743,-1.149,.092,.03],[.089,-.357,-.66,-1.855,.24,.08]]
}
const beat=[0,.25,.48,.70,1]
function strike(idle,variant,phase){
  if(!(phase>0&&phase<1))return idle
  const arc=arcs[variant]||arcs.slash
  const i=phase<beat[1]?0:phase<beat[2]?1:phase<beat[3]?2:3
  const from=arc[i-1]||idle,to=arc[i]||idle
  const duration=beat[i+1]-beat[i],t=(phase-beat[i])/duration
  const blend=t*t*(3-2*t)
  const tangent=1.28*duration/(beat[3]-beat[1])*(i===1?t*t*(t-1):i===2?t*(t-1)*(t-1):0)
  return from.map((a,j)=>a+(to[j]-a)*blend+(arc[2][j]-arc[0][j])*tangent)
}

// Cancels the neutral pose that Device gives to everything held.
export const correction=rot(.084,.216,.035).invert()
const rearGrip=rot(-.214),sideGrip=rot(-.593)
const cuff=[
  [.014,.043,.082,leather],[.032,.022,.093,rubber],[.039,.004,.094,orange],
  [.06,.033,.098,0x243138],[.08,.011,.1,0x37484e]
]
export function arm(batch,gloves,sign,grip,p,q,compact,twist=ID,elbow=vec(sign*(.375-.15*compact),-.50,-.179),width=.139){
  const at=grip.applyQuaternion(q).add(p),r=q.clone().multiply(twist)
  batch.parts(gloves[sign],at,r)
  const wrist=vec(sign*.035,-.028,.051).applyQuaternion(r).add(at)
  const axis=elbow.clone().sub(wrist),len=axis.length()
  axis.normalize()
  const n=quat().setFromUnitVectors(UP,axis.clone().negate())
  batch.add('sleeve',elbow.lerp(wrist,.5),vec(width,len,width-.002),n,0x263336,M.WIRE)
  for(const [d,h,w,c] of cuff){
    batch.add('drum',elbow.copy(wrist).addScaledVector(axis,d),vec(w,h,w),n,c,M.WIRE,8)
  }
}

export class MeleeModels {
  constructor(){
    this.models={katana:sword(),axe:axe(),chainsaw:chainsaw()}
    this.gloves={1:glove(1),'-1':glove(-1)}
    this.power=0
    this.travel=0
  }
  draw(batch,kind,origin,q,dt,t,state={}){
    const aspect=state.aspect||16/9,portrait=clamp((1.28-aspect)/.8,0,1)
    const compact=clamp(1.38-aspect,0,1),wide=clamp((aspect-1.42)*2.8,0,1)
    const saw=kind==='chainsaw',heavy=kind==='axe'
    const variant=state.variant||(heavy?'heavy':'slash')
    const phase=clamp(state.phase||0,0,1),contact=clamp(state.contact||0,0,1)
    const ext=Math.sin(phase*Math.PI)**2
    const [x,y,z,pitch,yaw,roll]=saw?rest.chainsaw:strike(rest[kind],variant,phase)
    const power=this.power=saw?damp(this.power,state.running?1:0,state.running?12:6,dt):0
    const vibration=power*(.0018+.003*contact)
    // Keep Device's walk, look and weapon-change motion. Replace only
    // the neutral gun pose. Compact screens need a deeper grip position.
    const p=origin.clone().add(vec(
      (x-.046*power)*(1-(heavy?.50:.56)*portrait)-Math.min(.373,aspect*.22+.102)-.009*wide+vibration*Math.sin(91*t),
      y+.032*power+.343+.009*wide+.091*compact-(saw?.059-.03*power:.036)*portrait+vibration*Math.cos(133*t),
      z-.10*power+.629+.024*wide+.11*compact-.18*portrait+.014*contact))
    const r=q.clone().multiply(correction).multiply(rot(pitch+.055*power+.018*contact+vibration*Math.sin(87*t),
      yaw-(saw?.152*power+(.36-.186*power)*portrait:0),roll+Math.sin(2.7*t)*.006))
    if(heavy)r.multiply(rot(0,-.415-.71*ext))
    else if(variant==='reverse')r.multiply(rot(0,-2.8*ext))
    batch.parts(this.models[kind],p,r)
    if(saw){
      this.travel=(this.travel+dt*power*(1.21-.28*contact))%lap
      chain(batch,p,r,this.travel)
      arm(batch,this.gloves,1,vec(.029,-.007,.236),p,r,portrait,rearGrip)
      // Wrap the support hand around the side rail. The elbow stays
      // below the cutting plane throughout the push and return.
      arm(batch,this.gloves,-1,vec(-.166,.021,.004),p,r,portrait,sideGrip)
    }else{
      arm(batch,this.gloves,1,vec(),p,r,portrait)
      arm(batch,this.gloves,-1,vec(0,heavy?.251-.126*ext:-.119),p,r,portrait)
    }
    return batch
  }
}
