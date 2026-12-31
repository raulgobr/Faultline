import {steps,unit} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {TAU,arc,bar,bend,box,circle,curve,disc,done,length,measure,minus,place,plate,plus,pointAt,rect,ring,sag,tubeMesh,turn} from './kit-core.mjs'
import {bolt} from './kit-fasteners.mjs'

// Everything that carries water, air, gas or current.
const line=({path,from=[0,0,0],to=[1,0,0],drop=0,n=10})=>path||(drop?sag(from,to,drop,n):[from,to])

// Plain tube along a path (or from..to). r radius, bend = radius of the bends, caps true|false|'round'.
export const tube=({path,from,to,r=.02,bend:turned=r*3,n=8,caps=true,finish=F.STEEL,...o}={})=>
  done([[finish,tubeMesh(bend(line({path,from,to}),turned,4),r,{n,caps})]],o)
// Bolted pipe flange, facing +Z. r = pipe radius, R = flange radius, t = thickness, bolts = number, rear = close the back.
export function flange({r=.05,R=r*1.75,t=r*.26,bolts=6,rear=false,n=16,finish=F.STEEL,...o}={}){
  const parts=[[finish,turn([[r,0],[R-t*.15,0],[R,t*.15],[R,t*.85],[R-t*.15,t],[r*1.12,t],[r*1.04,t*1.9],[r,t*1.9]],n)]]
  parts.push(...ring(bolt({r:Math.min(r*.16,.016),n:6,finish,at:[(r+R)*.51,0,t]}),bolts))
  if(rear)parts.push([finish,turn([[r*.86,0],[R-t*.15,0]],n)],[F.GAP,turn([[0,.001],[r*.86,.001]],n)])
  return done(parts,o)
}
// Pipe with weld rings at the bends, flanges at the ends and saddles. joints = distance between couplings (0 = none).
export function pipe({path,from,to,r=.05,bend:turned=r*2.5,flanges=true,joints=0,n=12,finish=F.STEEL,...o}={}){
  const points=line({path,from,to}),smooth=bend(points,turned,5),parts=[[finish,tubeMesh(smooth,r,{n,caps:!flanges})]]
  const collar=turn([[r,-r*.12],[r*1.08,-r*.05],[r*1.08,r*.05],[r,r*.12]],n)
  points.slice(1,-1).forEach((p,i)=>{
    for(const q of [points[i],points[i+2]]){
      const d=unit(...minus(q,p)),reach=Math.min(turned*1.02,length(minus(q,p))*.5)
      parts.push(...place([[finish,collar]],{at:plus(p,d,reach),out:d}))
    }
  })
  if(joints)for(let d=joints;d<measure(points)-joints*.4;d+=joints){
    const {p,dir}=pointAt(smooth,d)
    parts.push(...place([[finish,turn([[r,-r*.6],[r*1.18,-r*.5],[r*1.18,r*.5],[r,r*.6]],n)]],{at:p,out:dir}))
  }
  if(flanges)for(const [a,b] of [[0,1],[points.length-1,points.length-2]]){
    const inwards=unit(...minus(points[b],points[a]))
    parts.push(...flange({r,n,finish,rear:true,at:points[a],out:inwards}))
  }
  return done(parts,o)
}
// Hand wheel of a valve on its spindle, facing +Z. r = radius of the wheel, body = with gland and yoke.
export function valveWheel({r=.09,spokes=4,body=true,n=20,finish=F.RED,...o}={}){
  const t=r*.1,z=body?r*.95:r*.2
  const parts=[[finish,tubeMesh(arc(r,0,TAU,n).slice(0,-1).map(([x,y])=>[x,y,z]),t,{n:6,closed:true})],
    [finish,disc(r*.24,z-r*.14,z+r*.12,10)],[F.STEEL,disc(r*.09,0,z+r*.2,8)],
    ...bolt({r:r*.13,n:6,at:[0,0,z+r*.12]})]
  const spoke=tubeMesh([[r*.2,0,z],[r*.6,0,z-r*.06],[r*.97,0,z]],r*.065,{n:6,caps:false})
  parts.push(...ring([[finish,spoke]],spokes))
  if(body){
    parts.push([F.DARK_STEEL,turn([[r*.5,0],[r*.5,r*.12],[r*.3,r*.2],[r*.24,r*.5],[r*.3,r*.54],[r*.3,r*.66],[r*.1,r*.7]],12)])
    parts.push(...ring(bolt({r:r*.075,n:6,at:[r*.4,0,r*.12]}),4,{from:.4,to:.4+TAU}))
  }
  return done(parts,o)
}
// Ribbed hose with couplings. path, or from..to hanging by `drop`. ribs = distance of the ribs (0 = smooth).
export function hose({path,from,to,drop=.1,r=.025,ribs=r*.5,ends=true,smooth=true,n=8,finish=F.RUBBER,fitting=F.STEEL,...o}={}){
  const raw=line({path,from,to,drop,n:12}),points=smooth&&path?curve(raw,6):raw,total=measure(points)
  const m=ribs?Math.max(4,Math.round(total/ribs)):points.length-1
  const even=ribs?steps(0,total,m).map(d=>pointAt(points,d).p):points
  const parts=[[finish,tubeMesh(even,ribs?t=>r*(Math.round(t*m)%2?1:.86):r,{n})]]
  if(ends)for(const [a,b] of [[0,1],[even.length-1,even.length-2]])parts.push(...place([
    [fitting,turn([[r*1.02,-r*.4],[r*1.22,-r*.2],[r*1.22,r*1.5],[r*1.05,r*1.7]],n+4)],
    [fitting,plate(circle(r*1.42,6),{z0:-r*.9,z1:-r*.2,bevel:r*.1,back:true,crease:.5})]],{at:even[a],out:unit(...minus(even[b],even[a]))}))
  return done(parts,o)
}
// Thin cable along a path, or hanging from..to by `drop`. plugs = moulded ends.
export function cable({path,from,to,drop=.05,r=.004,plugs=false,n=5,finish=F.RUBBER,...o}={}){
  const raw=line({path,from,to,drop}),points=path&&path.length>2?curve(raw,5):raw
  const parts=[[finish,tubeMesh(points,r,{n})]]
  if(plugs)for(const [a,b] of [[0,1],[points.length-1,points.length-2]])parts.push(...place(
    [[finish,turn([[0,-r],[r*2.4,-r],[r*2.4,r*4],[r*1.2,r*9]],n+3)]],{at:points[a],out:unit(...minus(points[b],points[a]))}))
  return done(parts,o)
}
// Cable tray along X on its bottom (y=0), open to the top. l length, w width, h side height, cables = how many lie in it.
export function cableTray({l=2,w=.2,h=.05,step=.25,cables=5,hangers=0,finish=F.GALVANISED,...o}={}){
  const parts=[]
  for(const s of [-1,1]){
    parts.push([finish,box(l,h,.004,[0,h/2,s*w/2],.001)],[finish,box(l,.004,.016,[0,h,s*(w/2-.007)],.001)])
  }
  for(let i=0,n=Math.max(1,Math.round(l/step));i<n;i++)parts.push([finish,box(.045,.006,w,[-l/2+l*(i+.5)/n,.006,0],.001)])
  for(let i=0;i<cables;i++){
    const r=[.009,.013,.007,.011,.008][i%5],z=(i-(cables-1)/2)*w*.17,wave=k=>z+Math.sin(k*2.1+i*1.7)*w*.03
    parts.push([i%4===2?F.GREY:F.RUBBER,tubeMesh(steps(0,1,8).map((t,k)=>[l*(t-.5),.01+r,wave(k)]),r,{n:5})])
  }
  for(let i=0;i<hangers;i++)for(const s of [-1,1]){
    const x=-l/2+l*(i+.5)/hangers
    parts.push([finish,bar([x,0,s*(w/2+.012)],[x,h+.4,s*(w/2+.012)],.005,6)],...bolt({r:.01,finish,at:[x,h+.01,s*(w/2+.012)],out:[0,1,0]}))
  }
  return done(parts,o)
}
// Pipe clamp around a pipe that runs along Y with its centre at z=stand, screwed to the wall z=0. r = pipe radius.
export function clamp({r=.025,w=r*.9,stand=r*1.9,n=12,finish=F.GALVANISED,...o}={}){
  const band=[],t=r*.1
  for(const [k,sign] of [[1,1]])band.push([finish,turn([[r*1.01,-w/2],[r*1.01+t*2,-w/2],[r*1.01+t*2,w/2],[r*1.01,w/2]],n).turned(0,-Math.PI/2).moved(0,0,stand)])
  for(const s of [-1,1]){
    band.push([finish,box(r*.75,w,r*.34,[s*r*1.5,0,stand],r*.05)])
    band.push(...bolt({r:r*.2,finish,at:[s*r*1.55,0,stand+r*.17]}))
  }
  band.push([finish,box(r*.5,w*.6,stand-r,[0,0,(stand-r)/2],r*.06)])
  band.push([finish,plate(rect(r*1.5,w*1.5,r*.2),{z1:r*.14,bevel:r*.04})])
  return done(band,o)
}
