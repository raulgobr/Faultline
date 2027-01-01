// Body, head, beak, eyes and feet of a bird, in flight and at rest.
import {Mesh,mix,sheet,smooth,steps,unit,vertex} from '../../src/game/automotive-mesh.js'
import {lerp,minus,plus,tubeMesh} from './kit-core.mjs'
import {PART,along,through} from './birds-wings.mjs'

const {PI,cos,sin,hypot,max,sqrt}=Math
// Half width and half height along the body from the root of the tail to the foot
// of the neck, as shares of the widest place.
const girth=[[0,.36,.30],[.10,.58,.50],[.28,.88,.85],[.48,1,1],[.68,1,1.02],[.85,.90,.93],[1,.63,.70]]
// The line of the back from the tail (u=0) over the foot of the neck (.6) to the
// head (.8), as [u, y, z, half width, half height]. The head has a skin of its own.
function line(plan,pose){
  const {body:[long,wide,high],neck:[reach,round],stand}=plan,list=[],flies=pose==='fly'
  const tilt=flies?0:stand.tilt,up=sin(tilt),ahead=cos(tilt),middle=flies?0:stand.middle
  const at=(d,lift)=>[middle+d*up+lift*ahead,-d*ahead+lift*up]
  // The back stays nearly straight: thin places sit higher than the belly.
  for(const [s,w,h] of girth)list.push([.6*s,...at((s-.5)*long,(1-h)*high*(flies?.42:.34)),wide*w,high*h])
  const [,fy,fz]=list.at(-1),[hy,hz]=flies?[fy+high*.10,fz-reach-plan.head[2]*.35]:stand.head
  const bow=flies?0:stand.back
  // The neck widens into the back of the head, which hides where it ends.
  const [wide_,tall]=plan.head,join=flies?.93:.74
  list.push([.68,lerp(fy,hy,.45)+bow*.2,lerp(fz,hz,.52)+bow*(flies?0:.55),round*1.22,round*1.24])
  list.push([.75,lerp(fy,hy,flies?.80:.82),lerp(fz,hz,flies?.80:.70)+(flies?0:bow*.25),flies?mix(round,wide_*.92,.7):round*1.02,flies?mix(round,tall*.92,.7):round*1.04])
  list.push([.8,hy-(flies?0:round*.12),hz+(flies?plan.head[2]*.10:round*.10),wide_*join,tall*join])
  return {list,head:[hy,hz]}
}
// Points of the skin: u along the back, q around it from the spine (0) over the
// right flank to the belly (PI).
function skinOf(plan,pose){
  const {list,head}=line(plan,pose),flow=through(list),last=list.length-1
  // The stations stand at uneven places, so u has to be looked up first.
  const knots=list.map(a=>a[0]),share=u=>{
    let i=0
    while(i<last-1&&knots[i+1]<u)i++
    return (i+(u-knots[i])/(knots[i+1]-knots[i]))/last
  }
  const skin=(u,q)=>{
    const s=share(u),[,y,z,w,h]=flow(s),a=flow(s+.004),b=flow(s-.004),[ty,tz]=unit(a[1]-b[1],a[2]-b[2],0),c=cos(q)
    // Upright to the line of the back. The keel makes the breast a little deeper.
    const lift=h*c*(c<0?1.04:1)
    return [w*sin(q)*(1-.05*c),y-tz*lift,z+ty*lift]
  }
  return {skin,head,flow:u=>flow(share(u))}
}
function headOf(plan,[y,z]){
  const [wide,high,long]=plan.head,[,bw,bh]=plan.beak
  // From the back of the skull to the root of the beak.
  const flow=through([[-.52,.10,.10],[-.46,.52,.55],[-.28,.88,.90],[0,1,1],[.22,.86,.86],[.40,.58,.60],[.52,bw*1.25/wide,bh*1.35/high]])
  return sheet(steps(0,1,8),steps(-PI,PI,12),(t,q)=>{
    const [d,w,h]=flow(t)
    return [wide*w*sin(q),y+high*h*cos(q)-max(0,d-.1)*high*.55,z-d*long]
  },{h:.004,k:.01,uv:(t,q)=>[along(PART.BODY,.80+.195*t),q/PI]})
}
function beakOf(plan,[y,z],fine){
  const [long,wide,high,hook]=plan.beak,mesh=new Mesh(),front=z-plan.head[2]*.50,low=y-.42*plan.head[1]*.55
  const half=(sign,length,n)=>sheet(steps(0,1,n),steps(0,PI,fine?6:3),(t,q)=>{
    const slim=sqrt(max(0,1-t))*mix(1,.72,t),drop=hook*long*(sign>0?1:.35)*t*t*t
    return [wide*slim*cos(q),low+sign*high*slim*sin(q)*(sign>0?1.1:.62)-drop-(sign>0?0:.0002),front+long*.12-length*t]
  },{h:.004,k:.02,uv:(t,q)=>[along(PART.BEAK,t),sign*(.05+.95*sin(q))],flip:sign<0})
  mesh.add(half(1,long*1.12,fine?6:2),half(-1,long*1.0,fine?5:2))
  // The normals of a cone that ends in a point may turn over: they look outwards.
  for(const v of mesh.v)if(v[3]*v[0]+v[4]*(v[1]-low)<0)for(let k=3;k<6;k++)v[k]=-v[k]
  return new Mesh(wound(mesh.v))
}
// Corners in the order in which their normals say that the face looks.
function wound(list){
  const mesh=new Mesh()
  for(let i=0;i<list.length;i+=3)mesh.tri(list[i],list[i+1],list[i+2])
  return mesh.v
}
// A dome of dark glass, and around it the ring that colours the look of the bird.
function eyesOf(plan,[y,z]){
  const [r,ahead,up]=plan.eye,[wide]=plan.head,pupil=new Mesh(),ring=new Mesh()
  for(const side of [1,-1]){
    const centre=[side*wide*.80,y+up,z+ahead],out=unit(side,.10,-.22),a=unit(-out[2]*side,0,out[0]*side),b=[out[1]*a[2]-out[2]*a[1],out[2]*a[0]-out[0]*a[2],out[0]*a[1]-out[1]*a[0]]
    const at=(k,lift,q)=>[0,1,2].map(i=>centre[i]+(a[i]*cos(q)+b[i]*sin(q))*r*k+out[i]*r*lift)
    const spot=(k,lift,q,t)=>vertex(at(k,lift,q),unit(...plus(out,minus(at(1,0,q),centre),k*.9/r)),along(PART.EYE,t),0)
    const n=10,turn=i=>i/n*PI*2
    for(let i=0;i<n;i++){
      const p=turn(i),q=turn(i+1)
      pupil.tri(spot(0,.95,p,0),spot(.66,.72,p,.6),spot(.66,.72,q,.6))
      ring.quad(spot(.66,.72,p,.6),spot(1.1,.30,p,1),spot(1.1,.30,q,1),spot(.66,.72,q,.6))
    }
  }
  return {pupil,ring}
}
// Shank and toes of the right foot, standing on y=0 below the hip.
function foot({stance,shank,thick,toe,claw,web,feathered},hip){
  const horn=new Mesh(),down=new Mesh(),r=claw,ankle=[stance,shank+r,.10*shank],heel=[stance,r*1.1,0]
  const leg=(path,size,part,n=6)=>tubeMesh(path,size,{n,caps:true}).map(v=>{v[7]=v[6]*2-1;v[6]=along(part,1-(v[1]/(hip[1]||1)))})
  horn.add(leg([ankle,[stance,shank*.5,.03*shank],heel],t=>thick*(1.05-.2*sin(t*PI)),PART.LEG))
  down.add(leg([hip,plus(ankle,[0,shank*.10,0])],t=>lerp(feathered?thick*2.3:thick*2.6,feathered?thick*1.35:thick*1.1,t),PART.BODY,7).map(v=>{v[6]=along(PART.BODY,.26);v[7]=.86}))
  const ends=[[-.52,1],[0,1.12],[.52,.96],[PI-.12,.52]].map(([turn,k])=>[stance+sin(turn)*toe*k,r*.7,-cos(turn)*toe*k])
  for(const end of ends){
    const knuckle=plus(lerpPoint(heel,end,.5),[0,r*.55,0]),nail=plus(end,minus(end,heel).map(x=>x*.17),1)
    horn.add(tubeMesh([heel,knuckle,end,[nail[0],r*.12,nail[2]]],t=>t<.7?r*lerp(1,.78,t):t<.99?r*.45:r*.08,{n:5,caps:false}).map(v=>{v[7]=v[6]*2-1;v[6]=along(PART.LEG,.9)}))
  }
  if(web)for(let i=0;i<2;i++){
    // The skin between two toes sags a little, and its rim is drawn in.
    const a=heel,b=ends[i],c=ends[i+1],rim=plus(lerpPoint(b,c,.5),minus(heel,lerpPoint(b,c,.5)),.16),up=[0,1,0]
    const at=(p,v)=>vertex([p[0],r*.55,p[2]],up,along(PART.LEG,.95),v)
    horn.tri(at(a,0),at(b,-1),at(rim,0))
    horn.tri(at(a,0),at(rim,0),at(c,1))
  }
  return {horn,down}
}
const lerpPoint=(a,b,t)=>a.map((x,k)=>lerp(x,b[k],t))
// In the air the feet are drawn back below the tail.
function tucked({stance,shank,thick,toe,claw,feathered},[hy,hz]){
  const horn=new Mesh(),x=stance*.62,end=[x,hy-.10*shank,hz+shank*1.15],name=(mesh,v=0)=>mesh.map(a=>{a[7]=v;a[6]=along(PART.LEG,.6)})
  horn.add(name(tubeMesh([[x,hy,hz],end],feathered?thick*.8:thick,{n:5,caps:true})))
  for(const k of [-1,0,1])horn.add(name(tubeMesh([end,[x+k*toe*.16,end[1]-claw*.5,end[2]+toe*(k?.82:.95)]],t=>claw*lerp(.95,.3,t),{n:4,caps:false})))
  return horn
}
// The whole bird but for its wings and its tail.
//   {feather, horn, black} are meshes by finish, `skin` and `root` serve the rest
export function body(plan,pose,hip,fine=true){
  const {skin,head,flow}=skinOf(plan,pose),feather=new Mesh(),horn=new Mesh(),black=new Mesh()
  const us=fine?[0,.03,.08,.14,.20,.27,.34,.41,.48,.54,.60,.65,.70,.75,.80]:[0,.20,.50,.80]
  feather.add(sheet(us,steps(-PI,PI,fine?16:5),skin,{h:.004,k:.02,uv:(u,q)=>[along(PART.BODY,u),q/PI]}))
  if(fine){
    const {pupil,ring}=eyesOf(plan,head)
    feather.add(headOf(plan,head))
    horn.add(beakOf(plan,head,true),ring)
    black.add(pupil)
  }else{
    // A head of eight faces with the beak as its point.
    const [y,z]=head,[w,h,long]=plan.head,tip=[0,y-h*.3,z-long*.5-plan.beak[0]*.8],back=[0,y,z+long*.45]
    const ring=[[0,y+h,z],[w,y,z-.1*long],[0,y-h,z],[-w,y,z-.1*long]],at=(p,u,v)=>vertex(p,unit(p[0]/w||0,(p[1]-y)/h,(z-p[2])/long*.6),along(PART.BODY,u),v)
    for(let i=0;i<4;i++){
      const a=ring[i],b=ring[(i+1)%4],v=i===0||i===3?.3:.7
      feather.tri(at(back,.82,v),at(a,.88,v),at(b,.88,v))
      feather.tri(at(a,.9,v),at(tip,.99,v),at(b,.9,v))
    }
  }
  const from=flow(.012),behind=flow(.10),root=[0,from[1],from[2]],way=unit(...minus(root,[0,behind[1],behind[2]]))
  if(pose==='fly'){
    if(fine)horn.add(tucked(plan.leg,hip),tucked(plan.leg,hip).mirrored())
  }else{
    const hipAt=[plan.leg.stance*.86,plan.stand.middle-plan.body[2]*.74,hip[1]*.4]
    if(fine){
      const {horn:toes,down}=foot(plan.leg,hipAt)
      horn.add(toes,toes.mirrored())
      feather.add(down,down.mirrored())
    }else for(const s of [1,-1]){
      const x=s*plan.leg.stance,t=plan.leg.thick*1.3,at=(dx,y,v)=>vertex([x+dx,y,0],[0,0,-1],along(PART.LEG,.5),v)
      horn.quad(at(-t,hipAt[1],0),at(t,hipAt[1],0),at(t,0,0),at(-t,0,0))
    }
  }
  return {feather,horn,black,skin,root,way}
}
