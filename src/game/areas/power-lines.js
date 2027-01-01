import {vec,rot,part,MAT as M} from '../common.js'
import {tube} from '../bake.js'
import {bake,stationShapes,model} from './power-shapes.js'
import {hooks} from './power-yard.js'
import {buildReactorShapes} from './reactor-shapes.js'

// The overhead line of Dynamo Flats: from the switchyard to the quay, along the
// water, and across it to the end of the sea cable off the island. The plan
// is a table, because the wires are meshes that exist before the city does.
const DEEP=6.4,LIFT=.85
// name, x, z, quarter turns of the arms (they lie across the line), metres of water.
// The three in the water leave the tug and its lighter 9 m, see courses in boats.js.
export const PYLONS={
  north:[492.5,-484,0],mill:[492.5,-416,0],slip:[492.5,-350,0],pier:[492.5,-284,0],bend:[492.5,-196,-.5],
  gate:[640,-186,-1],yard:[566,-186,-1],
  near:[438,-196,-1,DEEP],middle:[345,-196,-1,DEEP],far:[253,-196,-1,DEEP]
}
export const pylonYaw=([,,turn])=>turn*Math.PI/2
const lifted=([,,,sunk])=>sunk?LIFT:0

// Where the six wires and the earth wire hang on a pylon, in the world.
export const hangers=name=>{
  const at=PYLONS[name],q=rot(0,pylonYaw(at))
  return hooks.map(h=>h.clone().applyQuaternion(q).add(vec(at[0],lifted(at),at[1])))
}
// The girder of the switchyard where the line comes in, the bushings of the
// three transformers at the turbine hall, and the rows of the yard.
export const ENTRY={x:693.4,y:10.6,z:-190},STEPS=[-466.2,-433,-399.8],STEP_X=516.4
const entry=hooks.slice(0,6).map((_,i)=>vec(ENTRY.x,ENTRY.y+(i%2)*.5,ENTRY.z-4.6+i*1.85))
const bushing=z=>[-1,0,1].map(i=>vec(STEP_X-1.04,6.45,z+i*1.85))
export const YARD={x:728,rows:[-282,-262,-242],bays:5,bay:17}
const seal=[0,1,2,3,4,5].map(i=>vec(PYLONS.far[0]-4.2,2.4,PYLONS.far[1]+(i%2?1:-1)*(4.4-(i>>1)*1.35)))

// A span hangs between two holders, a wire comes down with either of them. A
// holder is the member of the structure with that `key`.
const spans=[],on=(key,member='head')=>({key,member})
function span(a,b,from,to,slack=1){
  const wires=from.map((p,i)=>({a:p,b:to[i],sag:p.distanceTo(to[i])**2/1500*slack,thick:i===6?.055:.085}))
  spans.push({name:'wires'+spans.length,a,b,wires})
}
const along=(...names)=>{for(let i=1;i<names.length;i++)span(on(names[i-1]),on(names[i]),hangers(names[i-1]),hangers(names[i]))}
along('north','mill','slip','pier','bend','near','middle','far')
along('gate','yard','bend')
span(on('gate'),on('entry','beam0'),hangers('gate').slice(0,6),entry,1.6)
STEPS.forEach((z,i)=>{
  const pylon=['north','mill','mill'][i],top=hangers(pylon)
  span(on(pylon),on('steps','bushings#'+i),[1,3,5].map(k=>top[k]),bushing(z),2.2)
})
span(on('far'),on('far','caisson'),hangers('far').slice(0,6),seal,.4)
// Busbars from row to row of the yard, three to a bay.
YARD.rows.slice(1).forEach((z,r)=>{
  for(let i=0;i<YARD.bays;i++){
    const x=YARD.x+(i-(YARD.bays-1)/2)*YARD.bay,end=(at,s)=>[-1,0,1].map(a=>vec(x+a*4.6,9.1,at+s*1.2))
    span(on('row'+r,'beam'+i),on('row'+(r+1),'beam'+i),end(YARD.rows[r],1),end(z,-1),3)
  }
})
export {spans}
export const sealingEnds=seal

const at=(w,t,out=vec())=>out.lerpVectors(w.a,w.b,t).setY(w.a.y+(w.b.y-w.a.y)*t-4*w.sag*t*(1-t))
export const wirePoint=at
let made=false
function build(){
  if(made)return
  made=true
  for(const s of spans)bake(s.name,out=>{
    for(const w of s.wires){
      const n=Math.max(4,Math.round(w.a.distanceTo(w.b)/6.5))
      tube(out,Array.from({length:n+1},(_,i)=>at(w,i/n)),Array(n+1).fill(w.thick/2),3)
    }
  })
}
// All meshes of the station, for geometry.js.
export function powerShapes(){
  build()
  buildReactorShapes()
  return stationShapes()
}
export function wireParts(s){
  build()
  return [model(s.name,0x3a4043)]
}
export const strand=(p,q,long,thick)=>({...part(p.x,p.y,p.z,thick,long,thick,0x33393c,M.METAL,q,'rod')})
