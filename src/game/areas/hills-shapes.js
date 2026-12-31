import {vec,TAU} from '../common.js'
import {panel,bounds,boxed} from '../bake.js'

// The outlines that a suburb needs and that boxes and cylinders cannot make.
// Each fills the unit box, so a part gives its size in metres like any other.

// A block with the given outline in x and y, one metre deep, front at +z.
function slab(outline){
  const out=[],n=outline.length
  const at=(i,z)=>vec(outline[i][0],outline[i][1],z)
  for(let i=1;i<n-1;i++){
    panel(out,[at(0,.5),at(i,.5),at(i+1,.5)])
    panel(out,[at(0,-.5),at(i+1,-.5),at(i,-.5)])
  }
  for(let i=0;i<n;i++){
    const k=(i+1)%n
    panel(out,[at(i,.5),at(i,-.5),at(k,-.5),at(k,.5)])
  }
  return out
}
// The wall under a pitched roof, and under the lower slope of a barn.
export const BARN_TOP=.62
const gable=()=>slab([[-.5,-.5],[.5,-.5],[0,.5]])
const trapeze=()=>slab([[-.5,-.5],[.5,-.5],[BARN_TOP*.5,.5],[-BARN_TOP*.5,.5]])

// Eight flat sides up to a point, for the steeple and the roof of a pavilion.
function spire(){
  const out=[],top=vec(0,.5,0),rim=i=>{
    const a=(i+.5)/8*TAU
    return vec(Math.sin(a)*.5,-.5,Math.cos(a)*.5)
  }
  for(let i=0;i<8;i++)panel(out,[rim(i),rim(i+1),top])
  return out
}

// Pickets with pointed heads on two rails and a post at either end, seen from
// both sides. The box is `PICKET` metres.
export const PICKET={w:3,h:1,d:.1}
function pickets(){
  const out=[],n=17
  const block=(x,y0,y1,z,w,d,point=0)=>{
    const l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2
    const front=[vec(l,y0,f),vec(r,y0,f),vec(r,y1,f),vec(l,y1,f)]
    const back=[vec(r,y0,b),vec(l,y0,b),vec(l,y1,b),vec(r,y1,b)]
    panel(out,front)
    panel(out,back)
    panel(out,[front[1],back[0],back[3],front[2]])
    panel(out,[back[1],front[0],front[3],back[2]])
    if(!point){
      panel(out,[front[3],front[2],back[3],back[2]])
      return
    }
    const tf=vec(x,y1+point,f),tb=vec(x,y1+point,b)
    panel(out,[front[3],front[2],tf])
    panel(out,[back[3],back[2],tb])
    panel(out,[front[2],back[3],tb,tf])
    panel(out,[back[2],front[3],tf,tb])
  }
  for(let i=0;i<n;i++)block(-1.5+(i+.5)*3/n,.06,.86,.03,.095,.022,.07)
  for(const y of [.27,.69])block(0,y-.045,y+.045,0,2.98,.035)
  for(const s of [-1,1])block(s*1.46,0,.95,-.005,.085,.085,.05)
  return out
}

let baked
export function hillShapes(){
  if(baked)return baked
  baked={}
  for(const [name,mesh] of Object.entries({gable:gable(),trapeze:trapeze(),spire:spire(),pickets:pickets()}))
    baked[name]=boxed(mesh,bounds(mesh))
  return baked
}
