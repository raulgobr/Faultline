import {vec,part,rot,ID,TAU,MAT as M} from '../common.js'
import {DOME,angleOf,segmentId} from './reactor-shapes.js'
import {model} from './power-shapes.js'

// What one sees of the state of the reactors from outside: red lamps that turn while
// there is an alarm, relief valves that blow off steam, and cracks in a wall that has
// been hit. The lamps and the valves are places here, power-effects.js lights them.
const {radius,rings}=DOME,dark=0x30363a,red=0x7c1510,pipe=0x9aa3a4
const out=(angle,r,y=0)=>vec(Math.sin(angle)*r,y,Math.cos(angle)*r)
const LAMPS=[1,4,6,9]              // segments of the third ring with a lamp on the cornice
export const lampBox=(x,y,z)=>[part(x,y+.12,z,.7,.24,.7,dark,M.METAL,ID,'drum'),part(x,y+.62,z,.52,.78,.52,red,M.GLASS,ID,'drum'),part(x,y+1.06,z,.6,.12,.6,dark,M.METAL,ID,'drum')]
const CORNICE=DOME.spring+.05
export const domeLamp=(ring,k,at)=>ring===2&&LAMPS.includes(k)?lampBox(...out(at,radius+.45,CORNICE).toArray()):[]

// Two pairs of valves on the side of the turbine halls, over the steam lines.
export const VALVES=[-.29,-.17,.17,.29].map(a=>-TAU/4+a),VALVE_TOP=15.4
export function valves(){
  const list=[]
  for(const a of VALVES){
    const wall=out(a,radius-.1,11.4),knee=out(a,radius+1.5,11.4)
    list.push(part((wall.x+knee.x)/2,11.4,(wall.z+knee.z)/2,.62,1.7,.62,pipe,M.METAL,rot(0,a).multiply(rot(TAU/4)),'drum'),part(knee.x,11.4,knee.z,.8,.8,.8,pipe,M.METAL,ID,'ball'),
      part(knee.x,12.4,knee.z,.6,2,.6,pipe,M.METAL,ID,'drum'),part(knee.x,14,knee.z,1.1,2.4,1.1,0x7f8b90,M.METAL,ID,'drum'),part(knee.x,VALVE_TOP,knee.z,.8,.5,.8,dark,M.METAL,ID,'drum'),
      part(knee.x,12.1,knee.z+.52,.5,.5,.4,0xa8392c,M.METAL,ID,'drum'))
  }
  return list
}
// The mouths of all valves of a building at `p`, for the jets.
export const mouths=p=>VALVES.map(a=>out(a,radius+1.5,VALVE_TOP+.3).add(p))

// Every red lamp of the station with what has to stand for it to shine. `domes` are
// the shells of the plant, `towers` the buildings with one on the roof.
export function redLamps(domes,towers){
  const list=[]
  for(const {s} of domes)for(const k of LAMPS){
    const m=s.ids.get(segmentId(2,k))
    list.push({p:out(angleOf(2,k),radius+.45,CORNICE+.62).add(s.p),turn:k*1.7,lives:()=>m.standing})
  }
  for(const b of towers){
    const rows=b.rows.length,p=vec(b.x+b.w*.34,b.top+1.9,b.z)
    list.push({p,turn:list.length*2.1,lives:()=>b.rows.length===rows})
  }
  return list
}
export const roofLamp=b=>lampBox(b.x+b.w*.34,b.top+1.28,b.z)

// Cracks: a star of them when a segment has lost a third of its strength, a second
// one across it when it is nearly through.
const STAGES=[.7,.36],black=0x1d1b19
export function crack(dome){
  const {s}=dome
  let any=false
  for(const m of s.members){
    if(!m.standing||!m.id.startsWith('wall'))continue
    const stage=STAGES.reduce((n,share)=>n+(m.hp<m.maxHp*share?1:0),0)
    for(m.cracks??=0;m.cracks<stage;m.cracks++){
      const [ring,k]=m.id.slice(4).split('-').map(Number),first=!m.cracks
      const {p,s:size}=model('nuCrack'+ring,black,M.PLAIN)
      // The mesh follows the curve, so it can only move round the axis, and up a wall
      // that is upright.
      const at=angleOf(ring,k)+(first?0:.35/rings[ring].n),up=ring<3&&!first?1.6:0
      ;(m.marks??=[]).push({...part(p.x,p.y+up,p.z,size.x,size.y,size.z,black,M.PLAIN,rot(0,at),'nuCrack'+ring),cosmetic:true})
      any=true
    }
  }
  if(any)s.revision++
  return any
}
