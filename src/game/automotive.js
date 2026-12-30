import {vec,TAU} from './common.js'

// Sections are specified in metres. Bake normals in physical proportions
// before packing into a unit box for the shared instance buffer.
function shell(rows,size,center,creases){
  const data=[],width=rows[0].length
  const normals=rows.map((ring,i)=>ring.map((p,j)=>{
    const across=ring[(j+1)%width].clone().sub(ring[(j+width-1)%width])
    const span=rows[Math.min(i+1,rows.length-1)][j].clone().sub(rows[Math.max(i-1,0)][j])
    return span.cross(across).normalize()
  }))
  const vertex=(p,n,u,v)=>data.push((p.x-center.x)/size.x,(p.y-center.y)/size.y,
    (p.z-center.z)/size.z,n.x,n.y,n.z,u,v)
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<width;j++){
    const k=(j+1)%width
    const a=rows[i][j],b=rows[i+1][j],d=rows[i][k],c=rows[i+1][k]
    const normal=b.clone().sub(a).cross(d.clone().sub(a)).normalize()
    const emit=(p,r,s)=>vertex(p,creases.has(s)?normal:normals[r][s],p.z/size.z+.5,p.y/size.y)
    emit(a,i,j);emit(b,i+1,j);emit(d,i,k)
    emit(d,i,k);emit(b,i+1,j);emit(c,i+1,k)
  }
  for(const i of [0,rows.length-1]){
    const row=rows[i], normal=vec(0,0,i?1:-1)
    const hub=vec(0,(row[0].y+row[width/2].y)/2,row[0].z)
    for(let j=0;j<width;j++){
      const k=(j+1)%width
      vertex(hub,normal,.5,.5)
      vertex(row[i?k:j],normal,0,0)
      vertex(row[i?j:k],normal,1,1)
    }
  }
  return new Float32Array(data)
}

const axle=[-1.4,1.45]
function coachwork(suv,far=false){
  // Closely spaced stations around the tyres form actual wheel openings.
  const stations=far?[-2.28,-2.05,-1.92,-.88,.36,.95,1.94,2.1,2.28]:
    [-2.28,-2.247,-2.18,-2.05,-1.92,-.88,-.14,.36,.95,1.94,2.1,2.2,2.265,2.28]
  const steps=far?6:12
  for(const hub of axle)for(let k=0;k<=steps;k++)stations.push(hub-.436*Math.cos(k*Math.PI/steps))
  const rows=stations.sort((a,b)=>a-b).map(z=>{
    const distance=Math.min(...axle.map(x=>Math.abs(x-z)))
    const well=distance<=.4361
    const arch=well?.396+Math.sqrt(Math.max(0,.436**2-distance**2)):.315
    const nose=Math.max(0,(-z-1.1)/1.18),tail=Math.max(0,(z-1.56)/.72)
    const taper=1-.18*nose**9-.135*tail**10
    const w=(.958+.037*Math.exp(-4*distance**2))*taper
    const shoulder=1.008-.151*nose**3+.021*tail-.067*tail**7
    const top=1.062-.163*nose**3+.047*tail-.084*tail**7
    const edge=suv?.032:0
    const point=(x,y)=>vec(x,y+edge,z)
    const right=far?[point(.94*w,shoulder),point(w,arch+.027),point(.717*w,arch-.012)]:[
      point(.57*w,top-.009),point(.78*w,top-.025),point(.94*w,shoulder),
      point(.986*w,shoulder-.053),point(w,.5*(shoulder+arch)-.012),
      point(.978*w,arch+.027),point(.94*w,arch),point(.758*w,arch-.012),
      point(.717*w,.292)
    ]
    return [point(0,top),...right,point(0,.292),...right.slice().reverse().map(v=>point(-v.x,v.y-edge))]
  })
  return shell(rows,vec(2,.84,4.56),vec(0,.699,0),new Set(far?[1,2,3,5,6,7]:[3,6,7,8,9,11,12,13,14,17]))
}

function canopy(suv,far=false){
  // The leading and trailing surfaces curve down to the belt line. The
  // roof strip, door pillars and rear quarter windows follow this profile.
  const top=suv?1.747:1.591
  const profile=[
    [-1.23,1.021,.858],[-1.147,1.095,.864],[-.654,top-.129,.805],
    [-.478,top-.038,.773],[-.322,top-.009,.753],[.18,top+.011,.751],
    [.7,top+.007,.753],
    ...(suv?[[1.42,top,.761],[1.68,top-.067,.778],[1.901,1.16,.842],[1.94,1.021,.854]]:
      [[.97,top-.033,.769],[1.18,top-.12,.798],[1.646,1.12,.841],[1.732,1.021,.856]])
  ]
  const sections=far?profile.filter((_,k)=>[0,2,4,6,7,8,10].includes(k)):profile
  const rows=sections.map(([z,y,w])=>{
    const pt=(x,h)=>vec(x,h,z)
    const rim=far?[pt(w,y-.038),pt(.891,.936)]:[pt(w*.72,y-.004),pt(w*.945,y-.023),pt(w,y-.057),
      pt(.865+(w-.86)*.51,(y+.904)*.5),pt(.891,.936)]
    return [pt(0,y),...rim,pt(0,.922),...rim.slice().reverse().map(v=>pt(-v.x,v.y))]
  })
  const dz=profile.at(-1)[0]-profile[0][0]
  return shell(rows,vec(1.782,top-.88,dz),vec(0,(top+.924)*.5,profile[0][0]+dz/2),new Set(far?[2,4]:[5,7]))
}

// A pressed sheet follows the curved nose. It has a rolled perimeter
// and an underside so the same mesh can be seen as a detached panel.
function bonnet(){
  const rows=[]
  for(let i=0;i<11;i++){
    const z=-2.199+i*.105, nose=(-z-1.1)/1.18
    const y=1.062-.163*nose**3+.006
    const w=.686-.059*nose**6
    const pt=(x,h)=>vec(x*w,y+h,z)
    rows.push([pt(0,0),pt(.621,-.003),pt(.833,-.009),pt(.955,-.004),pt(1,-.013),
      pt(.988,-.03),pt(0,-.033),pt(-.988,-.03),pt(-1,-.013),pt(-.955,-.004),
      pt(-.833,-.009),pt(-.621,-.003)])
  }
  return shell(rows,vec(1.372,.166,1.05),vec(0,.985,-1.674),new Set([4,5,7,8]))
}

// Revolved tyre shoulder and bead, with radial UVs for the tread shader.
// The axle is local Y, shared by the rotating alloy wheel and brake disc.
function tyre(far=false){
  const ring=far?[[-.5,.295],[-.34,.5],[.34,.5],[.5,.295]]:
    [[-.48,.295],[-.5,.383],[-.467,.457],[-.356,.489],[-.279,.5],
    [.279,.5],[.356,.489],[.467,.457],[.5,.383],[.48,.295]]
  const data=[],n=far?12:28
  const emit=(j,i)=>{
    const [y,r]=ring[j],a=i/n*TAU
    const [y1,r1]=ring[Math.max(j-1,0)],[y2,r2]=ring[Math.min(j+1,ring.length-1)]
    const nr=(y2-y1)*.25,ny=(r1-r2)*.77,k=1/Math.hypot(nr,ny)
    const x=Math.sin(a),z=Math.cos(a)
    data.push(x*r,y,z*r,x*nr*k,ny*k,z*nr*k,i/n,y+.5)
  }
  for(let i=0;i<n;i++)for(let j=0;j<ring.length-1;j++){
    emit(j,i);emit(j,i+1);emit(j+1,i)
    emit(j+1,i);emit(j,i+1);emit(j+1,i+1)
  }
  return new Float32Array(data)
}
export function vehicleShapes(){
  return {saloon:coachwork(false),estate:coachwork(true),windscreen:canopy(false),wagonGlass:canopy(true),tyre:tyre(),bonnet:bonnet(),
    saloonFar:coachwork(false,true),estateFar:coachwork(true,true),windscreenFar:canopy(false,true),wagonGlassFar:canopy(true,true),tyreFar:tyre(true)}
}
