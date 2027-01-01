import {vec} from '../common.js'
import {panel} from '../bake.js'

// One bay of a bridge in the unit box: both faces with a ring of stones that
// stands out a little, and on its own the vault between them, which lies in shade.
const HALF=.43,FOOT=-.5,RISE=.77,STEPS=14,RING=1.09,PROUD=.506
const curve=(i,grow=1)=>{
  const a=Math.PI*(1-i/STEPS)
  return [Math.cos(a)*HALF*grow,FOOT+Math.sin(a)*RISE*grow]
}
function archway(){
  const out=[],face=(z,points)=>{
    const list=points.map(([x,y])=>vec(x,y,z))
    panel(out,z>0?list:list.reverse())
  }
  for(const z of [.5,-.5]){
    face(z,[[-.5,FOOT],[-HALF,FOOT],[-HALF,.5],[-.5,.5]])
    face(z,[[HALF,FOOT],[.5,FOOT],[.5,.5],[HALF,.5]])
  }
  for(let i=0;i<STEPS;i++){
    const [x0,y0]=curve(i),[x1,y1]=curve(i+1),[u0,v0]=curve(i,RING),[u1,v1]=curve(i+1,RING)
    for(const z of [.5,-.5])face(z,[[x0,y0],[x1,y1],[x1,.5],[x0,.5]])
    for(const z of [PROUD,-PROUD]){
      face(z,[[x0,y0],[x1,y1],[u1,v1],[u0,v0]])
      const inner=Math.sign(z)*.5
      panel(out,z>0?[vec(u0,v0,z),vec(u1,v1,z),vec(u1,v1,inner),vec(u0,v0,inner)]:
        [vec(u0,v0,inner),vec(u1,v1,inner),vec(u1,v1,z),vec(u0,v0,z)])
    }
  }
  return new Float32Array(out)
}
function vault(){
  const out=[]
  for(let i=0;i<STEPS;i++){
    const [x0,y0]=curve(i),[x1,y1]=curve(i+1)
    panel(out,[vec(x1,y1,PROUD),vec(x0,y0,PROUD),vec(x0,y0,-PROUD),vec(x1,y1,-PROUD)])
  }
  for(const s of [-1,1])for(const [a,b] of [[-HALF,-.5],[.5,HALF]])
    panel(out,[vec(a,FOOT,s*.49),vec(b,FOOT,s*.49),vec(b,FOOT,-s*.49),vec(a,FOOT,-s*.49)])
  return new Float32Array(out)
}

let baked
export const wayShapes=()=>baked??={archway:archway(),vault:vault()}
