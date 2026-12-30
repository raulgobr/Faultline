import {vec,TAU} from './common.js'
import {bodyShapes,distantBodies} from './body-mesh.js'
import {headShapes,distantHeads} from './head-mesh.js'

// Each section gives height, two radii and a longitudinal offset. A shared
// profile is lofted once, then instanced with the same layout as city meshes.
function loft(rows,count,aspect,exponent=1,sculpt=null){
  const ring=(y,rx,rz,z=0)=>Array.from({length:count},(_,i)=>{
    const a=TAU*i/count
    const signed=x=>Math.sign(x)*Math.abs(x)**exponent
    const v=vec(rx*signed(Math.sin(a)),y,z+rz*signed(Math.cos(a)))
    if(sculpt)sculpt(v,a)
    return v
  })
  const sections=rows.map(row=>ring(...row))
  const last=rows.length-1, out=[]
  const vertex=(p,n,u,v)=>out.push(p.x,p.y,p.z,n.x,n.y,n.z,u,v)
  const normals=sections.map((points,j)=>points.map((_,i)=>{
    const tangent=vec().subVectors(points[(i+1)%count],points[(i+count-1)%count])
    const span=vec().subVectors(sections[Math.min(last,j+1)][i],sections[Math.max(0,j-1)][i])
    // The shared vertex shader rotates instance normals. Bake in typical
    // garment proportions so lighting follows shoulders, knees and cheekbones.
    return tangent.multiply(aspect).cross(span.multiply(aspect)).normalize()
  }))
  const add=(i,j)=>vertex(sections[j][i%count],normals[j][i%count],i/count,j/last)
  for(let i=0;i<count;i++){
    for(let j=0;j<last;j++){
      add(i,j);add(i+1,j);add(i,j+1)
      add(i,j+1);add(i+1,j);add(i+1,j+1)
    }
    for(const j of [0,last]){
      const normal=vec(0,j?1:-1,0)
      vertex(vec(0,rows[j][0],rows[j][3]||0),normal,.5,.5)
      vertex(sections[j][j?i:(i+1)%count],normal,0,0)
      vertex(sections[j][j?(i+1)%count:i],normal,1,1)
    }
  }
  return new Float32Array(out)
}

// Tailored cloth for the first-person gloves. The people in the street are
// sculpted in body-mesh.js and head-mesh.js.
let shapes
export function crowdShapes(){
  return shapes??={
    ...bodyShapes(),...distantBodies(),...headShapes(),...distantHeads(),
    sleeve:loft([
      [-.5,.33,.32],[-.411,.466,.444],[-.263,.491,.481],[-.07,.464,.461],
      [.163,.429,.435],[.377,.388,.357],[.42,.373,.36],[.5,.343,.332]
    ],9,vec(.118,.318,.118)),
    hand:loft([
      [-.5,.24,.216,.081],[-.391,.321,.436,.07],[-.152,.387,.5,.029],
      [.112,.469,.492],[.276,.424,.419,-.013],[.5,.313,.343]
    ],9,vec(.081,.121,.098),.82)
  }
}
