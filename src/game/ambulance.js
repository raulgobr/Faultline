import {MAT as M,TAU,ID,rot} from './common.js'
import {coach} from './automotive-coach.js'
import {Mesh,merge,block,cut,box2,disc2,steps,vertex} from './automotive-mesh.js'

// The ambulance of Breakwater City: the cab of the delivery van, cut off
// behind its front doors, and a box body with a room to work in. Metres, with
// the road at y=0, the front at -z and the rear doors at +z.
// The close-up models are built on the same measures, see tools/models.
export const K=[1.02,1.05,1.06],SHIFT=-.491,BULKHEAD=-1.085
export const HALF=1.1,LOW=.42,TOP=2.7,FRONT=-1.12,BACK=3.22
export const HUB=.362,AXLES=[-2.293,1.46]
export const DOOR={x:1,low:.78,high:2.5,z:3.195}
// Where a stretcher stands on the floor of the room, and how high that is.
export const FLOOR=.8,BAY=1.55
const WHITE=0xf0f0ea,YELLOW=0xf4c21c,ORANGE=0xea6a1c,TRIM=0x14171b,LETTER=0x9f2f14
const RED=0xff241d,BLUE=0x176eff,LAMP=0xffefcb,HEAD=0xfff3d9,STOP=0xe4271b,AMBER=0xffa426
const SIDES=[-1,1]
// The chequer runs along the cab, the box and the rear doors at one height.
export const BAND={y:.81,h:.21,cell:.42}

// ---- The cab

// The pieces of a coach are packed, eight numbers to a vertex. There are many,
// so they stay numbers, now in metres on the longer chassis, and only the
// triangles that cross the bulkhead are taken apart.
function cab(...names){
  const {shapes,boxes}=coach('van'),pieces=names.map(name=>[shapes['van'+name],boxes[name]])
  const out=new Float32Array(pieces.reduce((n,[data])=>n+data.length,2400)),tri=new Float32Array(24)
  let n=0
  for(const [data,{p,s}] of pieces){
    for(let i=0;i<data.length;i+=24){
      let ahead=0
      for(let j=0;j<24;j++){
        const k=j%8,x=data[i+j]
        tri[j]=k<3?(x*s[k]+p[k])*K[k]+(k===2?SHIFT:0):k<6?x/K[k-3]:x
        if(k===2&&tri[j]<=BULKHEAD)ahead++
      }
      if(ahead===3){out.set(tri,n);n+=24}
      else if(ahead)for(const v of split(new Mesh([0,8,16].map(k=>corner(tri,k))),BULKHEAD).v){out.set(v.slice(0,8),n);n+=8}
    }
  }
  return out.subarray(0,n)
}
const corner=(v,i)=>vertex([v[i],v[i+1],v[i+2]],[v[i+3],v[i+4],v[i+5]],v[i+6],v[i+7])
function packed(v,box=frame(v)){
  const {p,s}=box,mesh=new Float32Array(v.length)
  for(let i=0;i<v.length;i+=8){
    const l=1/(Math.hypot(v[i+3],v[i+4],v[i+5])||1)
    for(let k=0;k<3;k++){mesh[i+k]=(v[i+k]-p[k])/s[k];mesh[i+3+k]=v[i+3+k]*l}
    mesh[i+6]=v[i+6];mesh[i+7]=v[i+7]
  }
  return {mesh,box}
}
function frame(v){
  const lo=[9,9,9],hi=[-9,-9,-9]
  for(let i=0;i<v.length;i+=8)for(let k=0;k<3;k++){
    if(v[i+k]<lo[k])lo[k]=v[i+k]
    if(v[i+k]>hi[k])hi[k]=v[i+k]
  }
  return {p:lo.map((x,k)=>(x+hi[k])/2),s:lo.map((x,k)=>hi[k]-x)}
}
// The flat of the front doors, which carries the band.
function doorSkin(v){
  const mesh=new Mesh(),from=-1.99,to=-1.15
  for(let i=0;i<v.length;i+=24){
    const z=Math.min(v[i+2],v[i+10],v[i+18]),end=Math.max(v[i+2],v[i+10],v[i+18]),side=Math.sign(v[i])
    if(end<from||z>to||Math.max(v[i+1],v[i+9],v[i+17])<BAND.y||Math.min(v[i+1],v[i+9],v[i+17])>BAND.y+2*BAND.h)continue
    const tri=[0,8,16].map(k=>corner(v,i+k))
    if(tri.every(a=>a[0]*side>.8&&a[3]*side/Math.hypot(a[3],a[4],a[5])>.86))mesh.v.push(...tri)
  }
  return chequer(flat(mesh,2),from,to,.005)
}
// The part of a mesh on one side of a plane across the vehicle.
export function split(mesh,z,side=-1){
  const out=new Mesh()
  for(let i=0;i<mesh.v.length;i+=3){
    const poly=[]
    for(let k=0;k<3;k++){
      const a=mesh.v[i+k],b=mesh.v[i+(k+1)%3],from=(a[2]-z)*side,to=(b[2]-z)*side
      if(from>=0)poly.push(a)
      if(from*to<0)poly.push(vertex(...[0,3].map(o=>[0,1,2].map(j=>a[o+j]+(b[o+j]-a[o+j])*from/(from-to))),a[6],a[7]))
    }
    for(let k=2;k<poly.length;k++)out.tri(poly[0],poly[k-1],poly[k])
  }
  return out
}

// ---- Flat work: everything on a wall is drawn in the plane of that wall

// `right` is where text runs for somebody who stands in front of the wall.
function wall(normal,right,at){
  const place=(u,v,lift)=>vertex([0,1,2].map(k=>at[k]+right[k]*u+normal[k]*lift+(k===1?v:0)),normal,u,v)
  const quad=(points,lift=.004)=>{
    const mesh=new Mesh()
    mesh.quad(...points.map(([u,v])=>place(u,v,lift)))
    return mesh
  }
  // A stroke with square ends, `w` wide to each side.
  const stroke=([a,b],[c,d],w,lift)=>{
    const l=Math.hypot(c-a,d-b)/w,x=(c-a)/l,y=(d-b)/l
    return quad([[a-x+y,b-y-x],[c+x+y,d+y-x],[c+x-y,d+y+x],[a-x-y,b-y+x]],lift)
  }
  return {
    stroke,
    plate:([u0,u1,v0,v1],lift)=>quad([[u0,v0],[u1,v0],[u1,v1],[u0,v1]],lift),
    // A shut line around a door.
    seam:([u0,u1,v0,v1],w=.006,lift=.006)=>merge(...[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]
      .map((a,i,all)=>stroke(a,all[(i+1)%4],w,lift))),
    text(text,u,v,h){
      const k=h/6,start=u-(text.length*6-2)*k/2,mesh=new Mesh()
      ;[...text].forEach((letter,i)=>{
        for(const line of glyphs[letter]?.split(' ')??[]){
          const [a,b,c,d]=[...line].map((n,j)=>j%2?v+(n-3)*k:start+(6*i+Number(n))*k)
          mesh.add(stroke([a,b],[c,d],k*.72))
        }
      })
      return mesh
    }
  }
}
// Strokes from x,y to x,y on a grid of four by six.
const glyphs={
  A:'0005 0516 1636 3645 4540 0343',B:'0006 0636 3645 4544 4433 0333 3342 4241 4130 3000',
  C:'4636 3616 1605 0501 0110 1040',E:'4606 0600 0040 0333',I:'0646 2620 0040',K:'0006 0246 1440',
  L:'0600 0040',M:'0006 0623 2346 4640',N:'0006 0640 4046',R:'0006 0646 4643 4303 2340',
  S:'4606 0603 0343 4340 4000',T:'0646 2620',U:'0600 0040 4046',W:'0600 0023 2340 4046',Y:'0623 4623 2320'
}
const right=wall([1,0,0],[0,0,-1],[HALF,0,0]),left=wall([-1,0,0],[0,0,1],[-HALF,0,0])
const rear=wall([0,0,1],[1,0,0],[0,0,BACK])

// ---- The box body

const faces=(mesh,axis,sign)=>{
  const picked=new Mesh(),rest=new Mesh()
  for(let i=0;i<mesh.v.length;i+=3){
    const tri=mesh.v.slice(i,i+3)
    ;(tri.every(v=>v[3+axis]*sign>.999)?picked:rest).v.push(...tri)
  }
  return [picked,rest]
}
// Openings are cut in (z, y) on the sides and in (x, y) at the rear.
const flat=(mesh,axis)=>mesh.map(v=>{v[8]=v[axis];v[9]=v[1]})
const arch=disc2(AXLES[1],HUB,.47,20)
function shell(){
  // The lower rounding would run on across the wheels, so it is left out.
  const box=block([0,(LOW-.07+TOP)/2,(FRONT+BACK)/2],[2*HALF,TOP-LOW+.07,BACK-FRONT],.07)
  let body=new Mesh()
  for(let i=0;i<box.v.length;i+=3){
    const tri=box.v.slice(i,i+3)
    if(tri.some(v=>v[1]>LOW+.01))body.v.push(...tri)
  }
  const sides=SIDES.map(s=>{
    const [side,rest]=faces(body,0,s)
    body=rest
    return cut(flat(side,2),arch)[1]
  })
  const [tail,rest]=faces(body,2,1)
  return {sides,body:merge(rest,cut(flat(tail,0),box2(-DOOR.x,DOOR.x,DOOR.low,DOOR.high))[1],...sides)}
}
// Two rows of cells in alternating colours, laid on whatever surface they
// cover, so that they follow a curved door and stop at a wheel opening.
function chequer(mesh,from,to,lift=.004){
  const colours=[new Mesh(),new Mesh()],{y,h,cell}=BAND
  for(let i=Math.floor(from/cell);i*cell<to;i++)for(let j=0;j<2;j++){
    const area=box2(Math.max(from,i*cell),Math.min(to,(i+1)*cell),y+j*h,y+(j+1)*h)
    colours[(i+j)&1].add(cut(mesh,area)[0].raised(lift))
  }
  return colours
}
// Dark half cylinder over the wheel and the flat wall behind it.
export function well(side){
  const x0=side*.66,x1=side*HALF,at=t=>[HUB+.47*Math.sin(t),AXLES[1]+.47*Math.cos(t)]
  const round=steps(-.1,TAU/2+.1,12).map(t=>[x0,x1].map(x=>vertex([x,...at(t)],[0,-Math.sin(t),-Math.cos(t)])))
  const mesh=new Mesh()
  for(let i=1;i<round.length;i++)mesh.quad(round[i-1][0],round[i-1][1],round[i][1],round[i][0])
  const middle=vertex([x0,HUB,AXLES[1]],[side,0,0])
  for(let i=1;i<round.length;i++)mesh.tri(middle,...[i-1,i].map(k=>vertex(round[k][0].slice(0,3),[side,0,0])))
  return mesh
}
// What is drawn on one flank. `z` grows towards the rear on both of them, the
// reader's left is the front only on the left side.
function flank(face,sign,door){
  const along=z=>-sign*z,area=(z0,z1,y0,y1)=>[...[along(z0),along(z1)].sort((a,b)=>a-b),y0,y1]
  const lockers=[area(2.02,3.06,.62,1.27),door?area(-1,-.22,.6,2.44):area(-1,-.2,.62,1.27),area(door?-.1:-.12,.88,.62,1.27)]
  const panes=[area(.24,1.1,1.66,2.2),...(door?[area(-.86,-.36,1.66,2.2)]:[])]
  const handle=([u,,,top])=>face.plate([u+.05,u+.17,Math.min(top,2.1)-.2,Math.min(top,2.1)-.14],.012)
  return {
    trim:merge(...lockers.flatMap(a=>[face.seam(a),handle(a)]),...panes.map(a=>face.seam(a,.018))),
    glass:merge(...panes.map(a=>face.plate(a,.008))),
    text:merge(face.text('AMBULANCE',along(1.9),1.487,.21),face.text('BREAKWATER CITY EMS',along(1.92),2.37,.088),pulse(face,along(2.12),1.95,.19))
  }
}
// The mark of the service: a heartbeat in a ring.
function pulse(face,u,v,r){
  const ring=steps(0,TAU,18).map(a=>[.92*Math.cos(a),.92*Math.sin(a)])
  const beat=[[-.8,0],[-.34,0],[-.16,.52],[.1,-.5],[.28,.16],[.4,0],[.8,0]]
  return merge(...[ring,beat].flatMap(path=>path.slice(1).map((p,i)=>
    face.stroke(...[path[i],p].map(([x,y])=>[u+x*r,v+y*r]),r*.07))))
}

// ---- Rear doors, hinged at their outer edges

function rearDoor(side){
  const {low,high,z}=DOOR,mid=(low+high)/2,h=high-low,face=wall([0,0,1],[1,0,0],[0,0,z+.025])
  const x=(a,b)=>side>0?[a,b]:[-b,-a]
  const panel=block([side*.5,mid,z],[.986,h-.01,.05],.012),[outer]=faces(panel,2,1)
  const [yellow,orange]=chequer(flat(outer,0),...x(.02,.97))
  return {
    Door:panel,DoorYellow:yellow,DoorOrange:orange,
    DoorGlass:block([side*.5,1.88,z],[.52,.5,.062],.008),
    // Window frame, latch with its rod, and a rail to pull on the inside.
    DoorTrim:merge(block([side*.5,1.88,z],[.6,.58,.056],.01),block([side*.1,1.36,z+.03],[.07,.3,.03],.01),
      block([side*.1,1.62,z-.05],[.03,.5,.03],.008),block([side*.52,1.4,z-.028],[.7,.05,.012],.004),
      ...[-.6,0,.6].map(y=>block([side*.99,mid+y,z+.012],[.05,.13,.05],.01))),
    DoorText:face.text(side<0?'CITY':'EMS',side*.5,1.38,.12)
  }
}

// ---- The room

function room(){
  const {low,high,z}=DOOR,inside=block([0,(FLOOR+2.6)/2,1.09],[2,2.6-FLOOR,4.18],.03)
  const open=new Mesh()
  for(let i=0;i<inside.v.length;i+=3){
    const tri=inside.v.slice(i,i+3)
    if(tri.some(v=>v[2]<3.1))open.v.push(...tri)
  }
  const jamb=(x,y,w,h)=>block([x,y,z+.008],[w,h,.07],.008)
  return {
    Room:open.reversed(),
    Floor:block([0,FLOOR-.01,1.08],[1.98,.03,4.16],.004),
    Jamb:merge(...SIDES.map(s=>jamb(s*1.006,(low+high)/2,.03,high-low)),jamb(0,low-.005,2,.03),jamb(0,high+.005,2,.03)),
    // Cupboards on the left above and below a worktop, a locker at the front.
    Fit:merge(block([-.8,1.1,.7],[.38,.62,3.3],.02),block([-.84,2.26,.7],[.3,.46,3.3],.02),
      block([.76,1.02,1.2],[.46,.44,2.5],.02),block([.3,1.6,-.82],[1.3,1.58,.3],.02)),
    FitDark:merge(...steps(-.6,2,4).flatMap(z=>[block([-.606,1.1,z],[.01,.54,.02],.002),block([-.686,2.26,z],[.01,.4,.02],.002),
      block([-.6,1.3,z+.32],[.02,.03,.18],.004),block([-.68,2.1,z+.32],[.02,.03,.18],.004)]),
      block([-.8,1.42,.7],[.4,.02,3.32],.004),block([-.92,1.7,.35],[.12,.3,.42],.02),
      block([0,2.55,1.1],[.03,.03,3.6],.006)),
    Seat:merge(block([.76,1.27,1.2],[.48,.09,2.46],.03),block([.96,1.66,1.2],[.07,.5,2.4],.03),
      block([.1,1.25,-.42],[.46,.1,.44],.03),block([.1,1.62,-.62],[.46,.64,.09],.03)),
    Oxygen:merge(...[.62,.82].map(x=>merge(block([x,1.22,-.6],[.15,.82,.15],.06),block([x,1.68,-.6],[.05,.1,.05],.01))))
  }
}

// ---- All shapes, each with the box that scales it back to metres

let shapes=null
export function ambulanceShapes(){
  if(shapes)return shapes
  const {sides,body}=shell(),middle=(FRONT+BACK)/2,skin=cab('Shell','Bonnet','Nose','Cage')
  const bands=[...sides.map(side=>chequer(side,FRONT+.07,BACK-.07)),doorSkin(skin)]
  const [near,far]=[flank(right,1,true),flank(left,-1,false)]
  const meshes={
    // Two halves: the shader paints wheel dirt of its own on long bodies.
    BodyFront:split(body,middle),BodyRear:split(body,middle,1),
    Skirt:merge(...sides.map(side=>cut(side,box2(FRONT+.07,BACK-.07,LOW,.56))[0].raised(.004))),
    Yellow:merge(...bands.map(b=>b[0])),Orange:merge(...bands.map(b=>b[1])),
    Trim:merge(near.trim,far.trim,...SIDES.map(well)),Panes:merge(near.glass,far.glass),
    Text:merge(near.text,far.text,rear.text('AMBULANCE',0,2.605,.1)),
    // Bumper with a step, and the vent on the roof.
    Step:merge(block([0,.47,BACK+.05],[1.96,.1,.2],.02),block([0,.36,BACK+.02],[1.2,.12,.1],.01)),
    // The case of the lamps over the cab.
    Bar:block([0,2.565,FRONT-.05],[2,.2,.12],.02),
    RoofUnit:merge(block([0,TOP+.05,1.7],[.86,.1,.66],.02),block([0,TOP+.105,1.7],[.62,.012,.44],.004)),
    ...room()
  }
  for(const s of SIDES)for(const [name,mesh] of Object.entries(rearDoor(s)))meshes[name+(s>0?'R':'L')]=mesh
  const {p,s}=coach('van').boxes.Glass
  const made={
    CabShell:packed(skin),CabBlack:packed(cab('Black')),CabBright:packed(cab('Bright')),CabSeals:packed(cab('Seals')),
    // The shader looks for the screens in the frame of a whole van.
    CabGlass:packed(cab('Glass'),{p:p.map((x,k)=>x*K[k]+(k===2?SHIFT:0)),s:s.map((x,k)=>x*K[k])})
  }
  for(const [name,mesh] of Object.entries(meshes)){
    const box=mesh.bounds()
    // A flat piece has no depth to divide by.
    box.s=box.s.map(x=>Math.max(x,.002))
    made[name]={mesh:mesh.pack(box),box}
  }
  shapes=Object.fromEntries(Object.entries(made).map(([name,shape])=>['ambulance'+name,shape]))
  // Lamps of any emergency vehicle: a field of diodes, and ribbed glass.
  const unit={p:[0,0,0],s:[1,1,1]},plain={box:unit,mesh:block([0,0,0],[1,1,1],.03).pack(unit)}
  return Object.assign(shapes,{ledModule:plain,lampLens:plain})
}

// ---- The model for buildUnit(). `wheel` is the one all units share.

export function ambulance(m,wheel){
  const {u,box,line,hull,joint,muzzle,flash}=m,all=ambulanceShapes()
  const piece=(name,color,mat,flags)=>{
    const {p,s}=all['ambulance'+name].box
    return Object.assign(box(...p,...s,color,mat,ID,'ambulance'+name),flags)
  }
  hull(0,1.56,(FRONT+BACK)/2,2*HALF,TOP-LOW,BACK-FRONT,46)
  hull(0,.86,-2.2,1.98,.98,2.2,18)
  hull(0,1.84,-1.62,1.8,1.14,1.1,8)
  for(const z of AXLES)hull(0,.31,z,2.02,.62,.7,10)
  // The software renderer draws boxes: one for the cab, two for the body.
  piece('CabShell',WHITE,M.CAB);piece('BodyFront',WHITE,M.CAB);piece('BodyRear',WHITE,M.CAB)
  piece('CabBlack',TRIM,M.CAB,{thin:true});piece('CabSeals',TRIM,M.PLAIN,{thin:true})
  piece('CabBright',0xc9ccce,M.CAB,{near:true,thin:true})
  piece('CabGlass',0x15232c,M.GLASS,{param:2,thin:true})
  piece('Yellow',YELLOW,M.PLAIN,{thin:true});piece('Orange',ORANGE,M.PLAIN,{thin:true})
  piece('Skirt',0x8d9497,M.METAL,{thin:true});piece('Trim',TRIM,M.PLAIN,{thin:true})
  piece('Panes',0x15232c,M.GLASS,{thin:true});piece('Text',LETTER,M.PLAIN,{thin:true})
  box(0,.6,1.05,1.32,.4,4.2,TRIM)
  box(0,.36,-.7,.9,.2,3.6,TRIM)
  interior(piece,box)
  lamps(m,piece)
  piece('Step',0x8d9497,M.METAL);piece('RoofUnit',0xd9dbd6,M.PLAIN)
  for(const s of SIDES){
    wheel(m,s,.872,AXLES[0],HUB,.24,0xa8abad,{face:'steel',rim:.62})
    wheel(m,s,.9,AXLES[1],HUB,.3,0xa8abad,{face:'steel',rim:.62})
  }
  u.rear=SIDES.map(s=>{
    const node=joint(s*DOOR.x,DOOR.low,DOOR.z,()=>{
      const side=s>0?'R':'L'
      piece('Door'+side,WHITE,M.CAB,{thin:true})
      piece('DoorYellow'+side,YELLOW,M.PLAIN,{thin:true});piece('DoorOrange'+side,ORANGE,M.PLAIN,{thin:true})
      piece('DoorTrim'+side,TRIM,M.PLAIN,{thin:true});piece('DoorGlass'+side,0x15232c,M.GLASS,{thin:true})
      piece('DoorText'+side,LETTER,M.PLAIN,{near:true,thin:true})
    })
    node.side=s
    return node
  })
  muzzle(0,2.9,FRONT)
}
// Nobody sees the room behind closed doors, so it is only drawn with an open
// one. Shots may have added parts of their own to the list meanwhile.
export function showRoom(u){
  const open=u.rear.some(({rotation})=>Math.abs(rotation.y)>.004)
  if(open===u.open)return
  u.open=open
  u.room??=u.full.filter(a=>a.inside)
  u.full=u.full.filter(a=>!a.inside)
  if(open)u.full.push(...u.room)
}
function interior(piece,box){
  const near={near:true,thin:true,inside:true}
  // The walls glow a little themselves: the lamps on the ceiling are pictures
  // of lamps and light nothing.
  piece('Room',0xa3aca8,M.GLOW,near);piece('Floor',0x59626a,M.PLAIN,near)
  piece('Jamb',TRIM,M.PLAIN,{near:true,thin:true});piece('Fit',0xd3d9d6,M.PLAIN,near)
  piece('FitDark',0x39434a,M.PLAIN,near);piece('Seat',0x2d6b62,M.PLAIN,near)
  piece('Oxygen',0x3f8f55,M.METAL,near)
  for(const s of SIDES)for(const z of [0,1.1,2.2])Object.assign(box(s*.42,2.575,z,.16,.03,.92,0xf4f8ff,M.GLOW),near)
}
// Head and tail lamps, a bar over the cab and flashers around the box. Red on
// the left, blue on the right, as the two groups take turns.
function lamps({box,flash},piece){
  const {p,s,yaw}=coach('van').lamp.Head
  const led=(x,y,z,w,h,d,c,g,turn=0)=>flash(x,y,z,w,h,d,c,g,turn?rot(0,turn):ID,'ledModule')
  piece('Bar',0x1a1f24,M.PLAIN)
  for(const side of SIDES){
    const colour=side<0?RED:BLUE,other=side<0?BLUE:RED,group=+(side>0)
    box(side*p[0]*K[0],p[1]*K[1],p[2]*K[2]+SHIFT,s[0]*K[0],s[1]*K[1],s[2],HEAD,M.GLOW,rot(0,side*yaw),'vanHead'+(side>0?'R':'L'))
    for(const [x,c,g] of [[.2,LAMP,3],[.5,colour,group],[.81,colour,group]])led(side*x,2.565,FRONT-.115,.27,.13,.05,c,g)
    led(side*.33,.84,-3.3,.16,.07,.04,colour,group)
    for(const [z,c,g] of [[-.93,colour,group],[1.05,other,1-group],[3.03,colour,group]])led(side*(HALF+.012),2.58,z,.24,.1,.04,c,g,TAU/4)
    led(side*.9,2.588,BACK+.02,.27,.13,.05,colour,group)
    box(side*1.045,.7,BACK+.014,.075,.17,.03,STOP,M.GLOW,ID,'lampLens')
    box(side*1.045,.545,BACK+.014,.075,.12,.03,AMBER,M.GLOW,ID,'lampLens')
  }
}
