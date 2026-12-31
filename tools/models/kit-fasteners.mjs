import {steps} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {along,bar,bend,box,circle,disc,done,length,measure,place,plate,pointAt,rect,row,tubeMesh,turn} from './kit-core.mjs'

// Fasteners, hinges and everything one holds on to or steps on.

// Hexagon bolt on a washer. r = radius of the head, h = its height, n = sides of the washer.
export function bolt({r=.01,h=r*.8,n=8,washer=true,finish=F.STEEL,...o}={}){
  const base=washer?r*.18:0
  const parts=[[finish,plate(circle(r,6),{z0:base,z1:base+h,bevel:r*.14,crease:.5})]]
  if(washer)parts.push([finish,turn([[r*1.35,0],[r*1.3,base],[r*.7,base]],n)])
  return done(parts,o)
}
// Pan head screw with a recess. r = head radius, drive 'cross' | 'slot' | 'hex' | 'none'.
export function screw({r=.005,n=8,drive='cross',finish=F.STEEL,...o}={}){
  const h=r*.62,parts=[[finish,turn([[r,0],[r*.9,h*.6],[r*.55,h],[0,h]],n)]]
  const slot=turned=>plate(rect(r*1.05,r*.2).map(([x,y])=>turned?[y,-x]:[x,y]),{z0:h*.9,z1:h*1.04})
  if(drive==='hex')parts.push([F.GAP,plate(circle(r*.5,6),{z0:h*.9,z1:h*1.04})])
  else if(drive!=='none')parts.push([F.GAP,slot(false)])
  if(drive==='cross')parts.push([F.GAP,slot(true)])
  return done(parts,o)
}
// One round rivet head. r = radius, n = sides.
export const rivet=({r=.006,n=6,finish=F.STEEL,...o}={})=>
  done([[finish,turn([[r,0],[r*.74,r*.42],[0,r*.6]],n)]],o)
// Rivets along a path (points [x,y,z], or with a normal [x,y,z,nx,ny,nz]), every `step` metres.
// Without normals in the path they face `out`.
export function rivetRow({path,from=[0,0,0],to=[1,0,0],step=.05,r=.006,n=6,out=[0,0,1],finish=F.STEEL}={}){
  const line=(path||[from,to]).map(p=>p.length>5?p:[...p,...out])
  return along(line,rivet({r,n,finish}),step)
}
// Weld seam along a path: a rippled bead. r = half its width, step = length of one ripple.
export function weld({path,from=[0,0,0],to=[1,0,0],r=.005,step=r*2.2,out=[0,0,1],finish=F.DARK_STEEL,...o}={}){
  const line=path||[from,to],total=measure(line),n=Math.max(2,Math.round(total/step)*2)
  const points=steps(0,total,n).map(d=>pointAt(line,d).p)
  const mesh=tubeMesh(points,t=>r*(Math.round(t*n)%2?1:.72),{n:6,caps:'round'})
  return done([[finish,mesh]],o)
}

// A pair of screwed leaves around a barrel: kind 'door' (h=.1), 'heavy' (gates, armour: long bolted
// straps, h=.16), 'tailgate' (two lugs on a pin, h=.07). The pin runs along Y; gap side at z=0.
export function hinge({kind='door',h=kind==='heavy'?.16:kind==='tailgate'?.07:.1,leaf=kind==='heavy'?.26:.036,r=h*(kind==='tailgate'?.17:.085),n=8,finish=F.STEEL,...o}={}){
  const parts=[],knuckles=kind==='heavy'?3:5,step=h/knuckles
  for(let i=0;i<knuckles;i++){
    const y=-h/2+step*i,barrel=turn([[r*.86,0],[r,r*.16],[r,step*.96-r*.16],[r*.86,step*.96]],n)
    parts.push([finish,...place([[0,barrel]],{at:[0,y,r],out:[0,1,0]})[0].slice(1)])
  }
  for(const s of [-1,1])parts.push(...place([[finish,turn([[r*.7,0],[r*.8,r*.3],[0,r*.75]],n)]],{at:[0,s*h/2,r],out:[0,s,0]}))
  if(kind==='tailgate'){
    for(const s of [-1,1])parts.push(...place([[finish,plate(rect(h*1.3,h*.9,h*.2),{z1:.006,bevel:.0015})]],{at:[s*h*.8,0,0]}),
      ...row(bolt({r:h*.1,finish}),2,[0,h*.42,0],{centre:true}).map(([f,m])=>[f,m.moved(s*h*.95,0,.006)]))
    return done(parts,o)
  }
  const thick=kind==='heavy'?.008:.0025
  for(const s of [-1,1]){
    const end=kind==='heavy'?h*.24:h*.5
    const outline=[[s*r*.4,-h/2],[s*leaf,-end],[s*leaf,end],[s*r*.4,h/2]]
    parts.push([finish,plate(kind==='heavy'?outline:rect(leaf,h,h*.06,2,s*leaf/2),{z1:thick,bevel:thick*.4})])
    const fix=kind==='heavy'?bolt({r:.011,finish}):screw({r:.0042,finish})
    const holes=kind==='heavy'?[[.3,.2],[.3,-.2],[.62,0],[.88,0]]:[[.62,.34],[.42,0],[.62,-.34]]
    for(const [x,y] of holes)parts.push(...place(fix,{at:[s*leaf*x,y*h,thick]}))
  }
  return done(parts,o)
}

// Toggle latch with lever, wire loop and hook. w = width, h = whole height with the hook.
export function latch({w=.045,h=.13,n=6,finish=F.STEEL,...o}={}){
  const wire=w*.055,top=h*.36
  const parts=[
    [finish,plate(rect(w,h*.42,w*.12),{z1:.003,bevel:.001}).moved(0,-h*.26,0)],
    [finish,box(w*.78,h*.5,w*.12,[0,-h*.2,w*.34],w*.05)],
    [finish,plate([[-w*.3,-h*.5],[w*.3,-h*.5],[w*.36,-h*.42],[-w*.36,-h*.42]],{z0:w*.36,z1:w*.46,bevel:w*.03,back:true})],
    [finish,plate(rect(w*.8,h*.18,w*.1),{z1:.003,bevel:.001}).moved(0,top,0)],
    [finish,box(w*.5,h*.05,w*.3,[0,top-h*.01,w*.15],w*.04)],
    [finish,tubeMesh(bend([[-w*.3,-h*.05,w*.3],[-w*.3,top+h*.04,w*.24],[w*.3,top+h*.04,w*.24],[w*.3,-h*.05,w*.3]],w*.1,3),wire,{n})],
  ]
  for(const s of [-1,1]){
    parts.push([finish,box(w*.08,h*.3,w*.36,[s*w*.44,-h*.2,w*.18],w*.02)])
    parts.push(...rivet({r:w*.07,finish,at:[s*w*.22,-h*.42,.003]}),...rivet({r:w*.07,finish,at:[s*w*.26,top+h*.055,.003]}))
  }
  return done(parts,o)
}
// Padlock hanging from its shackle. w = width of the body; origin at the top of the shackle.
export function padlock({w=.05,open=false,n=8,finish=F.BRASS,...o}={}){
  const h=w*.86,d=w*.42,r=w*.1,lift=w*.62,y=-lift-h/2
  const shackle=bend([[-w*.3,-lift-.002,0],[-w*.3,0,0],[w*.3,0,0],[w*.3,-lift*(open?.55:1),0]],w*.29,5)
  return done([
    [finish,box(w,h,d,[0,y,0],w*.09)],
    [F.STEEL,tubeMesh(shackle,r,{n})],
    [F.STEEL,disc(w*.17,d/2-.001,d/2+.0012,n+4).moved(0,y-h*.12,0)],
    [F.GAP,plate([[-w*.02,-w*.09],[w*.02,-w*.09],[w*.02,0],[w*.045,.02*w],[w*.03,w*.07],[-w*.03,w*.07],[-w*.045,.02*w],[-w*.02,0]],{z0:d/2,z1:d/2+.0018}).moved(0,y-h*.12,0)],
  ],o)
}
// Bent tube handle with screwed feet. w = distance of the feet, stand = clearance, r = tube radius.
export function grabHandle({w=.24,r=.009,stand=.05,feet=true,grip=false,n=8,finish=F.STEEL,...o}={}){
  const path=bend([[-w/2,0,0],[-w/2,0,stand],[w/2,0,stand],[w/2,0,0]],stand*.6,4)
  const parts=[[finish,tubeMesh(path,r,{n,caps:false})]]
  if(grip)parts.push([F.RUBBER,bar([-w*.3,0,stand],[w*.3,0,stand],r*1.3,n)])
  if(feet)for(const s of [-1,1]){
    parts.push([finish,plate(rect(r*3.2,r*6,r*1.4),{z1:.004,bevel:.0012}).moved(s*w/2,0,0)])
    for(const t of [-1,1])parts.push(...screw({r:r*.55,finish,at:[s*w/2,t*r*2,.004]}))
  }
  return done(parts,o)
}
// Ladder against a wall: foot at the origin, rungs facing +Z. h height, w width, step between rungs,
// stand = distance from the wall (0 = no brackets), cage = safety hoops above 2.2 m.
export function ladder({h=3,w=.42,step=.28,r=.011,rail=.05,stand=.16,cage=false,n=6,finish=F.GALVANISED,...o}={}){
  const parts=[],rungs=Math.floor((h-step*.4)/step),z=stand
  for(const s of [-1,1])parts.push([finish,box(.012,h,rail,[s*w/2,h/2,z],.003)])
  for(let i=0;i<rungs;i++){
    const y=step*(i+.7)
    parts.push([finish,bar([-w/2,y,z],[w/2,y,z],r,n,false)])
    for(const s of [-1,1])parts.push(...place([[finish,turn([[r*1.5,0],[r,.006]],n)]],{at:[s*(w/2+.006),y,z],out:[s,0,0]}))
  }
  if(stand)for(const y of steps(Math.min(.4,h*.2),h-.25,Math.max(1,Math.round(h/1.6))))for(const s of [-1,1]){
    parts.push([finish,box(.008,.05,stand,[s*(w/2+.01),y,z/2],.002)])
    parts.push([finish,plate(rect(.07,.09,.01),{z1:.008,bevel:.002}).moved(s*(w/2+.035),y,0)])
    parts.push(...bolt({r:.01,finish,at:[s*(w/2+.048),y,.008]}))
  }
  if(cage){
    const hoop=[[-w/2,0,z],...Array.from({length:9},(_,i)=>{const a=Math.PI*(1-i/8);return [Math.cos(a)*.36,0,z+.34+Math.sin(a)*.36]}),[w/2,0,z]]
    for(let y=2.2;y<h;y+=.85)parts.push([finish,tubeMesh(hoop.map(([x,,q])=>[x,y,q]),.0063,{n:4,flat:2.8})])
    for(const k of [1,3,5,7,9])parts.push([finish,box(.035,h-2.2,.006,[hoop[k][0],(h+2.2)/2,hoop[k][2]],.002)])
  }
  return done(parts,o)
}
// Step or running board with a studded tread and brackets. Its back edge is at z=0, the tread at y=0.
export function stepPlate({w=.4,d=.14,t=.03,studs=.035,brackets=true,finish=F.ALUMINIUM,...o}={}){
  const parts=[[finish,box(w,t,d,[0,-t/2,d/2],t*.2)],[F.RUBBER,box(w*.98,t*.5,.006,[0,-t/2,d+.001],.002)]]
  const nx=Math.max(1,Math.floor(w*.92/studs)),nz=Math.max(1,Math.floor(d*.84/studs))
  const stud=[[finish,plate([[-studs*.42,0],[0,-studs*.1],[studs*.42,0],[0,studs*.1]],{z1:.0025,bevel:.001})]]
  for(let i=0;i<nx;i++)for(let k=0;k<nz;k++)
    parts.push(...place(stud,{at:[(i-(nx-1)/2)*studs,0,d/2+(k-(nz-1)/2)*studs],out:[0,1,0],roll:(i+k)%2?.785:-.785}))
  if(brackets)for(const s of [-1,1]){
    const side=plate([[0,0],[d*.86,0],[d*.86,-t*.4],[t*.5,-d*.55],[0,-d*.55]],{z1:.006,bevel:.0015,back:true})
    parts.push(...place([[finish,side]],{at:[s*w*.36+.003,-t,0],yaw:-Math.PI/2}))
    parts.push(...bolt({r:.008,finish,at:[s*w*.36+.02,-t-d*.3,.002]}))
  }
  return done(parts,o)
}
