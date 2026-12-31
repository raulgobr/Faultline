import {TAU} from './common.js'
import {Mesh,merge,sheet,sweep,strip,bar,round,lathe,pod,cut,box2,rounded,dense,steps,mix,vertex} from './automotive-mesh.js'
import {deck,recess} from './automotive-skin.js'

// Upright truck bodies: the tanker's cab, the fire engine's crew cab and the
// equipment body behind it. A shell is wrapped around a rounded plan and its
// openings are cut out in (distance along the outline from the front centre,
// height above the road).
const bodies={
  truck:{w:2.34,front:-4.66,back:-2.16,low:.7,high:2.98,corner:.36,rake:.17,
    screen:{to:1.16,y:[1.76,2.78]},windows:[[1.52,2.5,1.72,2.7]],doors:[[1.42,2.62]],sill:1.18,
    grille:[.62,1.06,1.52],lamp:[.72,1.12,1.06,1.22],arch:{z:[-3.37],y:.52,r:.6}},
  crew:{w:2.44,front:-5.02,back:-1.87,low:.62,high:2.98,corner:.3,rake:.1,
    screen:{to:1.2,y:[1.78,2.68]},windows:[[1.52,2.44,1.78,2.62],[2.76,3.66,1.78,2.62]],doors:[[1.42,2.56],[2.66,3.78]],
    sill:1.24,split:1.68,arch:{z:[-3.58],y:.545,r:.62}},
  // The army truck: flat, upright and high above the front axle.
  army:{w:2.42,front:-3.86,back:-1.94,low:.98,high:2.74,corner:.15,rake:.13,lean:.03,
    screen:{to:1.0,y:[1.86,2.56]},windows:[[1.44,2.3,1.84,2.5]],doors:[[1.36,2.46]],sill:1.3,
    grille:[.56,1.06,1.64],lamp:[.68,1,1.12,1.34],arch:{z:[-2.78],y:.56,r:.66}},
  gear:{w:2.43,front:-1.85,back:5.08,low:.72,high:2.64,corner:.07,rake:0,lean:0,arch:{z:[2.61,4.017],y:.545,r:.62}}
}
const BACK=.14

class Shell{
  constructor(spec){
    Object.assign(this,{lean:.055,...spec})
    const r=this.corner,half=this.w/2
    // Straight runs and quarter circles, measured from the front centre.
    this.runs=[half-r,r*TAU/4,this.back-this.front-r-BACK,BACK*TAU/4,half-BACK]
    this.length=this.runs.reduce((a,x)=>a+x,0)
  }
  // Where the side passes a point z along the chassis.
  side(z){
    return this.runs[0]+this.runs[1]+z-this.front-this.corner
  }
  columns(){
    const {runs,length}=this,a=runs[0]+runs[1],b=a+runs[2]
    return [...steps(0,runs[0],4),...steps(runs[0],a,6).slice(1),...steps(a,b,Math.ceil(runs[2]/.35)).slice(1),
      ...steps(b,b+runs[3],3).slice(1),length]
  }
  plan(a){
    const {w,corner:r,front,back,runs}=this,half=w/2,b=BACK
    if(a<runs[0])return [a,front,0,-1]
    a-=runs[0]
    if(a<runs[1]){const t=a/r;return [half-r+r*Math.sin(t),front+r-r*Math.cos(t),Math.sin(t),-Math.cos(t)]}
    a-=runs[1]
    if(a<runs[2])return [half,front+r+a,1,0]
    a-=runs[2]
    if(a<runs[3]){const t=a/b;return [half-b+b*Math.cos(t),back-b+b*Math.sin(t),Math.cos(t),Math.sin(t)]}
    return [half-b-(a-runs[3]),back,0,1]
  }
  // Upright below the glass, leaning in above it and tucked in at the sill.
  point=(a,y)=>{
    if(a<0){const p=this.point(-a,y);return [-p[0],p[1],p[2]]}
    const {low,high,rake}=this,[x,z,nx,nz]=this.plan(Math.min(a,this.length))
    const belt=low+(high-low)*.42,t=Math.max(0,(y-belt)/(high-belt)),sill=Math.max(0,1-(y-low)/.16)
    const lean=this.lean*t*t+.035*sill*sill
    return [x-nx*lean,y,z-nz*lean+rake*t*t*Math.max(0,-nz)]
  }
  on(a,y,lift=0){
    const f=this.point,d=.004,p=f(a,y),q=f(a+d,y),r=f(a-d,y),h=f(a,y+d),i=f(a,y-d)
    const u=[q[0]-r[0],q[1]-r[1],q[2]-r[2]],v=[h[0]-i[0],h[1]-i[1],h[2]-i[2]]
    const n=[v[1]*u[2]-v[2]*u[1],v[2]*u[0]-v[0]*u[2],v[0]*u[1]-v[1]*u[0]],l=Math.hypot(...n)||1
    const m=n.map(x=>x/l)
    return vertex(p.map((x,k)=>x+m[k]*lift),m)
  }
}

// Holds the paint while openings are cut out of it, and what fills them.
class Coachwork{
  constructor(spec){
    this.spec=spec
    this.shell=new Shell(spec)
    this.glass=[];this.dark=[];this.bright=[]
    this.paint=sheet(this.shell.columns(),steps(spec.low,spec.high,8),this.shell.point,
      {flip:true,ab:(a,y)=>[a,y],uv:(a,y,p)=>[p[2]*.2+.5,p[1]]})
  }
  take(outline){
    const [inside,rest]=cut(this.paint,outline)
    this.paint=rest
    return inside
  }
  along(points,section,{closed=true,step=.12,lift=0}={}){
    return sweep(dense(points,step,closed).map(([a,y])=>this.shell.on(a,y,lift)),section,{closed})
  }
  glaze(){
    // Each half of the windscreen is open towards its mirror image.
    const {screen,windows}=this.spec,{to,y:[y0,y1]}=screen
    const half=[[-.2,y0],...rounded([[-.4,y0],[to,y0],[to-.04,y1],[-.4,y1]],.07,3).slice(4,12),[-.2,y1]]
    this.glass.push(this.take(half).raised(-.012))
    this.dark.push(this.along(half,strip(.05,.003),{closed:false}))
    for(const window of windows){
      const hole=rounded(box2(...window),.07,3)
      this.glass.push(this.take(hole).raised(-.012))
      this.dark.push(this.along(hole,strip(.045,.003)))
    }
  }
  // A shut line is cut through the paint, with a dark strip behind it.
  slot([a,b],[c,d]){
    const l=Math.hypot(c-a,d-b),x=(c-a)/l*.0055,y=(d-b)/l*.0055
    this.take([[a+y,b-x],[c+y,d-x],[c-y,d+x],[a-y,b+x]])
    this.dark.push(this.along([[a,b],[c,d]],strip(.08,0),{closed:false,step:.2,lift:-.01}))
  }
  doors(){
    const {doors,sill,screen:{y:[y0,y1]}}=this.spec,top=y1+.14
    for(const [a0,a1] of doors){
      this.slot([a0,sill],[a0,top]);this.slot([a1,sill],[a1,top])
      this.slot([a0,sill],[a1,sill]);this.slot([a0,top],[a1,top])
      // Door handle on its dark pocket.
      const grip=steps(a1-.3,a1-.1,3).map(a=>this.shell.on(a,y0-.1,.006))
      this.dark.push(sweep(grip,strip(.07,-.002)))
      this.bright.push(sweep(grip,bar(.026,.014),{caps:true}))
    }
  }
  face(){
    const [x,b0,b1]=this.spec.grille,{shell}=this
    this.dark.push(recess(this.take(rounded(box2(-.4,x,b0,b1),.06,3)),.05))
    for(let i=1;i<6;i++)this.bright.push(sweep(steps(0,x-.03,3).map(a=>shell.on(a,mix(b0,b1,i/6),-.02)),bar(.02,.014)))
    this.dark.push(recess(this.take(rounded(box2(...this.spec.lamp),.03,2)),.04))
  }
  // Wheel openings with a rubber lip and a dark well. One arch may span the
  // two wheels of a tandem axle.
  arches(){
    const {arch:{z,y,r},low}=this.spec,{shell}=this,a0=shell.side(z[0]),a1=shell.side(z[z.length-1])
    const from=Math.asin((low-y)/r),right=steps(from,TAU/4,8).map(t=>[r*Math.cos(t),y+r*Math.sin(t)])
    const left=right.map(([x,h])=>[a0-x,h]).reverse(),arc=[...right.map(([x,h])=>[a1+x,h]),...left.slice(a0===a1?1:0)]
    const reach=right[0][0],foot=low-.2
    this.take([[a0-reach,foot],[a1+reach,foot],...arc])
    this.dark.push(sweep(arc.map(([a,h])=>shell.on(a,h,-.004)),bar(.05,.028)))
    const n=arc.length-1,rim=t=>{
      const i=Math.max(0,Math.min(n-1,Math.floor(t*n))),k=t*n-i
      return [0,1].map(j=>mix(arc[i][j],arc[i+1][j],k))
    }
    const well=(t,d)=>{const p=shell.point(...rim(t));return [p[0]-d*.42,p[1],p[2]]}
    const wall=(t,d)=>{const [a,h]=rim(t),p=shell.point(a,h);return [shell.w/2-.42,mix(h,low-.02,d),p[2]]}
    this.dark.push(sheet(steps(0,1,n),[0,1],well,{flip:true}),sheet(steps(0,1,n),[0,1],wall,{flip:true}))
  }
  // Wipers, and mirrors on two arms.
  furniture(){
    const {spec:{w,front,screen:{y:[y0,y1]}},shell}=this
    this.dark.push(sweep(steps(.1,.95,5).map(a=>shell.on(a,y0+.06+.05*Math.sin((a-.1)*3),.01)),bar(.016,.016),{caps:true}),
      sweep([shell.on(.55,y0-.04,.02),shell.on(.6,y0+.09,.03)],round(.011,5)))
    const [x,y,z]=[w/2+.2,(y0+y1)/2+.12,front+.3],arm=(h,end)=>sweep([[w/2-.02,h,z+.12],[x,end,z]].map(p=>vertex(p,[0,1,0])),round(.016,5))
    this.dark.push(pod([x,y,z],[.17,.5,.12],.4,10,4),arm(y1+.05,y1+.02),arm(y0+.02,y0+.12))
  }
  // The roof rolls into the walls. The floor closes the view from below.
  roof(){
    const {shell}=this,{high,low}=this.spec,columns=shell.columns()
    const rim=a=>{const p=shell.point(a,high);return [Math.max(0,p[0]),p[1],p[2]]}
    const brow=a=>{const p=rim(a),[,,nx,nz]=shell.plan(Math.min(a,shell.length));return [Math.max(0,p[0]-nx*.1),high+.09,p[2]-nz*.1]}
    const roll=sheet(columns,steps(0,1,3),(a,t)=>{
      const p=rim(a),q=brow(a),s=Math.sin(t*TAU/4),c=1-Math.cos(t*TAU/4)
      return [mix(p[0],q[0],c),mix(p[1],q[1],s),mix(p[2],q[2],c)]
    },{flip:true})
    this.dark.push(sheet(columns,[0,1],(a,t)=>{const p=shell.point(a,low);return [Math.max(0,p[0])*(1-t),low,p[2]]},{up:true}).reversed())
    return merge(roll,sheet(columns,steps(0,1,3),deck(brow,()=>high+.12),{up:true}))
  }
  finish(){
    const {spec}=this,roof=this.roof()
    if(spec.arch)this.arches()
    if(spec.screen){this.glaze();this.doors();this.furniture()}
    if(spec.grille)this.face()
    // Two-tone cabs change colour at one height.
    const [lower,upper]=spec.split?cut(this.paint,box2(-1,this.shell.length+1,spec.low-1,spec.split)):[new Mesh(),this.paint]
    const pieces={Skirt:lower,Cab:merge(upper,roof),Glass:merge(...this.glass),Trim:merge(...this.dark),Bright:merge(...this.bright)}
    return Object.entries(pieces).filter(([,mesh])=>mesh.v.length).map(([name,mesh])=>[name,mesh.both()])
  }
  // Where a head-lamp sits in its pocket on the right-hand side.
  lamp(){
    if(!this.spec.lamp)return null
    const [a0,a1,y0,y1]=this.spec.lamp,v=this.shell.on((a0+a1)/2,(y0+y1)/2,-.022)
    return {p:v.slice(0,3),s:[a1-a0-.05,y1-y0-.04,.03],yaw:-Math.asin(v[3])}
  }
}

// A pressure vessel with dished ends, and a stripe that follows its side.
function vessel(){
  const r=.5,ends=[[0,-.5],[.2,-.494],[.36,-.482],[.45,-.466],[.49,-.45],[r,-.43]]
  return lathe([...ends,...ends.map(([x,y])=>[x,-y]).reverse()],36)
}
const stripe=(from,to,n)=>{
  const right=lathe([[.504,-.5],[.504,.5]],n,{from:TAU*from,to:TAU*to})
  return merge(right,right.mirrored())
}
// A curved mudguard over a wheel of 1.02 m, centred on the axle.
function guard(){
  const path=steps(.26,Math.PI-.26,12).map(t=>vertex([0,.56*Math.sin(t),.56*Math.cos(t)],[0,Math.sin(t),Math.cos(t)]))
  const top=sweep(path,bar(.32,.018)),under=sweep(path.map(v=>vertex(v,[-v[3],-v[4],-v[5]])),bar(.32,.004))
  return merge(top,under)
}

let shapes=null
export function cabShapes(){
  if(shapes)return shapes
  shapes={}
  for(const [name,spec] of Object.entries(bodies)){
    const work=new Coachwork(spec),pieces=work.finish(),all=new Mesh()
    for(const [,mesh] of pieces)all.add(mesh)
    // Every piece shares one box, so a crash moves them as one.
    const box=all.bounds(),lamp=work.lamp()
    for(const [piece,mesh] of pieces)shapes[name+piece]={mesh:mesh.pack(box),box,lamp}
  }
  const unit={p:[0,0,0],s:[1,1,1]},band={p:[0,0,0],s:[1.02,1,1.02]}
  const curve=guard(),box=curve.bounds()
  return Object.assign(shapes,{
    vessel:{mesh:vessel().pack(unit),box:unit},
    // Angles count from the top of a tank that lies along the chassis.
    stripeWide:{mesh:stripe(.2285,.2686,3).pack(band),box:unit},
    stripeThin:{mesh:stripe(.275,.3,2).pack(band),box:unit},
    guard:{mesh:curve.pack(box),box}
  })
}
