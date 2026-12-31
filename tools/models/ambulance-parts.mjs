import {Mesh,cut,box2,unit,vertex} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {bar,bend,border,box,circle,disc,dome,gather,place,plate,rect,rivet,row,tubeMesh,turn,well} from './kit.mjs'

// Pieces that the ambulance, its gear and the patrol car share. Everything is
// drawn on a wall: x along it, y up, z out of it, in metres.

// ---- Areas on a wall: [x0,x1,y0,y1]
export const grow=([a,b,c,d],by)=>[a-by,b+by,c-by,d+by]
export const outline=([a,b,c,d],r=0,n=3)=>rect(b-a,d-c,r,n,(a+b)/2,(c+d)/2)
export const middle=([a,b,c,d])=>[(a+b)/2,(c+d)/2]
export const at=(parts,x,y,z=0,more={})=>place(parts,{at:[x,y,z],...more})

// A quarter round between two directions along a line, and the ball where
// three of them meet.
export function edge(a,b,from,to,r,n=6){
  const mesh=new Mesh(),ring=i=>{
    const t=i/n*Math.PI/2,out=[0,1,2].map(k=>from[k]*Math.cos(t)+to[k]*Math.sin(t))
    return [a,b].map((p,k)=>vertex(p.map((x,j)=>x+out[j]*r),out,k,i/n))
  }
  for(let i=0;i<n;i++){
    const [p,q]=ring(i),[s,t]=ring(i+1)
    mesh.quad(p,q,t,s)
  }
  return mesh
}
export function knob(c,[x,y,z],r,n=6){
  const mesh=new Mesh(),spot=(i,j)=>{
    const a=i/n*Math.PI/2,b=j/n*Math.PI/2,out=[x*Math.cos(b)*Math.cos(a),y*Math.sin(b),z*Math.cos(b)*Math.sin(a)]
    return vertex(c.map((q,k)=>q+out[k]*r),out,i/n,j/n)
  }
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)mesh.quad(spot(i,j),spot(i+1,j),spot(i+1,j+1),spot(i,j+1))
  return mesh
}

// ---- Doors, panes and lamps in a wall

// A flush door in its opening: dark gap, rubber seal, pressed panel. The wall
// needs a hole of the same area. Returns the panel by itself as well, because
// the markings are laid on it.
export function flush(area,{r=.022,gap=.006,lift=.003,finish=F.OWN,swage=true}={}){
  const panel=plate(outline(grow(area,-gap),r-gap*.5),{z0:-.02,z1:lift,bevel:.004})
  const parts=[[finish,panel],[F.GAP,plate(outline(area,r),{z0:-.022,z1:-.02})],
    [F.RUBBER,border(outline(grow(area,-.0005),r),outline(grow(area,-gap*.62),r-gap*.4),{z0:-.02,z1:-.006,bevel:.0015})]]
  return {parts,panel}
}
// Stainless paddle in a dish, with a lock beside it.
export const paddle=({w=.13,h=.085}={})=>gather([
  [F.STEEL,border(rect(w,h,.012),rect(w-.022,h-.022,.008),{z1:.005,bevel:.002})],[F.DARK_STEEL,well(rect(w-.022,h-.022,.008),{z:.004,depth:.016})],
  ...place([[F.STEEL,plate(rect(w*.6,h*.56,.006),{z1:.006,bevel:.002,back:true})]],{at:[-w*.08,.002,-.004],pitch:.18}),
  ...at([[F.CHROME,disc(.0085,0,.006,10)],[F.GAP,plate(rect(.0022,.009),{z0:.006,z1:.0065})]],w*.32,0,-.002)])
// Long hinge of many knuckles along y.
export function piano(x,y0,y1,r=.0055){
  const mesh=new Mesh(),n=Math.max(3,Math.round((y1-y0)/.055)),step=(y1-y0)/n
  for(let i=0;i<n;i++)mesh.add(bar([x,y0+step*i+.001,r*.5],[x,y0+step*(i+1)-.001,r*.5],r,6))
  return [[F.STEEL,mesh]]
}
// Window: rubber gasket with a rounded lip, aluminium sash, and a sliding half
// with its catch. The pane itself belongs to a part of glass.
export function sash(area,{slide=true,r=.05}={}){
  const [,y]=middle(area),[x0,x1,y0,y1]=area,mid=(x0+x1)/2
  const parts=[[F.RUBBER,border(outline(grow(area,.026),r+.02,5),outline(grow(area,-.004),r,5),{z0:0,z1:.012,bevel:.006})],
    [F.ALUMINIUM,border(outline(area,r,5),outline(grow(area,-.016),r-.014,5),{z0:-.012,z1:.004,bevel:.002})],
    [F.RUBBER,border(outline(grow(area,-.015),r-.014,5),outline(grow(area,-.021),r-.018,5),{z0:-.012,z1:-.001,bevel:.002})]]
  if(slide)parts.push([F.ALUMINIUM,box(.02,y1-y0-.03,.012,[mid,y,-.001],.003)],[F.RUBBER,box(.006,y1-y0-.034,.012,[mid+.013,y,-.002],.002)],
    [F.BLACK,box(.018,.05,.012,[mid,y-.02,.009],.003)],[F.ALUMINIUM,box(x1-x0-.03,.01,.012,[mid,y0+.022,-.002],.002)])
  return parts
}
export const pane=area=>plate(outline(grow(area,-.012),.036,4),{z0:-.012,z1:-.007})
// Chromed frame around a warning lamp of w by h.
export const bezel=(w,h,{t=.012,d=.026,finish=F.CHROME}={})=>gather([
  [finish,border(rect(w+t*2,h+t*2,.012),rect(w+.002,h+.002,.006),{z1:d,bevel:.005})],[F.RUBBER,plate(rect(w+t*2+.006,h+t*2+.006,.014),{z1:.004,bevel:.002})]])
// Two leaves on a pin along y, screwed through the skin.
export const butt=(h=.12,w=.09)=>[[F.STEEL,plate(rect(w,h,.008,2),{z1:.004,bevel:.0015})],[F.STEEL,bar([0,-h/2,.006],[0,h/2,.006],.008,8)],...[-1,1].flatMap(s=>[-1,0,1].flatMap(t=>rivet({r:.0045,at:[s*w*.34,t*h*.33,.004]})))]
// White floodlight of ten diodes, flush in the wall.
export function flood(w=.215,h=.1){
  const parts=[[F.CHROME,border(rect(w+.035,h+.03,.014),rect(w,h,.01),{z1:.02,bevel:.005})],[F.GLOSS_BLACK,plate(rect(w,h),{z1:.003})]]
  for(let i=0;i<5;i++)for(let j=0;j<2;j++)parts.push([F.REFLECTOR,border(circle(.019,10,(i-2)*w/5,(j-.5)*h/2),circle(.011,10,(i-2)*w/5,(j-.5)*h/2),{z0:.003,z1:.012,bevel:.006})],[F.CLEAR,dome(.011,.008,8,1,.004).moved((i-2)*w/5,(j-.5)*h/2,0)])
  return gather(parts)
}
// Aluminium rail with a rubber insert, screwed on: [x0,x1] at height y.
export function rubRail(x0,x1,y,h=.042){
  const l=x1-x0,x=(x0+x1)/2,parts=[[F.ALUMINIUM,box(l,h,.014,[x,y,.007],.004)],[F.RUBBER,box(l-.03,h*.5,.012,[x,y,.0155],.004)]]
  for(const s of [-1,1])parts.push([F.PLASTIC,box(.022,h*1.08,.02,[x+s*(l/2-.008),y,.01],.006)])
  return parts
}
export const rivets=(x0,x1,y,step=.1,finish=F.ALUMINIUM)=>{
  const n=Math.max(1,Math.round((x1-x0)/step))
  return at(row(rivet({r:.0055,finish}),n+1,(x1-x0)/n),x0,y)
}
export const rivetColumn=(x,y0,y1,step=.1,finish=F.ALUMINIUM)=>{
  const n=Math.max(1,Math.round((y1-y0)/step))
  return at(row(rivet({r:.0055,finish}),n+1,[0,(y1-y0)/n,0]),x,y0)
}
// Raised lozenges of tread plate over w by h, centred, facing +z.
export function tread(w,h,step=.034,finish=F.ALUMINIUM){
  const mesh=new Mesh(),nx=Math.floor(w/step),ny=Math.floor(h/step)
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
    const x=(i-(nx-1)/2)*step,y=(j-(ny-1)/2)*step,a=(i+j)%2?.785:-.785,c=Math.cos(a),s=Math.sin(a),l=step*.44,b=step*.11
    // Four facets that rise to a ridge.
    const spot=(p,q,z,n)=>vertex([x+p*c-q*s,y+p*s+q*c,z],unit(...n),p,q)
    const tip=[spot(-l*.5,0,.0024,[0,0,1]),spot(l*.5,0,.0024,[0,0,1])]
    for(const k of [-1,1]){
      const n=[-k*s,k*c,.9]
      mesh.quad(spot(-l,0,0,n),spot(0,k*b,0,n),tip[1],tip[0])
      mesh.tri(spot(0,k*b,0,n),spot(l,0,0,n),tip[1])
    }
  }
  return [[finish,mesh]]
}

// ---- Markings

// The cells of the chequer that fall on the front of these panels. `along`
// turns a place on the wall into the running length that the cells count.
export function cells(panels,{y,h,cell},along,from,to,lift=.0016){
  const colours=[new Mesh(),new Mesh()],front=new Mesh()
  for(const mesh of panels)for(let i=0;i<mesh.v.length;i+=3){
    const tri=mesh.v.slice(i,i+3)
    if(tri.every(v=>v[5]>.999)&&tri.some(v=>v[1]>y)&&tri.some(v=>v[1]<y+2*h))front.v.push(...tri.map(v=>vertex(v,[0,0,1],v[0],v[1])))
  }
  for(let i=Math.floor(from/cell);i*cell<to;i++)for(let j=0;j<2;j++){
    const ends=[along(Math.max(from,i*cell)),along(Math.min(to,(i+1)*cell))].sort((a,b)=>a-b)
    colours[(i+j)&1].add(cut(front,box2(...ends,y+j*h,y+(j+1)*h))[0].raised(lift))
  }
  return colours
}
// Letters are bands with mitred corners on a grid of four by six.
const letters={
  A:[[0,0,1.65,6,2.35,6,4,0],[.8,1.9,3.2,1.9]],B:[[0,3.1,2.6,3.1,3.7,3.7,3.7,5.4,2.6,6,0,6,0,0,2.8,0,4,.7,4,2.4,2.6,3.1]],
  C:[[4,4.7,2.9,6,1.1,6,0,4.7,0,1.3,1.1,0,2.9,0,4,1.3]],D:[[0,0,0,6,2.5,6,4,4.5,4,1.5,2.5,0,0,0]],E:[[3.7,6,0,6,0,0,3.7,0],[0,3.05,3.2,3.05]],
  F:[[3.7,6,0,6,0,0],[0,3.05,3.2,3.05]],G:[[4,4.7,2.9,6,1.1,6,0,4.7,0,1.3,1.1,0,2.9,0,4,1.3,4,2.9,2.3,2.9]],H:[[0,0,0,6],[4,0,4,6],[0,3,4,3]],
  I:[[2,0,2,6]],K:[[0,0,0,6],[3.9,6,0,2.3],[1.4,3.6,4,0]],L:[[0,6,0,0,3.6,0]],M:[[0,0,0,6,2,2.2,4,6,4,0]],N:[[0,0,0,6,4,0,4,6]],
  O:[[2,0,2.9,0,4,1.3,4,4.7,2.9,6,1.1,6,0,4.7,0,1.3,1.1,0,2,0]],P:[[0,0,0,6,2.7,6,3.9,5.2,3.9,3.6,2.7,2.8,0,2.8]],
  R:[[0,0,0,6,2.7,6,3.9,5.2,3.9,3.7,2.7,2.9,0,2.9],[2.1,2.9,4,0]],S:[[3.9,4.9,2.9,6,1.1,6,.1,5,.1,3.9,1,3.2,3,2.8,3.9,2.1,3.9,1,2.9,0,1.1,0,.1,1.1]],
  T:[[0,6,4,6],[2,6,2,0]],U:[[0,6,0,1.3,1.1,0,2.9,0,4,1.3,4,6]],V:[[0,6,2,0,4,6]],W:[[0,6,1,0,2,4.4,3,0,4,6]],X:[[0,0,4,6],[0,6,4,0]],Y:[[0,6,2,2.8,4,6],[2,2.8,2,0]],
  0:[[2,0,2.9,0,4,1.3,4,4.7,2.9,6,1.1,6,0,4.7,0,1.3,1.1,0,2,0]],1:[[.8,4.6,2.2,6,2.2,0]],2:[[.1,4.8,1.1,6,2.9,6,3.9,4.9,3.9,3.7,.1,0,4,0]],
  3:[[.1,5,1.1,6,2.9,6,3.8,5.2,3.8,3.8,2.8,3.1,1.5,3.1],[2.8,3.1,3.9,2.4,3.9,1,2.9,0,1.1,0,.1,1]],7:[[0,6,4,6,1.6,0]],'.':[[1.6,.4,2.4,.4]]
}
export function band(points,w,z=0){
  const mesh=new Mesh(),n=points.length,dir=points.slice(1).map((p,i)=>{
    const x=p[0]-points[i][0],y=p[1]-points[i][1],l=Math.hypot(x,y)||1
    return [x/l,y/l]
  })
  const sides=points.map((p,i)=>{
    const a=dir[Math.max(0,i-1)],b=dir[Math.min(n-2,i)],k=1/Math.max(.45,(1+a[0]*b[0]+a[1]*b[1]))
    const m=[-(a[1]+b[1])*k*w,(a[0]+b[0])*k*w]
    return [1,-1].map(s=>vertex([p[0]+m[0]*s,p[1]+m[1]*s,z],[0,0,1],p[0],p[1]))
  })
  for(let i=1;i<n;i++)mesh.quad(sides[i-1][0],sides[i-1][1],sides[i][1],sides[i][0])
  return mesh
}
const widths={I:1.4,1:3,'.':1.4,' ':2.6}
export const run=(text,h)=>[...text].reduce((sum,c)=>sum+(widths[c]??4)+1.7,-1.7)*h/6
// Lettering centred on x, y with letters h high.
export function lettering(text,x,y,h,{z=.004,weight=.62}={}){
  const mesh=new Mesh(),k=h/6
  let pen=x-run(text,h)/2
  for(const c of text){
    const wide=widths[c]??4,shift=(4-wide)/2
    for(const path of letters[c]??[]){
      const points=[]
      for(let i=0;i<path.length;i+=2)points.push([pen+(path[i]-shift)*k,y+(path[i+1]-3)*k])
      mesh.add(band(points,k*weight,z))
    }
    pen+=(wide+1.7)*k
  }
  return mesh
}

// Slits before a dark opening, cheaper than the louvre of the kit.
export function vent(w,h,n=4,finish=F.GREY){
  const parts=[[F.GAP,plate(rect(w,h),{z0:0,z1:.001})],[finish,border(rect(w+.016,h+.016,.006,2),rect(w,h),{z1:.008,bevel:.002})]]
  for(let i=0;i<n;i++)parts.push([finish,plate([[0,-h/n*.3],[.009,-h/n*.36],[.009,-h/n*.2],[0,h/n*.3]],{z0:-w/2,z1:w/2}).turned(1,-Math.PI/2).moved(0,-h/2+h/n*(i+.5),0)])
  return parts
}
// Side marker: rubber foot, lens with a raised field.
export const marker=(finish=F.AMBER_LENS,w=.11,h=.036)=>[[F.RUBBER,plate(rect(w,h,h*.3,2),{z1:.007,bevel:.002})],[finish,plate(rect(w*.74,h*.78,h*.2,2),{z0:.006,z1:.02,bevel:.006})],[finish,plate(rect(w*.5,h*.4),{z0:.019,z1:.0225,bevel:.0015})]]

// ---- Warning lamps

// Rows of light diodes in their own little bowls. The bowls stay dark and the
// lenses are the part itself, so they flash with it. Seen from both ends.
export function diodes(w,h,d,nx,ny){
  const cw=w/nx,ch=h/ny,r=Math.min(cw,ch)*.4,one=[]
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
    const x=(i-(nx-1)/2)*cw,y=(j-(ny-1)/2)*ch
    one.push([F.OWN,plate(rect(cw*.86,ch*.84),{z0:d*.32,z1:d*.42,bevel:r*.3}).moved(x,y,0)],[F.OWN,dome(r*.62,r*.5,6,1,d*.41).moved(x,y,0)])
  }
  one.push([F.GLOSS_BLACK,plate(rect(w*.995,h*.99),{z0:0,z1:d*.32})])
  return gather([...one,...place(one,{yaw:Math.PI})])
}

export {bend,circle,gather,place,tubeMesh,turn}
