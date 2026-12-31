import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,sheet,sweep,spline,cut,rounded,dense,steps,unit,cross,vertex,mix} from '../../src/game/automotive-mesh.js'

// The skin of the helicopter as one surface, from the nose to the end of the
// boom, and everything that is laid on it: seams, rivets, frames, hatches.
// Metres, wheels on y=0, the nose looks along minus z. Only the right half is
// described; mirrored() makes the other one.
//
// A place on the skin is [z, a]: a runs from -PI/2 under the belly to PI/2 on
// the back, seen from the widest place. at(z,y) finds the angle that lies y
// metres above the ground.
export const HALF=Math.PI/2
const keys=[-5.05,-5.03,-4.98,-4.89,-4.74,-4.55,-4.38,-4.08,-3.7,-3.36,-3.1,-2.6,-2,2.15,2.45,2.85,3.4,4.05,5.1,6.5,8,8.95]
// half width, belly, back, height of the widest place, squareness below, above
const rows=[
  [.03,1.6,1.66,1.63,1,1],[.16,1.5,1.74,1.62,1,1],[.29,1.4,1.82,1.61,1,1],[.45,1.3,1.9,1.6,.95,1],
  [.65,1.18,1.99,1.6,.86,.95],[.83,1.07,2.085,1.62,.76,.88],[.93,1.01,2.18,1.65,.7,.82],[1.06,.95,2.44,1.7,.64,.74],
  [1.165,.9,2.74,1.76,.6,.68],[1.235,.87,2.965,1.8,.57,.63],[1.275,.85,3.04,1.83,.54,.59],[1.32,.83,3.09,1.86,.5,.55],
  [1.335,.81,3.1,1.9,.47,.52],[1.33,.82,3.1,1.92,.47,.52],[1.28,.89,3.09,1.95,.52,.55],[1.09,1.1,3.05,2.05,.64,.66],
  [.81,1.4,3.01,2.2,.78,.8],[.62,1.62,2.98,2.32,.9,.9],[.5,1.85,2.97,2.43,.96,.96],[.37,2.13,2.99,2.57,1,1],
  [.25,2.4,3.02,2.72,1,1],[.16,2.56,3.03,2.8,1,1]
]
const form=spline(keys,rows)
export const TIP=keys[0],END=keys.at(-1)
// Every ring is a superellipse, walked by angle so that corners stay even.
export function skin(z,a){
  const [w,low,high,mid,below,above]=form(Math.min(END,Math.max(TIP,z)))
  const s=Math.sin(a),c=Math.cos(a),e=s>0?above:below
  const r=(Math.abs(c)**(2/e)+Math.abs(s)**(2/e))**(-e/2)
  return [w*r*c,mid+(s>0?high-mid:mid-low)*r*s,z]
}
export const height=z=>{const [,low,high,mid]=form(z);return {low,high,mid}}
export function at(z,y){
  const [,low,high,mid,below,above]=form(z)
  const up=y>mid,k=Math.min(1,Math.abs((y-mid)/(up?high-mid:mid-low)))
  const e=up?above:below
  return Math.atan2(k,(1-k**(2/e))**(e/2))*(up?1:-1)
}
// The same from a distance across the ship, for places on the back or belly.
export function over(z,x,back=true){
  const [w,,,,below,above]=form(z)
  const k=Math.min(1,Math.abs(x)/w),e=back?above:below,a=Math.atan2((1-k**(2/e))**(e/2),k)
  return back?a:-a
}
const H=.004
export function normal(z,a){
  const p=skin(z-H,a),q=skin(z+H,a),r=skin(z,a-H),s=skin(z,a+H)
  const n=cross([s[0]-r[0],s[1]-r[1],s[2]-r[2]],[q[0]-p[0],q[1]-p[1],q[2]-p[2]])
  return unit(...n)
}
export function spot([z,a],lift=0){
  const p=skin(z,a),n=normal(z,a)
  return vertex(p.map((x,k)=>x+n[k]*lift),n)
}
// The angle grid is denser at the corners of the square cabin.
export const around=n=>steps(-1,1,n).map(t=>HALF*(t-.055*Math.sin(t*Math.PI*2)*-1))
export const along=(z0,z1,step)=>steps(z0,z1,Math.max(1,Math.round((z1-z0)/step)))
export function shell(zs,as,lift=0){
  return sheet(zs,as,(z,a)=>{
    const p=skin(z,a)
    if(!lift)return p
    const n=normal(z,a)
    return p.map((x,k)=>x+n[k]*lift)
  },{flip:true,h:.003,k:.003,uv:(z,a,p)=>[p[2],p[1]]})
}

// Outlines are written as [z,y] corners and turned into places on the skin.
export const outline=(points,r=.06,n=4)=>{
  const list=points.map(([z,y])=>[z,at(z,y)])
  return ccw(rounded(list,r,n))
}
export const outlineA=(points,r=.06,n=4)=>ccw(rounded(points,r,n))
function ccw(p){
  let s=0
  p.forEach((a,i)=>{const b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]})
  return s<0?p.slice().reverse():p
}
// Moves every point of an outline away from the middle by so many metres.
export function grow(points,d){
  const c=points.reduce((s,p)=>[s[0]+p[0]/points.length,s[1]+p[1]/points.length],[0,0])
  return points.map(([z,a])=>{
    const p=skin(z,a),q=skin(c[0],c[1]),l=Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])||1
    return [c[0]+(z-c[0])*(1+d/l),c[1]+(a-c[1])*(1+d/l)]
  })
}
export function opened(mesh,outlines){
  return outlines.reduce((m,o)=>cut(m,o)[1],mesh)
}
export const pane=(o,step,lift)=>{
  const zs=o.map(p=>p[0]),as=o.map(p=>p[1])
  const z0=Math.min(...zs)-.01,z1=Math.max(...zs)+.01,a0=Math.min(...as)-.01,a1=Math.max(...as)+.01
  return cut(shell(along(z0,z1,step),steps(a0,Math.min(a1,HALF+.02),Math.max(2,Math.round((a1-a0)/(step*1.1)))),lift),o)[0]
}

// A band with any cross-section along a line on the skin.
const track=(points,lift,closed,step)=>dense(points,step,closed).map(p=>spot(p,lift))
export const band=(points,section,{closed=false,lift=0,step=.09,caps=false}={})=>
  sweep(track(points,lift,closed,step),section,{closed,caps})
const flat=(w,h)=>[[-w/2,h,0,1],[w/2,h,0,1]]
export const seam=(points,{w=.009,closed=false,step=.14}={})=>band(points,flat(w,.0055),{closed,step})
// A riveted butt strap: a flat strip of sheet with a thin edge.
export const strap=(points,{w=.07,h=.004,closed=false,step=.11}={})=>
  band(points,[[-w/2-h,0,-.7,.7],[-w/2,h,-.2,1],[w/2,h,.2,1],[w/2+h,0,.7,.7]],{closed,step})
export const lip=(points,w,h,{closed=true,step=.12,lift=0}={})=>
  band(points,w<.035?[[-w/2,0,-.85,.5],[0,h,0,1],[w/2,0,.85,.5]]:[[-w/2,0,-.95,.3],[-w*.34,h,-.4,.92],[w*.34,h,.4,.92],[w/2,0,.95,.3]],{closed,step,lift})

// Heads of rivets and screws: five faces each, soft normals.
export function head(mesh,v,r,h=r*.55,sides=3){
  const n=[v[3],v[4],v[5]],s=unit(...cross(n,Math.abs(n[1])>.9?[1,0,0]:[0,1,0])),t=cross(n,s),ring=[]
  for(let i=0;i<sides;i++){
    const a=Math.PI*2*i/sides,c=Math.cos(a),d=Math.sin(a),out=[0,1,2].map(k=>s[k]*c+t[k]*d)
    ring.push(vertex([0,1,2].map(k=>v[k]+out[k]*r),unit(...[0,1,2].map(k=>out[k]*.8+n[k]))))
  }
  const top=vertex([0,1,2].map(k=>v[k]+n[k]*h),n)
  for(let i=0;i<sides;i++)mesh.tri(ring[i],ring[(i+1)%sides],top)
  return mesh
}
// A row of them along a line on the skin, pitch in metres.
export function rivets(points,{pitch=.1,r=.0074,closed=false,lift=.0015,sides=3}={}){
  const mesh=new Mesh(),list=closed?[...points,points[0]]:points
  let left=pitch*.5
  for(let i=0;i<list.length-1;i++){
    const [a,b]=[list[i],list[i+1]],n=24,length=[0]
    let last=skin(...a)
    for(let k=1;k<=n;k++){
      const p=skin(mix(a[0],b[0],k/n),mix(a[1],b[1],k/n))
      length.push(length.at(-1)+Math.hypot(p[0]-last[0],p[1]-last[1],p[2]-last[2]))
      last=p
    }
    const total=length.at(-1)
    let k=0
    for(;left<total;left+=pitch){
      while(length[k+1]<left)k++
      const t=(k+(left-length[k])/(length[k+1]-length[k]||1))/n
      head(mesh,spot([mix(a[0],b[0],t),mix(a[1],b[1],t)],lift),r,undefined,sides)
    }
    left-=total
  }
  return mesh
}
export const ringAt=(z,a0=-HALF,a1=HALF,n=14)=>steps(a0,a1,n).map(a=>[z,a])
export const lineAt=(y,z0,z1,n=12)=>steps(z0,z1,n).map(z=>[z,at(z,y)])
export const FIN=F
