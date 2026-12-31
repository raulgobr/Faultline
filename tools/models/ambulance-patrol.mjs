import {Mesh} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {coach} from '../../src/game/automotive-coach.js'
import {AERIAL,BAR,LAMPS,SPOT,fit,onFlank,patrolShapes,roofHeight} from '../../src/game/automotive-patrol.js'
import {at,bend,bezel,gather,lettering,place,tubeMesh} from './ambulance-parts.mjs'
import {antenna,bolt,border,bowl,box,disc,dome,fin,meshGrille,plate,plateFrame,rect,turn} from './kit.mjs'

// The kit of the police car: push bar, light bar, spotlight, aerials, cameras
// and markings that follow the coachwork. In metres, front at -z.
const SIDES=[-1,1],FRONT={at:[0,0,BAR.z],out:[0,0,-1]}

// ---- Push bar: two plates with rubber faces, tubes between them, loops that
// guard the headlamps, a mesh in the middle, two lamps
function bumper(){
  const parts=[],z=BAR.z,rod=(path,r=.019)=>[F.BLACK,tubeMesh(bend(path,.07,5),r,{n:10})]
  // Side view of an upright: x forward, y up.
  const cheek=[[2.36,.3],[2.5,.3],[2.6,.42],[2.632,.6],[2.622,.82],[2.57,.955],[2.5,.965],[2.545,.8],[2.552,.6],[2.52,.46],[2.44,.4],[2.36,.4]]
  const face=[[2.606,.4],[2.638,.6],[2.628,.82],[2.578,.95]]
  for(const s of SIDES){
    const x=s*BAR.x
    for(const k of [-.032,.032])parts.push(...place([[F.BLACK,plate(cheek,{z0:-.005,z1:.005,bevel:.002,back:true})]],{at:[x+k,0,0],out:[1,0,0]}).map(([f,m])=>[f,m]))
    // Rubber along the front edge, ribbed so that it grips a bumper.
    const pad=face.map(([d,y])=>[x,y,-d])
    parts.push([F.RUBBER,tubeMesh(bend(pad,.2,6),.04,{n:10,flat:.55,caps:'round'})])
    for(let i=0;i<13;i++){
      const t=i/12*(face.length-1),j=Math.min(face.length-2,Math.floor(t)),q=t-j,d=face[j][0]+(face[j+1][0]-face[j][0])*q,y=face[j][1]+(face[j+1][1]-face[j][1])*q
      parts.push([F.RUBBER,box(.074,.012,.016,[x,y,-d-.02],.005)])
    }
    for(const y of [.36,.5,.74,.9])parts.push(...place(bolt({r:.012}),{at:[x+s*.038,y,-(y>.85?2.56:y<.4?2.47:2.585)],out:[s,0,0]}))
    // Loop around the lamp, with its brace, and the arm to the frame.
    parts.push(rod([[x,.7,z],[s*.72,.7,z+.02],[s*.9,.68,z+.2],[s*.9,.47,z+.2],[s*.72,.44,z+.02],[x,.44,z]]),rod([[s*.72,.7,z+.02],[s*.72,.44,z+.02]],.013))
    parts.push([F.DARK_STEEL,box(.05,.09,.22,[x,.36,-2.36],.008)],...place([[F.STEEL,disc(.03,0,.012,12)]],{at:[x,.36,-2.5],out:[0,0,-1]}))
  }
  for(const y of [.44,.7,.87])parts.push(rod([[-BAR.x,y,z],[BAR.x,y,z]]))
  parts.push(...place(meshGrille({w:.86,h:.21,pitch:.034,r:.0022,diagonal:true,frame:.012,dark:false,finish:F.BLACK}),{at:[0,.57,z+.012],out:[0,0,-1]}))
  for(const x of [-.3,.3])parts.push(...at(bezel(.172,.057,{t:.008,d:.03,finish:F.BLACK}),x,.765).flatMap(p=>place([p],FRONT)),
    ...place([[F.CLEAR,plate(rect(.17,.055,.006),{z0:.031,z1:.033}).moved(x,.765,0)],[F.BLACK,box(.05,.1,.02,[x,.785,-.022],.005)]],FRONT))
  // Horn of the siren behind the mesh, plate below, two shackles.
  parts.push(...place([[F.PLASTIC,box(.24,.16,.08,[0,.785,-.075],.02)],[F.GAP,bowl(.055,.05,18,3,.0).moved(0,.785,-.03)],[F.PLASTIC,turn([[.055,-.034],[.066,-.03],[.066,-.036]],18).moved(0,.785,0)]],FRONT))
  parts.push(...place(plateFrame({w:.31,h:.12}),{at:[0,.36,z+.01],out:[0,0,-1]}))
  return gather(parts)
}

// ---- Light bar: extruded base, cells between ribs, clear covers, a lid with
// swages, lamps that look to the sides, feet with straps
function lamps(){
  const roof=roofHeight(),y=roof+LAMPS.lift,z=LAMPS.z,w=LAMPS.wide,d=LAMPS.deep,parts=[]
  const flat=(shape,y0,y1,finish,bevel)=>parts.push(...place([[finish,plate(shape,{z0:y0-y,z1:y1-y,bevel,back:true})]],{at:[0,y,z],out:[0,1,0]}))
  const oval=(k,q)=>rect(w+k,d+q,.09,6)
  flat(oval(.05,.02),y-.076,y-.05,F.ALUMINIUM,.006)
  flat(oval(.03,0),y-.05,y-.032,F.PLASTIC,.004)
  flat(oval(.034,.004),y+.045,y+.062,F.GLOSS_BLACK,.01)
  for(const x of [-.46,-.23,0,.23,.46])parts.push([F.GLOSS_BLACK,box(.13,.006,d*.62,[x,y+.063,z],.0028)])
  for(const s of SIDES){
    for(const n of [0,1,2,3])parts.push([F.PLASTIC,box(.007,.078,d*.94,[s*(LAMPS.at(n)+.0755),y+.007,z],.002)])
    // Covers of clear plastic, front and rear.
    parts.push(...place([[F.CLEAR,plate(rect(w-.03,.078,.004),{z0:0,z1:.002}).moved(0,.007,0)]],{at:[0,y,z+s*d*.485],out:[0,0,s]}))
    // Alley lamp at the end.
    parts.push(...place([[F.PLASTIC,plate(rect(.2,.08,.03),{z1:.012,bevel:.004})],[F.CHROME,border(rect(.15,.056,.01),rect(.138,.046,.007),{z0:.011,z1:.018,bevel:.002})],...[-.045,0,.045].flatMap(x=>[[F.REFLECTOR,bowl(.021,.018,12,3,.019).moved(x,0,0)],[F.CLEAR,dome(.008,.008,8,2,.004).moved(x,0,0)]]),
      [F.CLEAR,plate(rect(.138,.046,.007),{z0:.016,z1:.0175})]],{at:[s*(w/2+.006),y+.007,z],out:[s,0,0]}))
    // Foot on a rubber sole, clamp screw, strap to the gutter.
    parts.push([F.BLACK,box(.13,.05,.21,[s*.384,y-.097,z],.012)],[F.RUBBER,box(.15,.018,.24,[s*.384,y-.124,z],.006)])
    for(const k of [-.075,.075])parts.push(...bolt({r:.01,at:[s*.384,y-.072,z+k],out:[0,1,0]}))
    parts.push([F.STEEL,tubeMesh(bend([[s*.44,y-.085,z],[s*.56,y-.11,z],[s*.665,roof-.05,z],[s*.685,roof-.085,z]],.04,4),.028,{n:4,flat:.1})])
  }
  parts.push([F.RUBBER,tubeMesh(bend([[.2,y-.07,z+d*.45],[.2,roof+.012,z+d*.62],[.24,roof-.004,z+.5]],.03,4),.007,{n:6})])
  return gather(parts)
}

// ---- Surfaces of the car, to set things on
const skins=(()=>{
  const {shapes,boxes}=coach('saloon'),tris=[]
  for(const name of ['Shell','Bonnet','Tail','Cage','Nose']){
    const data=shapes['saloon'+name],{p,s}=boxes[name],spot=i=>fit([0,1,2].map(k=>data[i+k]*s[k]+p[k]))
    for(let i=0;i<data.length;i+=24)tris.push([spot(i),spot(i+8),spot(i+16)])
  }
  return tris
})()
// Highest point of the coachwork above x, z.
export function top(x,z){
  let best=-1
  for(const [a,b,c] of skins){
    const d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2])
    if(Math.abs(d)<1e-10)continue
    const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d
    if(u<-1e-6||v<-1e-6||u+v>1+1e-6)continue
    best=Math.max(best,u*a[1]+v*b[1]+(1-u-v)*c[1])
  }
  return best
}
// Short edges, so that flat lettering can follow a curved panel.
function fine(mesh,most){
  let work=mesh.v
  for(let go=true;go;){
    go=false
    const next=[]
    for(let i=0;i<work.length;i+=3){
      const t=[work[i],work[i+1],work[i+2]],l=t.map((a,k)=>Math.hypot(a[0]-t[(k+1)%3][0],a[1]-t[(k+1)%3][1])),k=l.indexOf(Math.max(...l))
      if(l[k]<most){next.push(...t);continue}
      const [a,b,c]=[t[k],t[(k+1)%3],t[(k+2)%3]],m=a.map((x,j)=>(x+b[j])/2)
      next.push(a.slice(),m,c.slice(),m.slice(),b.slice(),c.slice())
      go=true
    }
    work=next
  }
  return new Mesh(work)
}
const onDoor=(mesh,side,z,y,lift)=>fine(mesh,.07).map(v=>{
  const p=onFlank(side,z-side*v[0],y+v[1],lift)
  for(let k=0;k<6;k++)v[k]=p[k]
})
// Lettering that lies on the roof or the boot, read from behind (1).
const onTop=(mesh,z,lift=.004)=>fine(mesh,.07).map(v=>{
  const x=v[0],q=z-v[1],h=top(x,q),e=.02,n=[(top(x-e,q)-top(x+e,q))/(2*e),1,(top(x,q-e)-top(x,q+e))/(2*e)]
  v[0]=x;v[1]=h+lift;v[2]=q
  for(let k=0;k<3;k++)v[3+k]=n[k]
})
function marks(){
  const mesh=new Mesh()
  for(const s of SIDES)mesh.add(onDoor(lettering('POLICE',0,0,.215,{z:0,weight:.6}),s,.02,.6,.007))
  return [[F.OWN,mesh]]
}

// ---- Spotlight, aerials, cameras, and the numbers for the helicopter
function gear(){
  const parts=[],[x,y,z]=SPOT
  parts.push(...place([[F.BLACK,turn([[0,-.075],[.03,-.07],[.055,-.045],[.068,-.005],[.07,.03],[.066,.042]],20)],[F.CHROME,turn([[.07,.028],[.073,.034],[.071,.044],[.063,.046],[.061,.04]],20)],[F.REFLECTOR,bowl(.061,.05,20,5,.04)],[F.CLEAR,dome(.011,.02,10,3,-.004)],[F.CLEAR,dome(.061,.01,20,2,.04)]],{at:[x,y,z],out:[.08,.03,-1]}))
  parts.push([F.CHROME,tubeMesh(bend([[x+.02,y-.06,z+.02],[x+.04,y-.1,z+.05],[x+.11,y-.115,z+.08]],.03,4),.011,{n:8})],[F.BLACK,box(.03,.05,.05,[x+.105,y-.115,z+.08],.008)])
  // Aerials of three lengths on the boot, a low one on the roof.
  const [ax,,az]=AERIAL
  parts.push(...antenna({kind:'car',h:1.02,lean:.3,at:[ax,top(ax,az)-.002,az],scale:[1.5,1,1.5]}),...antenna({kind:'car',h:.5,lean:.06,at:[.56,top(.56,1.86)-.002,1.86],scale:[1.3,1,1.3]}))
  parts.push(...antenna({kind:'car',h:.26,at:[-.3,top(-.3,1.95)-.002,1.95]}),[F.BLACK,place([[0,disc(.04,0,.026,18,.01)]],{at:[.25,top(.25,1.9)-.002,1.9],out:[0,1,0]})[0][1]],...fin({finish:F.BLACK,at:[0,top(0,.62)-.002,.62]}))
  // Cameras that read plates look along both sides of the street.
  for(const s of SIDES){
    const h=top(s*.68,1.72)
    parts.push(...place([[F.BLACK,box(.075,.05,.13,[0,.05,0],.012)],[F.DARK_STEEL,box(.05,.03,.06,[0,.014,0],.006)],...at([[F.GLOSS_BLACK,plate(rect(.062,.038,.006),{z1:.003})],[F.CHROME,disc(.013,.003,.006,14)],[F.CLEAR,disc(.01,.006,.0075,12)]],0,.05,.064)],{at:[s*.68,h-.004,1.72],yaw:s*.5}))
  }
  parts.push([F.BLACK,onTop(lettering('27',0,0,.44,{z:0,weight:.72}),.72)],[F.BLUE,onTop(lettering('POLICE',0,0,.095,{z:0}),2.0)])
  return gather(parts)
}
export function* kit(draft){
  const all=patrolShapes(),shade=!draft&&{reach:.16,strength:.8}
  for(const [name,parts,more] of [['patrolBar',bumper()],['patrolLamps',lamps()],['patrolGear',gear(),{shade:false}],['patrolMarks',marks(),{shade:false}]])
    yield {name:name+'+',box:all[name].box,parts,shade,...more}
}
