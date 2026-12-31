import {FINISH as F} from '../../src/game/finishes.js'
import {sheet,sweep,steps,mix,vertex,block,strip} from '../../src/game/automotive-mesh.js'
import {Model,cube,tube,bolt,spin,plate,soft} from './trucks-bits.mjs'
import {Cab} from './trucks-cab.mjs'

const TAU=Math.PI*2
// Pieces of the cab that come off in an explosion, and its lamps.

// The bumper follows the plan of the cab a hand's width further out: a painted
// band, an intake under it and a dark lip that takes the knocks.
export function bumper(fine){
  const {shell}=new Cab(),m=new Model(),end=1.36,cols=fine?steps(0,end,18):[0,.4,.8,.95,1.1,1.25,end]
  const depth=[[.885,-.03],[.885,.05],[.872,.072],[.84,.082],[.72,.09],[.655,.083],[.64,.07],[.64,.04],[.56,.04],[.55,.075],[.47,.07],[.425,.045],[.415,-.02]]
  const at=(a,y,lift)=>{const [x,z,nx,nz]=shell.plan(a);return [x+nx*lift,y,z+nz*lift]}
  // The profile is swept along the plan. It runs downwards, which is the way
  // that sweep() counts across a path along the front.
  const path=cols.map(a=>{const [x,z,nx,nz]=shell.plan(a);return vertex([x,0,z],[nx,0,nz],a,0)})
  const band=(from,to)=>depth.slice(from,to+1).map(([y,l],i,list)=>{
    const p=list[Math.max(0,i-1)],q=list[Math.min(list.length-1,i+1)],x=p[0]-q[0],d=q[1]-p[1],k=Math.hypot(x,d)||1
    return [-y,l,-d/k,x/k]
  })
  const half=new Model()
  half.put(F.OWN,sweep(path,band(0,6)));half.put(F.GAP,sweep(path,band(6,8)));half.put(F.PLASTIC,sweep(path,band(8,12)))
  // The side of it towards the step.
  const cap=depth.map(([y,l])=>vertex(at(end,y,l),[0,0,1])),inner=vertex(at(end,.65,-.03),[0,0,1])
  for(let i=1;i<cap.length;i++)half.meshes.get(F.PLASTIC).tri(inner,cap[i-1],cap[i])
  if(!fine){for(const [finish,mesh] of half.meshes)m.pair(finish,mesh);return m}
  // Bars in the intake, a step in the middle, fog lamps and eyes to tow by.
  for(let i=0;i<17;i++){const p=at(.04+i*.058,.6,.05);half.put(F.GLOSS_BLACK,cube([p[0],.6,p[2]],[.016,.08,.05]))}
  half.put(F.ALUMINIUM,sheet(steps(0,.98,10),[0,1],(a,t)=>at(a,.888,mix(-.02,.052,t)),{up:true}))
  for(let i=0;i<14;i++)for(const d of [.0,.032]){const p=at(.05+i*.066,.889,.0+d);half.put(F.ALUMINIUM,cube([p[0],.8905,p[2]],[.036,.004,.012],'Y'))}
  const turn=a=>{const [,,nx,nz]=shell.plan(a);return Math.atan2(nx,nz)}
  const put=(finish,mesh,a,y,lift)=>{const p=at(a,y,lift);half.put(finish,mesh.turned(1,turn(a)).moved(...p))}
  put(F.GLOSS_BLACK,plate(soft(.25,.13,.04),.004),.93,.76,.088)
  put(F.REFLECTOR,spin([[.052,.012],[.045,.0],[.02,-.004],[0,-.005]],18,'z',[-.05,0,.01],{inward:false}).map(v=>{if(v[5]<0){v[3]*=-1;v[4]*=-1;v[5]*=-1}}),.93,.76,.088)
  put(F.CHROME,spin([[.05,.004],[.062,.006],[.06,.018],[.05,.014]],20,'z',[-.05,0,0]),.93,.76,.088)
  put(F.CLEAR,plate(Array.from({length:18},(_,i)=>[.05*Math.cos(i/18*TAU)-.05,.05*Math.sin(i/18*TAU)]),.016),.93,.76,.088)
  put(F.AMBER_LENS,plate(soft(.085,.06,.012),.012),1.0,.76,.09)
  put(F.PLASTIC,plate(soft(.11,.11,.02),.004),.55,.76,.09)
  put(F.GAP,plate(soft(.116,.116,.022),.002),.55,.76,.09)
  put(F.DARK_STEEL,tube([[0,-.05,0],[0,-.05,.055],[0,.05,.055],[0,.05,0]],.014,{n:8,bend:.04}),.55,.76,.088)
  put(F.DARK_STEEL,tube([[0,-.03,0],[0,-.03,.05],[0,.035,.05],[0,.035,0]],.013,{n:8,bend:.03}),.36,.5,.07)
  put(F.RED_LENS,plate(soft(.07,.04,.01),.006),1.25,.48,.07)
  for(const a of [.3,.72,1.08,1.28])for(const y of [.86,.67])put(F.DARK_STEEL,bolt([0,0,0],'z',.009,.005),a,y,y>.8?.076:.087)
  half.put(F.RUBBER,sweep(steps(0,end,14).map(a=>vertex(at(a,.655,.083),[shell.plan(a)[2],0,shell.plan(a)[3]])),[[-.008,-.003,-.9,.2],[-.005,.01,-.3,.9],[.005,.01,.3,.9],[.008,-.003,.9,.2]]))
  for(const [finish,mesh] of half.meshes)m.pair(finish,mesh)
  // Holder of the number plate in the middle of the band.
  const front=at(0,.76,.09)[2]
  m.put(F.PLASTIC,cube([0,.77,front-.004],[.37,.185,.014],'z'))
  for(const x of [-.155,.155])m.put(F.CHROME,bolt([x,.765,front-.011],'Z',.007,.004))
  return m
}

// The shield on the roof lifts the wind over the load. It is hollow and stands
// on braces, which show from the side and from behind.
export function spoiler(fine){
  const m=new Model(),n=fine?18:8,k=fine?10:4,front=-3.42,back=-2.3
  const top=(u,t)=>{
    const x=u*.94,edge=Math.abs(u)**4,rise=Math.sign(t)*Math.sin(Math.min(1,Math.abs(t))*Math.PI*.5)**.85
    return [x*(1-.06*t),3.115+(.47*rise)*(1-.34*edge),mix(front+.26*edge,back,t)]
  }
  m.put(F.OWN,sheet(steps(-1,1,n),steps(0,1,k),top,{up:true,h:.004,k:.01}))
  m.put(F.PLASTIC,sheet(steps(-1,1,n),steps(0,1,k),(u,t)=>{const p=top(u,t);return [p[0]*.985,p[1]-.022,p[2]]},{up:true,h:.004,k:.01}).reversed())
  for(const s of [-1,1]){
    // Cheeks close the sides down to the roof.
    const rows=fine?8:4
    m.put(F.OWN,sheet(steps(0,1,rows),[0,1],(t,v)=>{const p=top(s,t);return [p[0]+s*.012*Math.sin(v*3.14),mix(3.1,p[1],v),p[2]]},{flip:s<0,h:.01,k:.05}))
    m.put(F.PLASTIC,sheet(steps(0,1,rows),[0,1],(t,v)=>{const p=top(s,t);return [p[0]-s*.022,mix(3.1,p[1]-.02,v),p[2]]},{flip:s>0,h:.01,k:.05}))
  }
  if(!fine)return m
  const lip=steps(-1,1,16).map(u=>{const p=top(u,1);return vertex([p[0],p[1]-.008,p[2]],[0,.35,.94])})
  m.put(F.RUBBER,sweep(lip,[[-.016,-.004,-.9,.2],[-.012,.012,-.3,.9],[.012,.012,.3,.9],[.016,-.004,.9,.2]],{caps:true}))
  for(const x of [-.55,0,.55]){
    m.put(F.STEEL,tube([[x,3.1,back+.02],[x,3.5,back-.02]],.016,{n:7}),tube([[x,3.1,back-.5],[x,3.47,back-.05]],.013,{n:7}))
    m.put(F.STEEL,cube([x,3.102,back+.02],[.09,.012,.07]),cube([x,3.102,back-.5],[.09,.012,.07]))
  }
  m.put(F.STEEL,tube([[-.86,3.44,back-.03],[.86,3.44,back-.03]],.014,{n:7}))
  // A slot along the crown and the screws of the edge.
  for(const s of [-1,1])for(let i=0;i<6;i++){const p=top(s*.985,.12+i*.16);m.put(F.CHROME,bolt([p[0]+s*.006,p[1]-.045,p[2]],s>0?'x':'X',.009,.006))}
  m.put(F.GAP,sweep(steps(-.86,.86,14).map(u=>{const p=top(u,.62);return vertex(p,[0,.86,-.5])}),strip(.008,.0015)))
  return m
}

// Small orange lamps all over the truck shine together, so they are one piece.
export function markers(fine,{sides,x,y}){
  const m=new Model(),lens=(x,y,z,w,h,d)=>m.put(F.OWN,fine?block([x,y,z],[w,h,d],.008):cube([x,y,z],[w,h,d]))
  for(let i=-2;i<3;i++)lens(i*.36,3.104,-4.345,.11,.035,.05)
  for(const s of [-1,1])for(const z of sides)lens(s*x,y,z,.018,.05,.12)
  return m
}
// The lit part of a head lamp on the right: two lenses and a line below them.
export function headlight(fine){
  const cab=new Cab(),m=new Model(),n=fine?18:10,at=(a,y,d)=>cab.shell.on(a,y,d)
  const facing=(mesh,a,y,d)=>{const v=at(a,y,d);return mesh.turned(1,Math.atan2(v[3],v[5])).moved(v[0],v[1],v[2])}
  for(const [a,r] of [[.805,.033],[.955,.025]])m.put(F.OWN,facing(spin([[r,-.012],[r*.92,.004],[r*.6,.013],[0,.017]],n,'z'),a,1.14,-.022))
  m.put(F.OWN,sweep(steps(.73,1.02,fine?8:3).map(a=>at(a,1.027,-.02)),[[-.008,0,-1,0],[-.006,.008,-.3,.9],[.006,.008,.3,.9],[.008,0,1,0]],{caps:true}))
  return m
}
