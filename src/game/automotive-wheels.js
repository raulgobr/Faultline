import {TAU,MAT as M,ID,part,rot} from './common.js'
import {merge,lathe,sweep,block,vertex,mix,steps,Mesh} from './automotive-mesh.js'

// Wheels are drawn at a nominal size and scaled by each instance. The axle is
// local Y for the parts that look the same at any angle, with the street side
// at -Y. The alloy faces turn about local X, which is how traffic spins them.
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

// Five split spokes, dished towards the hub, in front of the open barrel.
function alloy(){
  const face=W/2-.012,mesh=new Mesh()
  for(let i=0;i<5;i++)for(const side of [-1,1]){
    const at=TAU*i/5
    const path=steps(0,1,2).map(t=>{
      const r=mix(.04,RIM-.012,t),a=at+side*mix(.2,.17,t),x=face-.03*(1-t)**1.5-.004
      return vertex([x,r*Math.sin(a),r*Math.cos(a)],[1,0,0])
    })
    const w=.017,d=.016
    mesh.add(sweep(path,[[-w,-d,-1,0],[-w*.86,0,-.8,.6],[-w*.5,.004,-.2,1],[w*.5,.004,.2,1],[w*.86,0,.8,.6],[w,-d,1,0]]))
  }
  // Hub, centre cap and wheel nuts share one turned face.
  const turn=m=>m.turned(2,-Math.PI/2)
  const hub=turn(lathe([[.062,face-.05],[.056,face-.026],[.03,face-.026],[.026,face-.015],[0,face-.015]],12))
  mesh.add(hub)
  for(let i=0;i<5;i++){
    const a=TAU*(i+.5)/5
    mesh.add(turn(lathe([[.009,face-.03],[.006,face-.015],[0,face-.015]],4)).moved(0,.043*Math.sin(a),.043*Math.cos(a)))
  }
  return mesh
}

// Trucks and buses run on plain steel discs with a deep hub and ten nuts.
function steel(){
  const o=W/2-.01,turn=m=>m.turned(2,-Math.PI/2)
  const mesh=turn(lathe([[RIM-.012,o-.02],[RIM-.02,o-.05],[RIM-.05,o-.075],[.13,o-.05],[.1,o-.03],[.1,o-.03],
    [.062,o-.03],[.062,o-.03],[.056,o+.004],[.05,o+.009],[0,o+.01]],20))
  for(let i=0;i<10;i++){
    const a=TAU*i/10
    mesh.add(turn(lathe([[.01,o-.035],[.008,o-.013],[0,o-.012]],5)).moved(0,.082*Math.sin(a),.082*Math.cos(a)))
  }
  return mesh
}

const boxed=(name,mesh,box)=>[name,[mesh,box]]
const wheelBox={p:[0,0,0],s:[2*R,W,2*R]}
const rimBox={p:[0,0,0],s:[2*RIM+.012,W,2*RIM+.012]}
const faceBox={p:[0,0,0],s:[W,2*RIM,2*RIM]}
export function wheelShapes(){
  const shapes=[boxed('tyre',tyre(false),wheelBox),boxed('tyreFar',tyre(true),wheelBox),
    boxed('rim',rim(false),rimBox),boxed('rimFar',rim(true),rimBox)]
  for(const [name,mesh] of [['alloy',alloy()],['steel',steel()]]){
    shapes.push(boxed(name+'R',mesh,faceBox),boxed(name+'L',mesh.mirrored(),faceBox))
  }
  return Object.fromEntries(shapes)
}

// Tyres and barrels lie across the chassis, with the street side at local -Y.
const cross=rot(0,0,Math.PI*.5),crossLeft=rot(0,0,-Math.PI*.5)
// One wheel at its real size. "rim" is the share of the diameter inside the
// tyre. The face turns with the road, the other two look alike at any angle.
export function wheelParts(x,y,z,r,width,{rim=.68,face='alloy',colour=0xb9bcbf}={}){
  const right=x>0,mount=right?cross:crossLeft,d=2*r,inner=d*rim*RIM/(.68*R)
  return {mount,
    tyre:part(x,y,z,d,width,d,0x15181e,M.TIRE,mount,'tyre'),
    barrel:part(x,y,z,inner*1.026,width,inner*1.026,0x2c2e31,M.METAL,mount,'rim'),
    disc:part(x,y,z,width,inner,inner,colour,M.METAL,ID,face+(right?'R':'L'))}
}
