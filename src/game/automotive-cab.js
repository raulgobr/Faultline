import {TAU} from './common.js'
import {Mesh,merge,sheet,sweep,strip,bar,round,lathe,pod,cut,rounded,dense,steps,mix,vertex} from './automotive-mesh.js'
import {deck,recess} from './automotive-skin.js'

// Forward-control cabs for the tanker and the fire engine. One upright shell
// is wrapped around a rounded plan. Its openings are cut out in (distance
// along the outline from the front centre, height above the road).
const cabs={
  truck:{w:2.34,front:-4.66,back:-2.16,low:.74,high:2.98,corner:.36,rake:.17,
    screen:{to:1.16,y:[1.76,2.78]},doors:[[1.52,2.5,1.72,2.7]],
    grille:[.62,1.02,1.5],lamp:[.7,1.08,.82,.98],lines:[[1.42,2.62]]},
  crew:{w:2.44,front:-5.02,back:-1.87,low:.62,high:2.98,corner:.3,rake:.1,
    screen:{to:1.2,y:[1.7,2.66]},doors:[[1.52,2.44,1.72,2.6],[2.72,3.66,1.72,2.6]],
    lines:[[1.42,2.56],[2.64,3.78]],split:1.62}
}

class Cab{
  constructor(spec){
    Object.assign(this,spec)
    const r=this.corner,b=.14,half=this.w/2
    // Straight runs and quarter circles, measured from the front centre.
    this.runs=[half-r,r*TAU/4,this.back-this.front-r-b,b*TAU/4,half-b]
    this.length=this.runs.reduce((a,x)=>a+x,0)
  }
  plan(a){
    const {w,corner:r,front,back,runs}=this,half=w/2,b=.14
    if(a<runs[0])return [a,front,0,-1]
    a-=runs[0]
    if(a<runs[1]){const t=a/r;return [half-r+r*Math.sin(t),front+r-r*Math.cos(t),Math.sin(t),-Math.cos(t)]}
    a-=runs[1]
    if(a<runs[2])return [half,front+r+a,1,0]
    a-=runs[2]
    if(a<runs[3]){const t=a/b;return [half-b+b*Math.cos(t),back-b+b*Math.sin(t),Math.cos(t),Math.sin(t)]}
    return [half-b-(a-runs[3]),back,0,1]
  }
  // Upright below the glass, leaning in above it, rolled over at the roof.
  point=(a,y)=>{
    if(a<0){const p=this.point(-a,y);return [-p[0],p[1],p[2]]}
    const {low,high,rake}=this,[x,z,nx,nz]=this.plan(Math.min(a,this.length))
    const belt=low+(high-low)*.42,t=Math.max(0,(y-belt)/(high-belt)),sill=Math.max(0,1-(y-low)/.16)
    const lean=.055*t*t+.035*sill*sill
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
const box4=(a0,a1,y0,y1)=>[[a0,y0],[a1,y0],[a1,y1],[a0,y1]]

function build(spec){
  const cab=new Cab(spec),{runs,length,low,high,w}=cab
  const along=[...steps(0,runs[0],4),...steps(runs[0],runs[0]+runs[1],6).slice(1),
    ...steps(runs[0]+runs[1],runs[0]+runs[1]+runs[2],7).slice(1),...steps(length-runs[4]-runs[3],length-runs[4],3).slice(1),length]
  let paint=sheet(along,steps(low,high,8),cab.point,{flip:true,ab:(a,y)=>[a,y],uv:(a,y,p)=>[p[2]*.2+.5,p[1]]})
  const glass=[],dark=[],bright=[]
  const take=outline=>{const [inside,rest]=cut(paint,outline);paint=rest;return inside}
  const edge=(outline,section,closed=true)=>sweep(dense(outline,.12,closed).map(([a,y])=>cab.on(a,y)),section,{closed})
  const {screen,doors}=spec
  // Each half of the windscreen is open towards its mirror image.
  const [y0,y1]=screen.y,half=[[-.2,y0],...rounded([[-.4,y0],[screen.to,y0],[screen.to-.04,y1],[-.4,y1]],.07,3).slice(4,12),[-.2,y1]]
  glass.push(take(half).raised(-.012))
  dark.push(edge(half,strip(.05,.003),false))
  for(const [a0,a1,b0,b1] of doors){
    const hole=rounded(box4(a0,a1,b0,b1),.07,3)
    glass.push(take(hole).raised(-.012))
    dark.push(edge(hole,strip(.045,.003)))
  }
  const slot=(from,to,width=.011)=>{
    const [a,b]=from,[c,d]=to,l=Math.hypot(c-a,d-b),x=(c-a)/l*width/2,y=(d-b)/l*width/2
    take([[a+y,b-x],[c+y,d-x],[c-y,d+x],[a-y,b+x]])
    dark.push(sweep(dense([from,to],.2,false).map(([s,h])=>cab.on(s,h,-.01)),strip(.08,0)))
  }
  for(const [a0,a1] of spec.lines){
    slot([a0,low+.1],[a0,y1+.16]);slot([a1,low+.1],[a1,y1+.16])
    slot([a0,low+.1],[a1,low+.1]);slot([a0,y1+.16],[a1,y1+.16])
    // Door handle on its dark pocket.
    const y=y0-.16,p=steps(a1-.3,a1-.1,3).map(a=>cab.on(a,y,.006))
    dark.push(sweep(p,strip(.07,-.002)))
    bright.push(sweep(p,bar(.026,.014),{caps:true}))
  }
  if(spec.grille){
    const [x,b0,b1]=spec.grille
    dark.push(recess(take(rounded(box4(-.4,x,b0,b1),.06,3)),.05))
    for(let i=1;i<6;i++)bright.push(sweep(steps(0,x-.03,3).map(a=>cab.on(a,mix(b0,b1,i/6),-.02)),bar(.02,.014)))
    const [c0,c1,h0,h1]=spec.lamp
    dark.push(recess(take(rounded(box4(c0,c1,h0,h1),.03,2)),.04))
  }
  // Wipers, and mirrors on arms.
  dark.push(sweep(steps(.1,.95,5).map(a=>cab.on(a,y0+.06+.05*Math.sin((a-.1)*3),.01)),bar(.016,.016),{caps:true}),
    sweep([cab.on(.55,y0-.04,.02),cab.on(.6,y0+.09,.03)],round(.011,5)))
  const mirror=[w/2+.2,(y0+y1)/2+.12,spec.front+.3]
  dark.push(pod(mirror,[.17,.5,.12],.4,10,4),sweep([[w/2-.02,y1+.05,spec.front+.42],[mirror[0],y1+.02,mirror[2]]].map(p=>vertex(p,[0,1,0])),round(.016,5)),
    sweep([[w/2-.01,y0+.02,spec.front+.42],[mirror[0],y0+.12,mirror[2]]].map(p=>vertex(p,[0,1,0])),round(.016,5)))
  // Roof, rolled into the walls, and the floor over the axle.
  const rim=a=>{const p=cab.point(a,high);return [Math.max(0,p[0]),p[1],p[2]]}
  const brow=a=>{const p=rim(a),[,,nx,nz]=cab.plan(Math.min(a,length));return [Math.max(0,p[0]-nx*.1),high+.09,p[2]-nz*.1]}
  const roll=sheet(along,steps(0,1,3),(a,t)=>{
    const p=rim(a),q=brow(a),s=Math.sin(t*TAU/4),c=1-Math.cos(t*TAU/4)
    return [mix(p[0],q[0],c),mix(p[1],q[1],s),mix(p[2],q[2],c)]
  },{flip:true})
  const top=sheet(along,steps(0,1,3),deck(brow,()=>high+.12),{up:true})
  const base=sheet(along,[0,1],(a,t)=>{const p=cab.point(a,low);return [Math.max(0,p[0])*(1-t),low,p[2]]},{up:true}).reversed()
  const made={Glass:merge(...glass).both(),Trim:merge(base,...dark).both(),Bright:merge(...bright).both()}
  // Two-tone cabs change colour at one height.
  const [lower,upper]=spec.split?cut(paint,box4(-1,length+1,low-1,spec.split)):[new Mesh(),paint]
  if(spec.split)made.Skirt=lower.both()
  return {...made,Cab:merge(upper,roll,top).both()}
}

// A pressure vessel with dished ends, and the bands and stripes that follow it.
function tank(){
  const r=.5,ends=[[0,-.5],[.2,-.494],[.36,-.482],[.45,-.466],[.49,-.45],[r,-.43]]
  return lathe([...ends,...ends.map(([x,y])=>[x,-y]).reverse()],36)
}
const band=(from,to,lift,n)=>lathe([[.5+lift,-.5],[.5+lift,.5]],n,{from,to})

let shapes=null
export function cabShapes(){
  if(shapes)return shapes
  shapes={}
  for(const [name,spec] of Object.entries(cabs)){
    const made=build(spec),all=new Mesh()
    for(const mesh of Object.values(made))all.add(mesh)
    // Every piece shares one box, so a crash moves them as one.
    const box=all.bounds()
    for(const [piece,mesh] of Object.entries(made))shapes[name+piece]={mesh:mesh.pack(box),box}
  }
  const unit={p:[0,0,0],s:[1,1,1]}
  shapes.vessel={mesh:tank().pack(unit),box:unit}
  // Side stripes, a quarter turn from the top of a lying tank.
  const right=band(TAU*.2285,TAU*.2686,.004,3),high=band(TAU*.275,TAU*.3,.004,2)
  shapes.stripeWide={mesh:merge(right,right.mirrored()).pack({p:[0,0,0],s:[1.02,1,1.02]}),box:unit}
  shapes.stripeThin={mesh:merge(high,high.mirrored()).pack({p:[0,0,0],s:[1.02,1,1.02]}),box:unit}
  return shapes
}
