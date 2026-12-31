// Loose gear of the tank: tools, shackles, clamps, spare links, cans, crates,
// rolled canvas and nets. Each piece lies along z around its own origin.
import {FINISH as F} from '../../src/game/finishes.js'
import {LINK} from '../../src/game/tank-belt.js'
import {Mesh,merge,TAU,SIDES,slab,cube,prism,hexa,disc,turned,bolt,tube,bent,sheet,steps,worn,dice,stand} from './tank-solid.mjs'

const {sin,cos,PI}=Math
// Finish and mesh in turn, as the Pile of tank-hull.mjs holds them.
export function gear(...list){
  const lists=new Map()
  for(let i=0;i<list.length;i+=2){
    if(!lists.has(list[i]))lists.set(list[i],new Mesh())
    lists.get(list[i]).add(list[i+1])
  }
  return {lists}
}
const bar=(z0,z1,r,n=8,wear=.3)=>tube([[0,0,z0],[0,0,z1]],r,n,{wear})
export const spade=()=>gear(F.WOOD,bar(-.62,.42,.0165),F.WOOD,tube([[-.055,0,.45],[.055,0,.45]],.014,7),
  F.STEEL,merge(sheet(steps(-1,1,6),steps(0,1,5),(u,v)=>[u*.105*(v>.75?1-((v-.75)/.25)**2*.55:1),.012+.018*u*u+.02*Math.sin(v*3),-.62-v*.28]),
    sheet(steps(-1,1,6),steps(0,1,5),(u,v)=>[u*.105*(v>.75?1-((v-.75)/.25)**2*.55:1),.008+.018*u*u+.02*Math.sin(v*3),-.62-v*.28]).reversed()).map(v=>{if(v[4]<0&&v[1]>.02)v[1]-=.001}),
  F.STEEL,tube([[0,.004,-.72],[0,0,-.5]],.021,8,{wear:.8}))
export const axe=()=>gear(F.WOOD,bar(-.4,.46,.017),F.RED,hexa([[-.13,-.018,-.45],[.07,-.018,-.42],[.07,-.018,-.33],[-.15,-.018,-.3]],[[-.13,.018,-.45],[.07,.018,-.42],[.07,.018,-.33],[-.15,.018,-.3]],{bevel:.006}),
  F.STEEL,hexa([[-.185,-.003,-.47],[-.13,-.018,-.45],[-.15,-.018,-.3],[-.2,-.003,-.28]],[[-.185,.003,-.47],[-.13,.018,-.45],[-.15,.018,-.3],[-.2,.003,-.28]],{bevel:0}))
export const crowbar=()=>gear(F.DARK_STEEL,tube(bent([[0,0,-.62],[0,0,.6],[0,.05,.68]],.05,3),.0145,6,{wear:.8}))
export const hammer=()=>gear(F.WOOD,bar(-.34,.44,.0165),F.DARK_STEEL,merge(tube([[-.085,0,-.38],[.085,0,-.38]],.036,8,{wear:.9}),cube([0,0,-.38],[.06,.05,.06],{bevel:.006})))
export const extinguisher=()=>gear(F.RED,turned([[0,-.2],[.05,-.19],[.062,-.165],[.062,.14],[.05,.18],[.02,.2]],14,.4),F.BRASS,merge(turned([[.018,.19],[.018,.235],[.018,.235],[0,.24]],8,.4),cube([.03,.225,0],[.07,.014,.018],{bevel:.003})),
  F.OWN,merge(turned([[.068,-.1],[.068,-.075]],14,.8),turned([[.068,.07],[.068,.095]],14,.8)))
// A strap that holds something down on a floor at y=0.
export const clamp=(half=.05,high=.042)=>gear(F.OWN,tube([[-half-.02,.004,0],[-half+.006,.004,0],[-half+.016,high,0],[half-.016,high,0],[half-.006,.004,0],[half+.02,.004,0]],.0095,4,{wear:.9,caps:false}),
  F.DARK_STEEL,merge(bolt([-half-.014,.008,0],[0,1,0],.011,.009),bolt([half+.014,.008,0],[0,1,0],.011,.009)))
// Hangs from its pin in the origin, which lies across.
export const shackle=(r=.06,t=.02)=>gear(F.STEEL,merge(tube([[-r-.03,0,0],[r+.03,0,0]],t*1.15,7,{wear:.9}),
  tube([[-r,.0,0],[-r,-.05,0],...Array.from({length:7},(_,i)=>{const a=PI*(i+.5)/7;return [-r*1.12*cos(a),-.06-r*1.35*sin(a),0]}),[r,-.05,0],[r,0,0]],t,6,{wear:.8,caps:false})),
  F.DARK_STEEL,merge(...SIDES.map(s=>turned([[t*1.7,0],[t*1.7,t*1.2],[t*1.7,t*1.2],[t*1.2,t*1.5],[0,t*1.5]],8,.8).turned(2,-s*PI/2).moved(s*(r+t*.9),0,0))))
// Links in a rack: extra armour, and a spare. They lie flat, pads up.
export function spareLinks(n,step=.21){
  const pad=new Mesh(),steel=new Mesh()
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*step*1.0
    for(const s of SIDES)pad.add(slab([x-.076,.012,s<0?-.262:.03],[x+.076,.055,s<0?-.03:.262],{bevel:.012,skip:[3]}))
    steel.add(slab([x-.085,-.02,-.268],[x+.085,.014,.268],{bevel:.006,skip:[3]}),tube([[x+LINK/2,0,-.3],[x+LINK/2,0,.3]],.02,7,{wear:.6}))
    for(const s of SIDES)steel.add(slab([x+LINK/2-.06,-.03,s*.292-.024],[x+LINK/2+.06,.034,s*.292+.024],{bevel:0,skip:[3]}))
  }
  const long=n*step/2+.02
  return gear(F.RUBBER,pad,F.RUSTY,steel,F.OWN,merge(...SIDES.map(s=>slab([-long,.05,s*.0-.012+s*.14],[long,.068,s*.14+.012],{bevel:.004}))),F.DARK_STEEL,merge(...SIDES.flatMap(s=>SIDES.map(k=>bolt([k*(long-.03),.068,s*.14],[0,1,0],.016,.013,{ring:true})))))
}
// Twenty litres: a pressed cross on each side, three handles, a cap. Stands on y=0.
export function jerrycan(finish=F.OLIVE){
  const w=.165,h=.42,d=.33,body=hexa([[-w/2,0,-d/2],[w/2,0,-d/2],[w/2,0,d/2],[-w/2,0,d/2]],[[-w/2,h,-d/2],[w/2,h,-d/2],[w/2,h,d/2],[-w/2,h,d/2]],{bevel:.022})
  const cross=new Mesh()
  for(const s of SIDES)for(const [a,b] of [[[-.11,.07],[.11,.33]],[[-.11,.33],[.11,.07]]])cross.add(tube([[s*w/2,a[1],a[0]],[s*w/2,b[1],b[0]]],.011,5,{wear:.7}))
  for(const x of [-.045,0,.045])cross.add(tube(bent([[x,h-.01,-.06],[x,h+.045,-.05],[x,h+.045,.09],[x,h-.01,.1]],.025,2),.009,5,{caps:false,wear:.8}))
  return gear(finish,merge(body,cross,tube([[0,h-.005,-.115],[0,h+.035,-.125]],.03,9,{wear:.8})),F.STEEL,cube([0,h+.045,-.1],[.03,.012,.07],{bevel:.003}))
}
// An ammunition crate of boards, stands on y=0, long side along x.
export function crate(w=.62,h=.26,d=.32,finish=F.WOOD){
  const boards=new Mesh(),n=3
  for(let i=0;i<n;i++)for(const s of SIDES)boards.add(slab([-w/2,h*i/n+.003,s*d/2-.009],[w/2,h*(i+1)/n-.003,s*d/2+.009],{bevel:0,skip:[s>0?5:4]}))
  for(let i=0;i<n;i++)boards.add(slab([-w/2-.012,h,-d/2+d*i/n+.002],[w/2+.012,h+.016,-d/2+d*(i+1)/n-.002],{bevel:.003}))
  boards.add(slab([-w/2,0,-d/2],[w/2,h,d/2],{bevel:0}))
  for(const s of SIDES)boards.add(slab([s*(w/2-.09)-.028,.0,-d/2-.024],[s*(w/2-.09)+.028,h,-d/2-.008],{bevel:0}),slab([s*(w/2-.09)-.028,.0,d/2+.008],[s*(w/2-.09)+.028,h,d/2+.024],{bevel:0}),slab([s*(w/2-.09)-.028,h+.014,-d/2],[s*(w/2-.09)+.028,h+.03,d/2],{bevel:.003}))
  return gear(finish,boards,F.STEEL,merge(...[-.16,.16].map(x=>cube([x,h-.02,d/2+.014],[.035,.06,.01],{bevel:.002}))),
    F.ROPE,merge(...SIDES.map(s=>tube(bent([[s*(w/2+.005),h*.72,-.06],[s*(w/2+.045),h*.5,-.05],[s*(w/2+.045),h*.5,.05],[s*(w/2+.005),h*.72,.06]],.03,2),.011,5))))
}
// Canvas, rolled and strapped, along x. Lies around the origin.
export function roll(long=1.1,r=.13,seed=3,finish=F.CANVAS){
  const rand=dice(seed),p=[rand(0,6),rand(0,6),rand(0,6)],straps=[-.32,.02,.34].map(t=>t*long)
  const radius=(x,a)=>{
    let k=1+.035*sin(a*5+p[0]+x*3)+.03*sin(a*2+p[1]-x*7)+.02*sin(x*23+a*3+p[2])
    for(const s of straps)k-=.13*Math.exp(-(((x-s)/.045)**2))
    return r*k*(1-.05*(x/long*2)**6)
  }
  const at=(x,a)=>[x,sin(a)*radius(x,a),cos(a)*radius(x,a)]
  const skin=sheet(steps(-long/2,long/2,22),steps(0,TAU,12),at,{h:.004,k:.02})
  const out=skin.v.some((v,i)=>i<20&&v[4]*v[1]+v[5]*v[2]<0)?skin.reversed():skin,ends=new Mesh()
  // The spiral of the layers at both ends.
  for(const s of SIDES){
    const x=s*long/2,face=sheet(steps(.02,1,6),steps(0,TAU,12),(q,a)=>{const [,y,z]=at(x,a);return [x+s*.014*sin(q*26+a)*(1-q*.4),y*q,z*q]},{h:.01,k:.02})
    ends.add(face.v[0][3]*s>0?face:face.reversed())
  }
  const belts=straps.map(x=>tube(Array.from({length:10},(_,i)=>{const a=TAU*i/10;return [x,sin(a)*r*.93,cos(a)*r*.93]}),.013,4,{closed:true}).map(v=>{v[0]=x+(v[0]-x)*1.9}))
  return gear(finish,merge(out,ends),F.LEATHER,merge(...belts),F.STEEL,merge(...straps.map(x=>cube([x,.0,-r*.95],[.045,.04,.012],{bevel:.004}))))
}
// A camouflage net, bundled up: a lumpy sack covered with cut leaves of cloth.
export function net(w=.7,h=.3,d=.36,seed=9){
  const rand=dice(seed),q=[rand(0,6),rand(0,6),rand(0,6)]
  const shape=(u,v)=>{
    const c=Math.max(0,cos(v)),k=1+.12*sin(u*3+q[0]+v*2)+.09*sin(u*7+q[1])*c+.07*sin(v*9+u*2+q[2])
    return [w/2*c**.7*sin(u)*k,h/2*Math.sign(sin(v))*Math.abs(sin(v))**.8*k,d/2*c**.7*cos(u)*k]
  }
  const sack=sheet(steps(0,TAU,16),steps(-PI/2+.01,PI/2-.01,9),shape,{h:.02,k:.02}),leaves=[new Mesh(),new Mesh()]
  const body=sack.v[40][0]*sack.v[40][3]+sack.v[40][1]*sack.v[40][4]+sack.v[40][2]*sack.v[40][5]<0?sack.reversed():sack
  for(let i=0;i<105;i++){
    const u=rand(0,TAU),v=Math.asin(rand(-.75,1)),p=shape(u,v),n=[p[0]/w/w,p[1]/h/h,p[2]/d/d],s=rand(.022,.045)
    const flap=new Mesh(),a=rand(0,TAU),y=[rand(.004,.022),rand(.004,.022),rand(.0,.012),rand(.004,.03)]
    const c=[[-1,-.55],[1,-.4],[.75,.6],[-.85,.5]].map(([x,z],k)=>[(x*cos(a)-z*sin(a))*s,y[k],(x*sin(a)+z*cos(a))*s])
    const vert=(p,f)=>[...p,.15,f,.1,0,.2,0,0]
    flap.quad(...c.map(p=>vert(p,1)));flap.quad(...c.map(p=>vert(p,-1)))
    leaves[i%2].add(stand(flap,p,n))
  }
  return gear(F.OLIVE,merge(body,leaves[0]),F.CANVAS,leaves[1])
}
// A pressed steel box with a lid, two latches and a grip; stands on y=0.
export function bin(w,h,d){
  const b=.012
  return gear(F.OWN,merge(slab([-w/2,0,-d/2],[w/2,h-.03,d/2],{bevel:b,rim:.03}),slab([-w/2-.01,h-.034,-d/2-.01],[w/2+.01,h,d/2+.01],{bevel:.008,rim:.03}),
      ...[.33,.66].map(t=>tube([[-w*.42,h*t-.02,d/2],[w*.42,h*t-.02,d/2]],.012,5,{wear:.6})),
      tube(bent([[-.07,h*.5,d/2],[-.07,h*.5,d/2+.045],[.07,h*.5,d/2+.045],[.07,h*.5,d/2]],.02,2),.009,6,{caps:false,wear:.95})),
    F.STEEL,merge(...[-.3,.3].map(t=>merge(cube([w*t,h-.045,d/2+.014],[.04,.075,.012],{bevel:.003}),tube([[w*t-.022,h-.02,d/2+.022],[w*t+.022,h-.02,d/2+.022]],.007,6)))),
    F.DARK_STEEL,merge(...[-.3,.3].map(t=>tube([[w*t-.06,h-.012,-d/2-.012],[w*t+.06,h-.012,-d/2-.012]],.013,7))))
}
export {disc}
