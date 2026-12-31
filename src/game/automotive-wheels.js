import {TAU,MAT as M,ID,part,rot} from './common.js'
import {merge,lathe,sweep,block,vertex,mix,steps,Mesh} from './automotive-mesh.js'

// Wheels are drawn at a nominal size and scaled by each instance. The axle is
// local Y for the tyre and the barrel, with the street side at -Y. The faces
// turn about local X, which is how traffic spins them. These are the plain
// shapes; what is seen from a few metres comes from tools/models/wheels.mjs.
const R=.335,W=.215,RIM=.23

// The bead runs on behind the rim, because trucks carry smaller rims.
const BEAD=.184
function tyre(far){
  const ring=far?[[BEAD,-.28],[RIM,-.5],[R*.98,-.46],[R,-.3],[R,.4],[BEAD,.45]]:
    [[BEAD,-.28],[RIM-.006,-.42],[RIM+.03,-.5],[R-.035,-.493],[R-.002,-.38],[R-.002,.38],[R-.035,.493],[BEAD,.46]]
  const mesh=lathe(ring.map(([r,y])=>[r,y*W]),far?12:28)
  // The tread pattern reads turns around the tyre and position across it.
  return mesh.map(v=>{v[7]=v[1]/W+.5})
}

// Deep lugs that reach round the shoulder, alternating from side to side.
function lugs(){
  const n=18,edge=.4,floor=R*.945
  const mesh=lathe([[BEAD,-.28*W],[RIM+.03,-.5*W],[R*.9,-.49*W],[floor,-edge*W],[floor,edge*W],[R*.9,.49*W],[BEAD,.46*W]],n)
  const across=[[R*.88,.492],[R*.965,.455],[R,.35],[R,-.03]]
  for(let i=0;i<n*2;i++){
    const s=i%2?1:-1,a=TAU*i/n/2,at=(r,y,t)=>[r*Math.sin(t),s*y*W,r*Math.cos(t)]
    const row=(t,n)=>across.map(([r,y])=>vertex(at(r,y,t),n??[Math.sin(t),s*(y>.4?.6:0),Math.cos(t)]))
    const wide=.095,left=row(a-wide),right=row(a+wide)
    for(let j=0;j<3;j++)mesh.quad(left[j],right[j],right[j+1],left[j+1])
    for(const k of [-1,1]){
      const t=a+k*wide,out=[k*Math.cos(t),0,-k*Math.sin(t)],top=row(t,out)
      const low=across.map(([r,y])=>vertex(at(Math.min(r,floor)-.012,y,t),out))
      for(let j=1;j<3;j++)mesh.quad(top[j],top[j+1],low[j+1],low[j])
    }
  }
  return mesh.map(v=>{v[7]=v[1]/W+.5})
}

// The barrel, with the brake disc and caliper that show between the spokes.
function rim(far){
  const o=-W/2,n=far?10:20
  // The chassis side is closed: trucks show it below their bumpers.
  const inner=lathe([[RIM+.004,.095],[0,.095]],n)
  if(far)return merge(inner,lathe([[0,o+.03],[RIM*.5,o+.03],[RIM*.5,o+.03],[RIM*.86,o+.006],[RIM+.004,o+.012]],n))
  const lip=lathe([[RIM+.006,o+.016],[RIM-.003,o+.001],[RIM-.018,o+.024]],n,{inward:true})
  const barrel=lathe([[RIM-.018,o+.024],[RIM-.034,.085]],n,{inward:true})
  const back=lathe([[RIM,.085],[0,.085]],n,{inward:true})
  const disc=lathe([[.07,-.004],[.074,.014],[.074,.014],[.156,.014]],n)
  const caliper=block([0,.012,-.134],[.13,.07,.062],.014)
  return merge(inner,lip,barrel,back,disc,caliper)
}

// Cast spokes, dished towards the hub, in front of the open barrel. A pair of
// bars leaves the hub at the first angle and meets the rim at the second.
const turn=m=>m.turned(2,-Math.PI/2)
function cast({arms=5,pair=[.2,.17],w=.017,deep=.03}={}){
  const face=W/2-.012,mesh=new Mesh()
  for(let i=0;i<arms;i++)for(const side of pair?[-1,1]:[0]){
    const at=TAU*i/arms
    const path=steps(0,1,2).map(t=>{
      const r=mix(.04,RIM-.012,t),a=at+(pair?side*mix(pair[0],pair[1],t):0),x=face-deep*(1-t)**1.5-.004
      return vertex([x,r*Math.sin(a),r*Math.cos(a)],[1,0,0])
    })
    const d=.016
    mesh.add(sweep(path,[[-w,-d,-1,0],[-w*.86,0,-.8,.6],[-w*.5,.004,-.2,1],[w*.5,.004,.2,1],[w*.86,0,.8,.6],[w,-d,1,0]]))
  }
  return mesh.add(hub(face-(deep-.03)))
}
// Hub, centre cap and wheel nuts share one turned face.
function hub(face){
  const mesh=turn(lathe([[.062,face-.05],[.056,face-.026],[.03,face-.026],[.026,face-.015],[0,face-.015]],12))
  for(let i=0;i<5;i++){
    const a=TAU*(i+.5)/5
    mesh.add(turn(lathe([[.009,face-.03],[.006,face-.015],[0,face-.015]],4)).moved(0,.043*Math.sin(a),.043*Math.cos(a)))
  }
  return mesh
}
// A disc with a ring of openings near its edge: n bridges between them, each
// as wide as the share `solid` of its pitch.
function vented(profile,[outer,inner],n,solid,face){
  const mesh=turn(lathe(profile,20))
  for(let i=0;i<n;i++){
    const from=TAU*(i-solid/2)/n
    mesh.add(turn(lathe([outer,inner],1,{from,to:from+TAU*solid/n})))
  }
  return mesh.add(hub(face))
}
// The plastic cover of a plain wheel, and the pressed steel wheel itself.
const cover=()=>vented([[.15,.094],[.1,.097],[.06,.09],[0,.09]],[[RIM-.014,.088],[.15,.094]],9,.55,.108)
const pressed=()=>vented([[.15,.056],[.115,.068],[.09,.064],[.05,.066],[0,.066]],[[RIM-.016,.062],[.15,.056]],12,.6,.095)

// Trucks and buses run on plain steel discs with a deep hub and ten nuts.
function steel(){
  const o=W/2-.01
  const mesh=turn(lathe([[RIM-.012,o-.02],[RIM-.02,o-.05],[RIM-.05,o-.075],[.13,o-.05],[.1,o-.03],[.1,o-.03],
    [.062,o-.03],[.062,o-.03],[.056,o+.004],[.05,o+.009],[0,o+.01]],20))
  for(let i=0;i<10;i++){
    const a=TAU*i/10
    mesh.add(turn(lathe([[.01,o-.035],[.008,o-.013],[0,o-.012]],5)).moved(0,.082*Math.sin(a),.082*Math.cos(a)))
  }
  return mesh
}

// The outer one of two wheels side by side: its disc lies deep inside.
function twin(){
  const o=W/2-.01
  const mesh=turn(lathe([[RIM-.012,o-.02],[RIM-.022,o-.05],[RIM-.034,o-.105],[.15,o-.125],[.1,o-.12],[.1,o-.12],
    [.072,o-.12],[.072,o-.12],[.066,o-.03],[.058,o-.012],[0,o-.01]],20))
  for(let i=0;i<10;i++){
    const a=TAU*i/10
    mesh.add(turn(lathe([[.01,o-.125],[.008,o-.1],[0,o-.099]],5)).moved(0,.125*Math.sin(a),.125*Math.cos(a)))
  }
  return mesh
}

const boxed=(name,mesh,box)=>[name,[mesh,box]]
const wheelBox={p:[0,0,0],s:[2*R,W,2*R]}
const rimBox={p:[0,0,0],s:[2*RIM+.012,W,2*RIM+.012]}
const faceBox={p:[0,0,0],s:[W,2*RIM,2*RIM]}
export function wheelShapes(){
  const shapes=[boxed('tyre',tyre(false),wheelBox),boxed('tyreFar',tyre(true),wheelBox),
    boxed('rim',rim(false),rimBox),boxed('rimFar',rim(true),rimBox),boxed('tyreLug',lugs(),wheelBox)]
  // Trucks have close-ups of their own and look like cars from further away.
  for(const [name,like] of [['tyreTruck',0],['rimTruck',2]])shapes.push([name,shapes[like][1]])
  const faces={alloy:cast(),multi:cast({arms:10,pair:null,w:.0105}),star:cast({pair:null,w:.031}),
    sport:cast({arms:7,pair:[.125,.125],w:.0095,deep:.04}),cover:cover(),pressed:pressed(),steel:steel(),twin:twin(),army:steel()}
  for(const [name,mesh] of Object.entries(faces)){
    shapes.push(boxed(name+'R',mesh,faceBox),boxed(name+'L',mesh.mirrored(),faceBox))
  }
  return Object.fromEntries(shapes)
}

// Tyres and barrels lie across the chassis, with the street side at local -Y.
const cross=rot(0,0,Math.PI*.5),crossLeft=rot(0,0,-Math.PI*.5)
// What a vehicle stands on follows from the size of its wheels: cars up to .45 m
// from axle to road, then trucks, and the army above .55 m. The steel wheels of
// trucks come in pairs behind the front axle, so their disc lies deep there.
const heavy=.45,rough=.55
const steelFace=(r,z)=>r<heavy?'pressed':r>rough?'army':z>0?'twin':'steel'
// One wheel at its real size. "rim" is the share of the diameter inside the
// tyre. All of it turns with the road but the barrel, which holds the brakes.
export function wheelParts(x,y,z,r,width,{rim=.68,face='alloy',colour=0xb9bcbf}={}){
  const right=x>0,mount=right?cross:crossLeft,d=2*r,inner=d*rim*RIM/(.68*R)
  const tread=r<heavy?'tyre':r>rough?'tyreLug':'tyreTruck',style=face==='steel'?steelFace(r,z):face
  return {mount,
    tyre:part(x,y,z,d,width,d,0x15181e,M.TIRE,mount,tread),
    barrel:part(x,y,z,inner*1.026,width,inner*1.026,0x2c2e31,M.METAL,mount,r<heavy?'rim':'rimTruck'),
    disc:part(x,y,z,width,inner,inner,colour,M.METAL,ID,style+(right?'R':'L'))}
}

// The rims of the cars, with their colour. Which one a car has follows from its
// number, see panel(): taxis and vans keep to plain ones, few cars are fast.
const SILVER=0xb9bcbf,GUN=0x5d6166,INK=0x1c1d20
export const rimsOf={
  car:[['alloy',SILVER],['multi',SILVER],['cover',SILVER],['star',SILVER],['alloy',GUN],['sport',INK]],
  suv:[['star',SILVER],['alloy',SILVER],['multi',GUN],['sport',INK],['alloy',GUN]],
  hatch:[['cover',SILVER],['multi',SILVER],['alloy',SILVER],['cover',GUN],['sport',INK]],
  cab:[['cover',SILVER],['pressed',INK],['alloy',SILVER]],
  van:[['pressed',0xa8abad],['pressed',INK],['cover',SILVER]]
}
