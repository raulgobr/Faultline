import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,sheet,sweep,strip,bar,round,pod,cut,box2,rounded,dense,steps,mix,vertex} from '../../src/game/automotive-mesh.js'
import {deck,recess} from '../../src/game/automotive-skin.js'
import {Model,cube,tube,can,bolt,spin,plate,soft,run,beam,coil,aim} from './trucks-bits.mjs'
import {write,decal,box} from './trucks-letters.mjs'

const TAU=Math.PI*2,BACK=.14
// The outline of the plain cab in automotive-cab.js. The close-up has to lie on
// the same skin, or the truck would grow as somebody walks up to it.
const SPEC={w:2.34,front:-4.66,back:-2.16,low:.7,high:2.98,corner:.36,rake:.17,lean:.055}
const DOOR=[1.42,2.62,1.18,2.9,.09],PANE=[1.52,2.5,1.72,2.7,.075],SCREEN=[1.16,1.76,2.78]
const HOOD=[-1,.672,.98,1.68,.05],GRILLE=[-.4,.62,1.06,1.52,.06],LAMP=[.7,1.13,1,1.24,.035]
const WELL=[1.4,1.685,.73,1.12,.03],LOCKER=[2.74,3.3,1.24,1.66,.04]
const ARCH={z:-3.37,y:.52,r:.6}

class Skin{
  constructor(spec){
    Object.assign(this,spec)
    const r=this.corner,half=this.w/2
    this.runs=[half-r,r*TAU/4,this.back-this.front-r-BACK,BACK*TAU/4,half-BACK]
    this.length=this.runs.reduce((a,x)=>a+x,0)
  }
  side(z){return this.runs[0]+this.runs[1]+z-this.front-this.corner}
  columns(){
    const {runs,length}=this,a=runs[0]+runs[1],b=a+runs[2]
    return [...steps(0,runs[0],5),...steps(runs[0],a,12).slice(1),...steps(a,b,8).slice(1),...steps(b,b+runs[3],5).slice(1),
      ...steps(b+runs[3],length,3).slice(1)]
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
    return vertex(p.map((x,k)=>x+m[k]*lift),m,a,y)
  }
}
const frame=([a0,a1,b0,b1,r],d=0)=>rounded(box2(a0+d,a1-d,b0+d,b1-d),Math.max(.004,r-d),3)
// The rounded edges of two panels that meet at a gap.
const OUTER=[[.007,.0008,0,1],[.001,-.0018,-.7,.7],[0,-.014,-1,0]]
const INNER=OUTER.map(([x,y,nx,ny])=>[-x,y,-nx,ny]).reverse()

// One slot in the heat shield of the exhaust, at the angle t round the pipe.
function slot([x,y,z],t){
  const mesh=new Mesh(),n=[Math.sin(t),0,Math.cos(t)],r=.0782
  const at=(a,b)=>vertex([x+n[0]*r+n[2]*a,y+b,z+n[2]*r-n[0]*a],n)
  mesh.quad(at(-.009,-.017),at(.009,-.017),at(.009,.017),at(-.009,.017))
  return mesh
}
export class Cab{
  constructor(){
    this.shell=new Skin(SPEC)
    this.half=new Model()
    this.whole=new Model()
    this.glass=new Mesh()
    this.paint=sheet(this.shell.columns(),steps(SPEC.low,SPEC.high,12),this.shell.point,{flip:true,ab:(a,y)=>[a,y],uv:a=>[a,0]})
      .map(v=>{v[7]=v[1]})
  }
  take(outline){
    const [inside,rest]=cut(this.paint,outline)
    this.paint=rest
    return inside
  }
  // Strips along a line on the skin. Only the half with x above nought is kept.
  along(points,section,{closed=true,step=.12,lift=0}={}){
    const path=dense(points,step,closed),open=!closed||path.some(p=>p[0]<0)
    if(!open)return sweep(path.map(([a,y])=>this.shell.on(a,y,lift)),section,{closed:true})
    const from=closed?path.findIndex((p,i)=>p[0]<0&&path[(i+1)%path.length][0]>=0)+1:0
    const list=closed?[...path.slice(from),...path.slice(0,from)].filter(p=>p[0]>=0):path
    if(closed){list.unshift([0,list[0][1]]);list.push([0,list.at(-1)[1]])}
    return sweep(list.map(([a,y])=>this.shell.on(a,y,lift)),section)
  }
  // A door or flap: its own sheet with a dark gap all round.
  panel(spec,gap=.009){
    const whole=this.take(frame(spec)),[sheet_]=cut(whole,frame(spec,gap)),{half}=this
    half.put(F.OWN,this.along(frame(spec),OUTER),this.along(frame(spec,gap),INNER))
    half.put(F.GAP,this.along(frame(spec,gap/2),strip(gap+.004,0),{lift:-.0125}))
    return sheet_
  }
  pane(from,spec){
    const [inside,rest]=cut(from,frame(spec))
    this.glass.add(inside.raised(-.01))
    return rest
  }
  build(){
    this.front()
    this.sides()
    this.doorWork()
    this.arch()
    this.rear()
    this.roof()
    this.visor()
    this.mirrors()
    this.wipers()
    this.letters()
    this.half.put(F.OWN,this.paint)
    for(const [finish,mesh] of this.half.meshes)this.whole.pair(finish,mesh)
    return {body:this.whole,glass:this.glass.both()}
  }
  front(){
    const {half,whole,shell}=this,[to,y0,y1]=SCREEN
    const screen=[[-.2,y0],...rounded([[-.4,y0],[to,y0],[to-.04,y1],[-.4,y1]],.07,3).slice(4,12),[-.2,y1]]
    this.glass.add(this.take(screen).raised(-.01))
    const rim=screen.map(([a,y])=>[Math.max(0,a),y])
    // Rubber around the pane, and the black print on its edge.
    half.put(F.RUBBER,this.along(rim,[[.022,.002,0,1],[.016,.009,.3,.95],[.004,.009,-.3,.95],[-.004,-.008,-.9,.4]],{closed:false}))
    half.put(F.GLOSS_BLACK,this.along(rim,[[.0,-.007,0,1],[-.045,-.0075,0,1]],{closed:false}))
    // The flap over the oil and water fillers, with the grille in it.
    let hood=this.panel(HOOD)
    const [hole,rest]=cut(hood,frame(GRILLE))
    hood=rest
    half.put(F.GAP,recess(hole,.085))
    half.put(F.CHROME,this.along(frame(GRILLE),[[.012,.0015,-.6,.8],[.004,.013,0,1],[-.010,.011,-.5,.86],[-.013,-.02,-1,0]]))
    for(let i=0;i<=7;i++){
      const y=mix(GRILLE[2],GRILLE[3],(i+.5)/8),path=steps(0,GRILLE[1]-.012,5).map(a=>shell.on(a,y,-.03))
      half.put(i%2?F.GLOSS_BLACK:F.ALUMINIUM,sweep(path,[[-.019,-.012,-.6,.2],[-.021,.004,-.8,.6],[-.006,.021,.2,1],[.012,.004,.8,.6],[.014,-.01,.9,-.1]]))
    }
    for(let i=0;i<9;i++)half.put(F.DARK_STEEL,sweep([GRILLE[2]+.01,GRILLE[3]-.01].map(y=>shell.on(.035+i*.068,y,-.062)),bar(.006,.01)))
    // Badge: a ring around a wave, on its own dark plate.
    const badge=shell.on(0,1.6,.004)
    whole.put(F.CHROME,spin([[.058,0],[.058,.008],[.05,.014],[.044,.008],[.044,.004]],20,'Z',badge))
    whole.put(F.GLOSS_BLACK,can(badge,'Z',.045,.005,20))
    whole.put(F.CHROME,decal([[-.03,-.008],[-.01,.014],[.012,-.006],[.032,.016]].map(([x,y],i,l)=>i?[[l[i-1][0],l[i-1][1]-.007],[l[i-1][0],l[i-1][1]+.007],[x,y+.007],[x,y-.007]]:null).filter(Boolean),
      (u,v)=>({p:[badge[0]-u,badge[1]+v,badge[2]-.0065],n:[0,0,-1]})))
    for(const x of [.52,.93])half.put(F.CHROME,bolt(shell.on(x,1.64,.001),'Z',.011,.005))
    // Lower edge: a strip of ribbed plastic above the bumper.
    half.put(F.PLASTIC,this.along([[0,.93],[1.36,.93]],bar(.035,.016),{closed:false}),this.along([[0,.755],[1.34,.755]],bar(.07,.012),{closed:false}))
    half.put(F.OWN,hood)
    this.lamp()
  }
  lamp(){
    const {half,shell}=this,[a0,a1,y0,y1]=LAMP,on=(a,y,d)=>shell.on(a,y,d)
    half.put(F.GLOSS_BLACK,recess(this.take(frame(LAMP)),.075))
    half.put(F.GLOSS_BLACK,this.along(frame(LAMP),[[.010,.001,.2,1],[.001,.009,0,1],[-.008,.003,-.8,.5],[-.01,-.02,-1,0]]))
    const facing=(mesh,a,y,d)=>{
      const v=on(a,y,d),yaw=Math.atan2(v[3],v[5])
      return mesh.turned(1,yaw).moved(v[0],v[1],v[2])
    }
    // Two bowls with a lens in the middle of the first, then the indicator.
    const y=(y0+y1)/2+.02
    for(const [a,r] of [[a0+.105,.078],[a0+.255,.062]]){
      half.put(F.REFLECTOR,facing(aim(sheetBowl(r),'z'),a,y,-.02))
      half.put(F.CHROME,facing(spin([[r+.006,-.004],[r+.007,.006],[r-.002,.008],[r-.004,0]],22,'z'),a,y,-.016))
      half.put(F.DARK_STEEL,facing(spin([[r*.5,-.03],[r*.52,.002],[r*.44,.006],[r*.4,-.004]],16,'z'),a,y,-.022))
    }
    const slot=[a1-.095,a1-.018,y0+.03,y1-.03,.014]
    half.put(F.AMBER_LENS,cut(sheet(steps(a0,a1,10),steps(y0,y1,2),(a,b)=>on(a,b,-.018).slice(0,3),{flip:true,ab:(a,b)=>[a,b]}),frame(slot))[0])
    for(let i=0;i<4;i++)half.put(F.GLOSS_BLACK,sweep([a0+.02,a0+.17,a1-.11].map(a=>on(a,y0+.016+i*.0,-.035+i*.012)),bar(.012,.004)))
    half.put(F.CLEAR,sheet(steps(a0+.006,a1-.006,7),steps(y0+.006,y1-.006,2),(a,b)=>on(a,b,-.003).slice(0,3),{flip:true}))
  }
  sides(){
    const {half,shell}=this
    let door=this.panel(DOOR,.0105)
    door=this.pane(door,PANE)
    const rubber=[[.024,.002,0,1],[.018,.010,.3,.95],[.004,.010,-.3,.95],[-.004,-.008,-.9,.4]]
    half.put(F.RUBBER,this.along(frame(PANE),rubber))
    half.put(F.GLOSS_BLACK,this.along(frame(PANE),[[0,-.007,0,1],[-.03,-.0075,0,1]]))
    // Quarter light, and the wiper seal along the foot of the pane.
    half.put(F.RUBBER,sweep([PANE[2],PANE[3]].map(y=>shell.on(PANE[0]+.24,y,-.009)),bar(.026,.012)))
    half.put(F.CHROME,this.along([[PANE[0]+.02,PANE[2]-.012],[PANE[1]-.02,PANE[2]-.012]],bar(.012,.012),{closed:false}))
    // A pressed line stiffens the door, and a second one the sleeper behind it.
    for(const [from,to] of [[DOOR[0]+.05,DOOR[1]-.05],[DOOR[1]+.06,3.36]])for(const y of [1.665])
      half.put(F.OWN,this.along([[from,y],[to,y]],[[-.02,.0005,-.1,1],[-.008,.008,-.5,.85],[.006,.008,.5,.85],[.014,.0005,.2,1]],{closed:false}))
    half.put(F.OWN,door)
    const locker=this.panel(LOCKER)
    half.put(F.OWN,locker)
    const lock=shell.on(3.02,1.6,.001)
    half.put(F.GLOSS_BLACK,plate(soft(.1,.05,.018),.006).turned(1,Math.PI/2).moved(lock[0],lock[1],lock[2]))
    half.put(F.CHROME,can([lock[0]+.006,lock[1],lock[2]],'x',.011,.004,10))
    // Louvres behind the sleeping berth.
    for(let i=0;i<6;i++)half.put(F.PLASTIC,sweep([2.86,3.2].map(a=>shell.on(a,2.42+i*.04,.0)),[[-.015,.001,-.4,.9],[-.004,.014,-.2,1],[.009,.002,1,.1]]))
    half.put(F.GAP,this.along(frame([2.84,3.22,2.39,2.66,.02]),strip(.012,.001)))
    // Round the back of the cab runs a rubber lipped vane towards the load.
    const vane=(x,d)=>steps(1.2,2.86,6).map(y=>vertex([shell.point(3.2,y)[0]+x,y,d],[1,0,0]))
    half.put(F.OWN,run(vane(-.004,-2.175).map(v=>v.slice(0,3)),beam(.19,.018),[1,0,0]))
    half.put(F.RUBBER,run(vane(.0,-2.062).map(v=>v.slice(0,3)),beam(.045,.01),[1,0,0]))
    const lampAt=shell.on(3.05,1.12,.002)
    half.put(F.PLASTIC,cube([lampAt[0]+.004,lampAt[1],lampAt[2]],[.012,.05,.13],'X'))
    half.put(F.AMBER_LENS,cube([lampAt[0]+.012,lampAt[1],lampAt[2]],[.008,.034,.11],'X'))
  }
  doorWork(){
    const {half,shell}=this
    // Handle in its cup.
    const cup=[2.24,2.5,1.545,1.635,.03]
    const paint=this.half.meshes.get(F.OWN),[hole,rest]=cut(new Mesh(paint.v),frame(cup))
    this.half.meshes.set(F.OWN,rest)
    half.put(F.PLASTIC,recess(hole,.035))
    const grip=steps(2.27,2.47,4).map((a,i)=>shell.on(a,1.592,[.004,.016,.018,.016,.004][i]))
    half.put(F.CHROME,sweep(grip,[[-.017,-.003,-.9,.1],[-.013,.009,-.4,.9],[.013,.009,.4,.9],[.017,-.003,.9,.1]],{caps:true}))
    half.put(F.CHROME,can(shell.on(2.555,1.59,0),'x',.013,.005,12))
    for(const y of [1.34,2.98-.36]){
      const h=shell.on(DOOR[0]-.004,y,.012)
      half.put(F.OWN,can([h[0],h[1]-.055,h[2]],'y',.016,.11,8))
      for(const d of [-.03,.03])half.put(F.OWN,sweep([DOOR[0]-.005,DOOR[0]+.07].map(a=>shell.on(a,y+d,.001)),bar(.03,.009),{caps:true}))
    }
    // Rails to climb up by, on both sides of the door.
    for(const [a,lo,hi] of [[1.315,1.22,2.5],[2.685,1.22,2.2]]){
      const at=(y,d)=>shell.on(a,y,d).slice(0,3)
      half.put(F.CHROME,tube([at(lo,0),at(lo+.01,.062),at((lo+hi)/2,.064),at(hi-.01,.062),at(hi,0)],.0135,{bend:.05,n:8,caps:false}))
      for(const y of [lo,hi])half.put(F.RUBBER,can(at(y,0),'x',.026,.008,10))
    }
    // The way up: a well in front of the wheel with two treads.
    const [a0,a1,y0,y1]=WELL
    half.put(F.PLASTIC,recess(this.take(frame(WELL)),.2))
    half.put(F.RUBBER,this.along(frame(WELL),[[.016,.001,0,1],[.004,.009,.2,1],[-.004,-.008,-1,0]]))
    const z0=shell.point(a0,.9)[2],z1=shell.point(a1,.9)[2],x=SPEC.w/2
    for(const y of [y0+.012,y0+.205]){
      half.put(F.ALUMINIUM,cube([x-.09,y,(z0+z1)/2],[.17,.022,z1-z0-.01]))
      for(let i=0;i<3;i++)for(let j=0;j<5;j++)half.put(F.ALUMINIUM,cube([x-.03-i*.05,y+.0135,mix(z0,z1,(j+.8)/5.6)],[.03,.006,.012],'Y'))
    }
    // A third tread hangs below on straps.
    half.put(F.ALUMINIUM,cube([x-.06,.46,(z0+z1)/2],[.16,.028,z1-z0+.03]))
    for(let j=0;j<6;j++)half.put(F.GAP,cube([x-.06,.475,mix(z0,z1,(j+.5)/6)],[.12,.002,.018],'Y'))
    for(const z of [z0+.02,z1-.02])half.put(F.DARK_STEEL,cube([x-.09,.59,z],[.05,.26,.012]))
  }
  // Wheel opening with a flare, and a liner with drainage ribs behind it.
  arch(){
    const {shell,half}=this,{z,y,r}=ARCH,a0=shell.side(z),low=SPEC.low
    const from=Math.asin((low-y)/r),right=steps(from,TAU/4,14).map(t=>[r*Math.cos(t),y+r*Math.sin(t)])
    const arc=[...right.map(([x,h])=>[a0+x,h]),...right.map(([x,h])=>[a0-x,h]).reverse().slice(1)],reach=right[0][0],foot=low-.2
    this.take([[a0-reach,foot],[a0+reach,foot],...arc])
    const line=arc.map(([a,h])=>shell.on(a,h,-.002))
    half.put(F.PLASTIC,sweep(line,[[-.07,.001,-.4,.9],[-.064,.02,-.5,.9],[-.012,.034,.1,1],[.012,.024,.9,.4],[.012,-.03,1,0]]))
    for(let i=2;i<arc.length;i+=6){const [a,h]=arc[i],d=1.075,p=shell.on(a0+(a-a0)*d,y+(h-y)*d,.012);half.put(F.DARK_STEEL,can(p,'x',.009,.006,6))}
    const n=arc.length-1,rim=t=>{const i=Math.max(0,Math.min(n-1,Math.floor(t*n))),k=t*n-i;return [0,1].map(j=>mix(arc[i][j],arc[i+1][j],k))}
    const well=(t,d)=>{const p=shell.point(...rim(t)),rib=.012*(Math.round(d*8)%2);return [p[0]-d*.46,p[1]+rib,p[2]]}
    const wall=(t,d)=>{const [a,h]=rim(t),p=shell.point(a,h);return [shell.w/2-.46,mix(h,low-.02,d),p[2]]}
    half.put(F.PLASTIC,sheet(steps(0,1,n),steps(0,1,8),well,{flip:true}),sheet(steps(0,1,n),[0,1],wall,{flip:true}))
  }
  rear(){
    const {half,whole,shell}=this,z=SPEC.back+.002
    for(let i=0;i<4;i++)half.put(F.OWN,run([[.12+i*.24,1.05,z],[.12+i*.24,2.8,z]],[[-.045,0,-.5,.8],[-.028,.014,-.2,1],[.028,.014,.2,1],[.045,0,.5,.8]],[0,0,1],{}))
    half.put(F.PLASTIC,cube([.86,1.02,z+.04],[.36,.26,.08],'Z'))
    // Air and light lines hang in coils between the cab and the frame.
    for(const [x,finish] of [[-.5,F.RED],[-.32,F.YELLOW],[-.14,F.BLACK]]){
      whole.put(finish,coil([x,1.5,z+.115],'y',.055,.5,8,.0095,{n:4,around:8}))
      whole.put(finish,tube([[x+.055,1.75,z+.115],[x+.05,1.9,z+.1],[x,1.96,z+.02]],.0095,{n:5,bend:.08}),
        tube([[x+.055,1.25,z+.115],[x+.05,1.1,z+.1],[x,1.02,z+.06]],.0095,{n:5,bend:.08}))
      whole.put(F.BRASS,can([x,1.96,z],'z',.022,.03,8))
    }
    whole.put(F.STEEL,cube([-.32,1.98,z+.006],[.62,.12,.012],'Z'))
    // Exhaust stack with its shield on the right, ribbed intake on the left.
    const ex=.93,at=-2.045
    whole.put(F.DARK_STEEL,can([ex,.72,at],'y',.062,.62,14))
    whole.put(F.STEEL,can([ex,1.34,at],'y',.05,1.5,16),tube([[ex,2.8,at],[ex,3.04,at],[ex,3.17,at+.1]],.05,{n:14,bend:.1,caps:false}))
    whole.put(F.GAP,tube([[ex,3.05,at+.02],[ex,3.17,at+.098]],.044,{n:12}))
    whole.put(F.CHROME,spin([[.072,0],[.075,0],[.075,1.1],[.072,1.1]],18,'y',[ex,1.5,at]))
    for(let i=0;i<15;i++)for(const t of [.35,1.15,1.95,2.75])whole.put(F.GAP,slot([ex,1.56+i*.07,at],t))
    for(const y of [1.42,2.72])whole.put(F.STEEL,spin([[.052,0],[.082,.002],[.082,.04],[.052,.042]],16,'y',[ex,y,at]),cube([ex,y+.02,at-.09],[.05,.04,.06]))
    whole.put(F.PLASTIC,cube([-.93,2.05,at],[.26,1.9,.12]))
    for(let i=0;i<18;i++)whole.put(F.PLASTIC,cube([-.93,1.2+i*.05,at+.064],[.25,.022,.014],'Z'))
    whole.put(F.PLASTIC,cube([-.93,3.06,at-.01],[.3,.2,.17]))
    for(let i=0;i<5;i++)whole.put(F.GAP,cube([-.93,2.99+i*.035,at+.076],[.26,.016,.004],'Z'))
  }
  roof(){
    const {shell,half,whole}=this,{high,low}=SPEC,columns=shell.columns()
    const rim=a=>{const p=shell.point(a,high);return [Math.max(0,p[0]),p[1],p[2]]}
    const brow=a=>{const p=rim(a),[,,nx,nz]=shell.plan(Math.min(a,shell.length));return [Math.max(0,p[0]-nx*.1),high+.09,p[2]-nz*.1]}
    half.put(F.OWN,sheet(columns,steps(0,1,5),(a,t)=>{
      const p=rim(a),q=brow(a),s=Math.sin(t*TAU/4),c=1-Math.cos(t*TAU/4)
      return [mix(p[0],q[0],c),mix(p[1],q[1],s),mix(p[2],q[2],c)]
    },{flip:true}),sheet(columns,steps(0,1,4),deck(brow,()=>high+.12),{up:true}))
    half.put(F.DARK_STEEL,sheet(columns,[0,1],(a,t)=>{const p=shell.point(a,low);return [Math.max(0,p[0])*(1-t),low,p[2]]},{up:true}).reversed())
    // Rain gutter, hatch, two trumpets, aerials and a beacon.
    half.put(F.OWN,this.along([[1.2,2.955],[3.55,2.955]],[[-.004,0,-1,0],[-.002,.024,-.4,.9],[.008,.026,.4,.9],[.012,.008,1,.1]],{closed:false}))
    const top=3.095
    whole.put(F.RUBBER,cube([.42,top+.01,-3.62],[.56,.03,.56],'Y'))
    whole.put(F.OWN,pod([.42,top+.03,-3.62],[.54,.07,.54],.18,20,6))
    whole.put(F.PLASTIC,cube([.42,top+.05,-3.33],[.12,.035,.03]))
    for(const [x,long] of [[-.62,.62],[-.46,.5]]){
      const z=-3.75,y=top+.075
      whole.put(F.CHROME,spin([[.018,0],[.02,long*.5],[.03,long*.78],[.052,long*.93],[.078,long],[.08,long+.006],[.074,long+.004],[.045,long*.92],[.02,long*.75],[0,long*.7]],16,'Z',[x,y,z+.18]))
      whole.put(F.CHROME,can([x,y,z+.18],'z',.036,.05,12),cube([x,y-.045,z-.02],[.026,.06,.05]),cube([x,y-.045,z+.17],[.026,.06,.05]))
    }
    for(const [x,z,tall,lean] of [[.93,-4.0,.62,.12],[-.93,-3.9,.9,.2]]){
      whole.put(F.RUBBER,spin([[.028,0],[.022,.02],[.009,.045],[.007,.07]],10,'y',[x,top-.04,z]))
      whole.put(F.BLACK,tube([[x,top,z],[x,top+tall*.5,z+lean*.3],[x,top+tall,z+lean]],.0035,{n:5}))
    }
    whole.put(F.PLASTIC,can([-.72,top-.02,-2.42],'y',.075,.05,16))
    whole.put(F.AMBER_LENS,spin([[.062,0],[.062,.085],[.05,.105],[0,.112]],16,'y',[-.72,top+.03,-2.42]))
    // Seats of the five lamps over the windscreen.
    for(const x of [0,.36,.72])half.put(F.PLASTIC,pod([x,3.074,-4.315],[.17,.05,.12],.4,12,4))
  }
  // A shade over the windscreen on three stays.
  visor(){
    const {shell,half}=this,edge=1.13,at=(a,t)=>{
      const p=shell.on(a,2.835,.012),[,,nx,nz]=shell.plan(a),out=(.05+.2*t)*(1-.45*Math.max(0,(a-.8)/.33)**2)
      return [p[0]+nx*out,p[1]-.11*t*t-.03*t,p[2]+nz*out]
    }
    const cols=steps(0,edge,12)
    half.put(F.OWN,sheet(cols,steps(0,1,4),at,{up:true}))
    half.put(F.GLOSS_BLACK,sheet(cols,steps(0,1,4),(a,t)=>{const p=at(a,t);return [p[0],p[1]-.014,p[2]]},{up:true}).reversed())
    half.put(F.OWN,tube(cols.map(a=>{const p=at(a,1);return [p[0],p[1]-.007,p[2]]}),.0085,{n:6}))
    for(const a of [.0,.55,1.02]){
      const p=at(a,.55),q=shell.on(a,2.79,0)
      half.put(F.STEEL,tube([[p[0],p[1]-.016,p[2]],[q[0],q[1],q[2]]],.008,{n:6}))
    }
  }
  mirrors(){
    const {half,whole,shell}=this,x=1.375,z=-4.37
    // Main glass, wide-angle glass below, one bent tube that carries both.
    const shellOf=(y,h,w=.2)=>{
      half.put(F.PLASTIC,pod([x,y,z],[w+.02,h,.12],.32,18,8))
      half.put(F.GLOSS_BLACK,plate(soft(w-.004,h-.03,.03),.004).moved(x,y,z+.055))
      half.put(F.CHROME,plate(soft(w-.03,h-.055,.025),.003).moved(x,y,z+.058))
    }
    shellOf(2.5,.46);shellOf(2.12,.24)
    const root=y=>shell.on(1.3,y,0).slice(0,3)
    half.put(F.DARK_STEEL,tube([root(2.86),[x-.03,2.84,z-.05],[x-.02,2.4,z-.07],[x-.03,1.93,z-.05],root(1.9)],.0145,{bend:.07,n:8,caps:false}))
    for(const y of [2.86,1.9])half.put(F.PLASTIC,pod(root(y),[.06,.1,.09],.4,10,4))
    for(const y of [2.62,2.38,2.12])half.put(F.DARK_STEEL,cube([x-.02,y,z-.055],[.05,.035,.04]))
    // Kerb mirror over the right-hand door, front mirror at that corner.
    whole.put(F.PLASTIC,pod([1.36,2.84,-3.7],[.3,.1,.2],.4,14,6))
    whole.put(F.CHROME,plate(soft(.26,.15,.03),.002).turned(0,Math.PI/2).moved(1.36,2.788,-3.7))
    whole.put(F.DARK_STEEL,tube([[1.12,2.9,-3.7],[1.36,2.9,-3.7]],.013,{n:7}))
    whole.put(F.PLASTIC,pod([.98,2.66,-4.93],[.24,.17,.09],.4,14,6))
    whole.put(F.CHROME,plate(soft(.2,.13,.03),.002).moved(.98,2.66,-4.885))
    whole.put(F.DARK_STEEL,tube([[.98,2.74,-4.93],[.98,2.88,-4.86],[.96,2.92,-4.5]],.012,{bend:.06,n:7}))
  }
  wipers(){
    const {whole,shell}=this
    for(const a of [-.86,-.06,.7]){
      const base=shell.on(a,1.7,.012),tip=shell.on(a+.34,1.86,.028)
      whole.put(F.PLASTIC,pod(base,[.06,.05,.05],.6,10,4))
      whole.put(F.DARK_STEEL,run([base.slice(0,3),shell.on(a+.12,1.752,.04).slice(0,3),tip.slice(0,3)],[[-.011,0,-.9,.3],[-.007,.008,-.3,.9],[.007,.008,.3,.9],[.011,0,.9,.3]],base.slice(3,6)))
      const blade=steps(-.36,.36,6).map(t=>shell.on(Math.max(-1.1,Math.min(1.1,a+.34+t)),1.86+t*.13,.012))
      whole.put(F.RUBBER,sweep(blade,[[-.007,-.01,-1,.2],[-.005,.007,-.6,.8],[.005,.007,.6,.8],[.007,-.01,1,.2]],{caps:true}))
      whole.put(F.BLACK,sweep(blade.slice(1,6).map(v=>vertex([0,1,2].map(k=>v[k]+v[3+k]*.008),[v[3],v[4],v[5]])),bar(.012,.007),{caps:true}))
    }
    for(const a of [-.45,.33])whole.put(F.PLASTIC,pod(shell.on(a,1.715,.006),[.04,.02,.03],.6,8,3))
  }
  letters(){
    const {whole,shell}=this
    for(const s of [-1,1]){
      const at=(a0,y0,lift)=>(u,v)=>{const p=shell.on(s*a0-u,y0+v,lift);return {p:p.slice(0,3),n:p.slice(3,6)}}
      whole.put(F.CREAM,decal([box(.98,.25)],at(2.02,1.395,.0025)))
      whole.put(F.BLACK,decal([box(.95,.006,0,.108),box(.95,.006,0,-.108)],at(2.02,1.395,.0045)),
        decal(write('BREAKWATER',.075,{weight:1.1}),at(2.02,1.442,.0045)),decal(write('HAULAGE CO.',.043),at(2.02,1.368,.0045)),
        decal(write('MAX 26 T   REG 4408-K',.021,{weight:.9}),at(2.02,1.313,.0045)))
    }
    const front=(u,v)=>{const p=shell.on(-u,1.6+v,.004);return {p:p.slice(0,3),n:p.slice(3,6)}}
    for(const [text,side] of [['TOR',-1],['VAL',1]])whole.put(F.CHROME,decal(write(text,.05,{weight:1.15,space:3.4}).map(q=>q.map(([x,y])=>[x+side*.24,y])),front))
  }
}
// A mirrored bowl, open towards +y.
function sheetBowl(r){
  const profile=steps(0,1,6).map(t=>[r*Math.sin(t*1.35)/Math.sin(1.35),-.05*Math.cos(t*Math.PI/2)-.002])
  return spin(profile,20,'y',[0,0,0]).map(v=>{if(v[4]<0){v[3]*=-1;v[4]*=-1;v[5]*=-1}})
}
