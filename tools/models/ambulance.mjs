import {merge} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {ambulanceShapes,split,FRONT,BACK} from '../../src/game/ambulance.js'
import {carcass,flank,roofUnit,step,text} from './ambulance-body.mjs'
import {cab,doorCells} from './ambulance-cab.mjs'
import {gather} from './ambulance-parts.mjs'
import {jamb,rearDoor} from './ambulance-doors.mjs'
import {fit,floor,oxygen,room,seats} from './ambulance-room.mjs'
import {LED,LENS,lampBar,led,lens} from './ambulance-lamps.mjs'
import {kit as patrol} from './ambulance-patrol.mjs'
import {gear} from './ambulance-gear.mjs'

// Close-ups of the ambulance, of what its crew carries and of the police
// car's kit. A part that another close-up contains is left empty.
const shapes=ambulanceShapes(),box=name=>shapes['ambulance'+name].box
// DRAFT=1 leaves out the occlusion, which takes most of the time.
const shade=!process.env.DRAFT&&{reach:.22,strength:.85}
const model=(name,parts,more={})=>({name:'ambulance'+name+'+',box:box(name),parts,shade,edge:.6,...more})
const half=(FRONT+BACK)/2
// The triangles of a packed shape that lie ahead of the box body.
function cabOf(name){
  const {mesh,box:{p,s}}=shapes['ambulance'+name],v=[]
  for(let i=0;i<mesh.length;i+=8)v.push([0,1,2].map(k=>mesh[i+k]*s[k]+p[k]).concat([...mesh.slice(i+3,i+8)],0,0))
  const out=[]
  for(let i=0;i<v.length;i+=3)if(v.slice(i,i+3).every(a=>a[2]<FRONT))out.push(...v.slice(i,i+3))
  return merge({v:out})
}
export default function*(){
  const sides=[-1,1].map(flank),body=gather([...carcass(),...sides.flatMap(side=>side.parts)])
  for(const [name,way] of [['BodyFront',-1],['BodyRear',1]])
    yield model(name,body.map(([finish,mesh])=>[finish,split(mesh,half,way)]).filter(([,mesh])=>mesh.v.length))
  const front=cab(),onDoors=front.CabShell?doorCells(front.CabShell):[cabOf('Yellow'),cabOf('Orange')]
  for(const [i,name] of ['Yellow','Orange'].entries())
    yield model(name,[[F.OWN,merge(onDoors[i],...sides.map(side=>side.colours[i]))]],{shade:false,edge:0})
  for(const [name,parts] of Object.entries(front))if(parts)yield model(name,parts,{edge:0,...name==='CabGlass'&&{shade:false}})
  yield model('Panes',[[F.OWN,merge(...sides.map(side=>side.glass))]],{shade:false,edge:0})
  yield model('Text',[[F.OWN,text()]],{shade:false,edge:0})
  yield model('Skirt',[])
  yield model('Trim',[])
  yield model('Step',step())
  yield model('RoofUnit',roofUnit())
  yield model('Bar',lampBar())
  yield {name:'ledModule+',box:LED,parts:led(),shade:false}
  yield {name:'lampLens+',box:LENS,parts:lens(),shade:false}
  yield* doors()
  yield* inside()
  yield* gear(!shade)
  yield* patrol(!shade)
}
function* doors(){
  for(const s of [-1,1]){
    const side=s>0?'R':'L',{parts,glass,colours:[yellow,orange],text}=rearDoor(s)
    yield model('Door'+side,parts)
    for(const [name,mesh] of Object.entries({Yellow:yellow,Orange:orange,Glass:glass,Text:text}))yield model('Door'+name+side,[[F.OWN,mesh]],{shade:false,edge:0})
    yield model('DoorTrim'+side,[])
  }
}
function* inside(){
  const near={shade:shade&&{reach:.3,strength:.8}}
  yield model('Jamb',jamb())
  yield model('Room',room(),near)
  yield model('Floor',floor(),near)
  yield model('Fit',fit(),near)
  yield model('FitDark',[])
  yield model('Seat',seats(),near)
  yield model('Oxygen',oxygen(),near)
}
