import {vec,TAU} from './common.js'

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

export function crowdShapes(){
  return {
    // At window distance a rounded jaw and tapering shoulders read better
    // than flat facets. Three six-point rings cost 36 triangles, the same
    // as the old dodecahedron. This profile serves both faces and clothing.
    midFigure:loft([
      [-.5,.394,.364,.023],[.171,.551,.508],[.5,.297,.313,-.029]
    ],6,vec(.32,.43,.258),.74),
    coat:loft([
      [-.5,.409,.426],[-.445,.418,.439],[-.385,.399,.421],[-.309,.408,.422],
      [-.145,.388,.411],[.045,.433,.445,.012],[.183,.473,.492,.008],
      [.286,.49,.468,-.013],[.365,.475,.394,-.025],[.433,.375,.327,-.02],
      [.5,.185,.239,-.018]
    ],14,vec(.424,.533,.271),.81,(v,a)=>{
      const fold=.013*Math.sin(6*a+v.y*8)+.012*Math.sin(3*a-v.y*7)
      v.z+=fold
      v.x+=fold*.45
    }),
    face:loft([
      [-.5,.154,.147,.233],[-.449,.291,.272,.146],[-.333,.385,.386,.071],
      [-.247,.416,.462,.027],[-.113,.448,.469,.015],[-.042,.481,.485,.002],
      [.055,.475,.479,-.007],[.135,.489,.491,-.002],[.271,.477,.452,-.017],
      [.385,.416,.376,-.032],[.464,.288,.287,-.045],[.5,.121,.137,-.047]
    ],16,vec(.184,.241,.214),.862,(v,a)=>{
      if(Math.cos(a)<.46)return
      const x=Math.abs(v.x)
      if(v.y>.01&&v.y<.09)v.z-=.051*Math.exp(-((x-.19)**2)*96)
      if(v.y<.14&&v.y>-.22)v.z+=.049*Math.exp(-x*x*57)
      if(v.y<-.31)v.z+=.023*Math.cos(x*7)
    }),
    hair:loft([
      [-.5,.423,.433,-.034],[-.27,.494,.496,-.006],[-.039,.495,.493,.001],
      [.211,.449,.431,-.009],[.392,.349,.352,-.01],[.5,.17,.196,-.03]
    ],14,vec(.208,.142,.224),.86,(v,a)=>{
      const fringe=Math.max(0,-v.y+.16)
      v.y+=fringe*(.493*Math.cos(a)-.18+.081*Math.sin(a*4))+.034*Math.sin(a*3+v.y*1.3)
      v.x+=v.y*.061
    }),
    trouser:loft([
      [-.5,.415,.44],[-.356,.497,.5],[-.113,.457,.465],[.115,.428,.442],
      [.279,.402,.388],[.364,.426,.399],[.416,.388,.377],[.5,.373,.368]
    ],9,vec(.148,.407,.148),.923),
    sleeve:loft([
      [-.5,.33,.32],[-.411,.466,.444],[-.263,.491,.481],[-.07,.464,.461],
      [.163,.429,.435],[.377,.388,.357],[.42,.373,.36],[.5,.343,.332]
    ],9,vec(.118,.318,.118)),
    boot:loft([
      [-.5,.482,.49],[-.371,.5,.5],[-.294,.489,.475],
      [-.054,.455,.442,-.022],[.146,.422,.318,-.117],[.399,.404,.241,-.213],[.5,.391,.229,-.22]
    ],10,vec(.113,.123,.241),.75),
    hand:loft([
      [-.5,.24,.216,.081],[-.391,.321,.436,.07],[-.152,.387,.5,.029],
      [.112,.469,.492],[.276,.424,.419,-.013],[.5,.313,.343]
    ],9,vec(.081,.121,.098),.82)
  }
}
