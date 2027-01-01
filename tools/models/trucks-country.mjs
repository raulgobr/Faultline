import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,steps,vertex,block,unit} from '../../src/game/automotive-mesh.js'
import {Model,cube,tube,can,spin,plate,soft} from './trucks-bits.mjs'
import {write,decal,wall} from './trucks-letters.mjs'
import {LOW,Z,A,B,X,L,strap} from './trucks-loads.mjs'

// What the lorries of the country carry on the same chassis: logs from Pinewood,
// stone from the quarry in a tub that tips, and straw from the fields of Goldfield.
const TAU=Math.PI*2,BED=LOW+.02
const noise=(i,j=0)=>{const s=Math.sin(i*12.9898+j*78.233)*43758.5453;return s-Math.floor(s)}
const round=(x,y,r,n)=>steps(0,TAU,n).map(t=>[x+r*Math.cos(t),y+r*Math.sin(t)])
const HOOKS=[[-X-.004,BED-.03],[X+.004,BED-.03]]

// ---- logs between stakes ----
const ROWS=[5,4,5,4,5],PITCH=.42,RISE=.37
export function logs(fine){
  const m=new Model(),n=fine?11:6,top=[]
  // A grid behind the cab, and three bunks with a stake on either side.
  for(const x of [-1.08,0,1.08])m.put(F.DARK_STEEL,cube([x,BED+1.05,A+.07],[.09,2.1,.09]))
  for(const y of fine?[.1,.4,.7,1,1.3,1.6,1.9,2.08]:[.1,1.1,2.08])m.put(F.DARK_STEEL,cube([0,BED+y,A+.07],[2.2,.06,.05]))
  for(const z of [A+.75,Z+.05,B-.75]){
    m.put(F.DARK_STEEL,cube([0,BED+.09,z],[2.4,.18,.22]))
    for(const s of [-1,1]){
      m.put(F.DARK_STEEL,cube([s*1.165,BED+1.08,z],[.08,2.16,.13]))
      m.put(F.YELLOW,cube([s*1.165,BED+2.12,z],[.085,.12,.135]))
      if(fine)for(const y of [.5,.95,1.4])m.put(F.GAP,cube([s*1.206,BED+y,z],[.006,.05,.05]))
    }
  }
  ROWS.forEach((count,j)=>{for(let i=0;i<count;i++){
    const r=.178+.03*noise(i,j),x=(i-(count-1)/2)*PITCH+(noise(j,i)-.5)*.02,y=BED+.39+j*RISE
    const from=A+.2+.22*noise(i,j+9),to=B+.12-.34*noise(j+3,i+5),end=r*(.86+.1*noise(j,i+2))
    // Bark outside, sawn wood at both ends.
    m.put(F.BARK,spin(fine?[[r,0],[(r+end)/2+.006,(to-from)*.5],[end,to-from]]:[[r,0],[end,to-from]],n,'z',[x,y,from]))
    m.put(F.WOOD,spin([[end,0],[0,0]],n,'z',[x,y,to]),spin([[r,0],[0,0]],n,'Z',[x,y,from]))
    // The heartwood is darker, and a number is sprayed on some of them.
    if(fine)m.put(F.BARK_SMOOTH,spin([[end*.42,.003],[0,.003]],8,'z',[x+.01,y+.012,to]))
    if(fine&&noise(i+7,j)>.62)m.put(F.ORANGE,decal(write(String(10+Math.floor(noise(j,i)*89)),.12,{weight:.9}),wall('z',[x,y-.02,to+.004])))
    if(j===ROWS.length-1)top.push(...round(x,y,r+.006,fine?14:8))
  }})
  for(const z of [A+1.6,B-1.6])m.put(F.ORANGE,strap([...HOOKS,...[-1,1].map(s=>[s*1.12,BED+1.72]),...top],z,.06))
  return m
}

// ---- a tub for stone ----
const WALL=1.15,HOOD=3.72
export function tub(fine){
  const m=new Model(),side=BED+WALL,mid=BED+WALL/2
  m.put(F.TINT,cube([0,BED+.03,Z],[2.3,.06,L-.04]))
  m.put(F.DARK_STEEL,cube([-.42,BED-.06,Z],[.14,.12,L-.1]),cube([.42,BED-.06,Z],[.14,.12,L-.1]))
  for(const s of [-1,1]){
    m.put(F.TINT,cube([s*(X-.075),mid,Z],[.05,WALL,L-.04]),cube([s*(X-.05),side+.03,Z],[.12,.11,L]))
    m.put(F.TINT,cube([s*(X-.035),BED+.06,Z],[.07,.14,L]))
    for(let i=0;i<8;i++)m.put(F.TINT,cube([s*(X-.028),mid,A+.18+i*(L-.36)/7],[.062,WALL-.06,.12]))
  }
  // In front it is higher, and a roof keeps stones off the cab.
  m.put(F.TINT,cube([0,(BED+HOOD)/2,A+.05],[2.34,HOOD-BED,.07]),cube([0,HOOD,A-.62],[2.34,.07,1.4]))
  for(const x of [-1.13,1.13])m.put(F.TINT,cube([x,HOOD-.13,A-.6],[.07,.2,1.36]))
  for(const x of [-.75,0,.75])m.put(F.TINT,cube([x,(BED+HOOD)/2,A-.01],[.1,HOOD-BED-.1,.07]),cube([x,HOOD+.05,A-.62],[.09,.05,1.36]))
  // The tailgate hangs from two pins above.
  const z=B-.03
  m.put(F.TINT,cube([0,mid+.03,z],[2.28,WALL+.02,.07]),cube([0,side+.06,z+.02],[2.4,.09,.12]),cube([0,BED+.1,z+.03],[2.28,.1,.08]))
  for(const x of [-1,-.5,0,.5,1])m.put(F.TINT,cube([x,mid,z+.05],[.09,WALL-.08,.05]))
  for(const s of [-1,1]){
    m.put(F.STEEL,can([s*1.14,side+.06,z+.02],s>0?'x':'X',.05,.09,fine?10:6))
    m.put(F.RED_LENS,cube([s*1.1,BED-.05,B+.01],[.14,.09,.02]))
  }
  if(!fine)return m
  for(const s of [-1,1]){
    m.put(F.DARK_STEEL,tube([[s*1.16,BED+.12,z-.1],[s*1.16,BED+.12,z+.09],[s*1.05,BED+.12,z+.09]],.022,{n:6,bend:.04}))
    // Rungs to look inside, and mud that splashed up from the wheels.
    for(let i=0;i<4;i++)m.put(F.GALVANISED,tube([[s*(X+.004),BED+.18+i*.28,A+.42],[s*(X+.02),BED+.18+i*.28,A+.42],[s*(X+.02),BED+.18+i*.28,A+.72],[s*(X+.004),BED+.18+i*.28,A+.72]],.011,{n:5}))
    m.put(F.WHITE,decal(write('NORTHERN STONE',.26,{weight:1.2,space:1.5}),wall(s>0?'x':'X',[s*(X+.003),mid+.12,Z+.2]),.5))
    m.put(F.SOIL,decal(steps(0,1,9).map((t,i)=>{const u=(t-.5)*4.6,h=.1+.16*noise(i,s+4);return [[u-.27,-.02],[u+.27,-.02],[u+.2,h],[u-.22,h*.8]]}),wall(s>0?'x':'X',[s*(X+.0035),BED+.06,Z]),.5))
  }
  m.put(F.WHITE,decal(write('KEEP BACK 30 M',.13,{weight:1.1}),wall('z',[0,mid+.2,z+.077])))
  return m
}
// A mound of loose stone, or what is left on the floor of a tub that has been emptied.
const RAGGED=(x,z)=>.09*Math.sin(x*5.3+z*2.1)*Math.cos(z*3.7-x*1.9)+.05*Math.sin(x*11+z*9)
function mound(height,fine){
  const w=1.09,z0=A+.12,z1=B-.1,nx=fine?10:5,nz=fine?26:10,mesh=new Mesh()
  const at=(x,z)=>[x,height(x/w,2*(z-z0)/(z1-z0)-1)+(fine?RAGGED(x,z):0),z],e=.05
  const corner=(x,z)=>{
    const [,l]=at(x-e,z),[,r]=at(x+e,z),[,f]=at(x,z-e),[,b]=at(x,z+e)
    return vertex(at(x,z),unit(l-r,2*e,f-b),x,z)
  }
  const xs=steps(-w,w,nx),zs=steps(z0,z1,nz)
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)mesh.quad(corner(xs[i],zs[j]),corner(xs[i],zs[j+1]),corner(xs[i+1],zs[j+1]),corner(xs[i+1],zs[j]))
  return mesh
}
const heaped=(x,z)=>BED+WALL-.16+.82*Math.sqrt(Math.max(0,1-Math.abs(x)**2.2))*(1-.75*Math.abs(z)**2.4)*(.86+.14*Math.cos(z*6.5))
export function stone(fine){
  const m=new Model()
  m.put(F.ROCK,mound(heaped,fine))
  // Larger lumps lie on top of it.
  for(let i=0;i<(fine?34:7);i++){
    const u=(noise(i,1)-.5)*1.7,v=(noise(i,2)-.5)*1.8,r=.09+.13*noise(i,3)**2
    const x=u*1.05,z=Z+v*2.9
    m.put(F.ROCK,block([0,0,0],[r*2,r*1.5,r*1.8],r*.35).turned(1,noise(i,4)*3).turned(0,noise(i,5)*.8).moved(x,heaped(u,v)+r*.35,z))
  }
  return m
}
export function crumbs(fine){
  const m=new Model()
  m.put(F.ROCK,mound((x,z)=>BED+.09+.05*(1+Math.cos(z*4+x*3)),false))
  if(fine)for(let i=0;i<9;i++)m.put(F.ROCK,block([(noise(i,1)-.5)*1.8,BED+.16,Z+(noise(i,2)-.5)*5],[.16,.12,.14],.03))
  return m
}

// ---- round bales of straw ----
const ROLL=.615,WIDE=1.17
export function bales(fine){
  const m=new Model(),n=fine?20:9,bales=[]
  m.put(F.WOOD,cube([0,BED+.03,Z],[2.4,.07,L]))
  for(const s of [-1,1])m.put(F.GALVANISED,cube([s*(X-.02),BED+.02,Z],[.05,.13,L]))
  // Ladders in front and behind lean outwards, as on any farm.
  for(const [z,s] of [[A+.06,-1],[B-.06,1]]){
    for(const x of [-1.05,-.35,.35,1.05])m.put(F.GREEN,tube([[x,BED,z],[x,BED+1.75,z+s*.12]],.032,{n:fine?7:4}))
    for(const y of [.55,1.15,1.72])m.put(F.GREEN,tube([[-1.08,BED+y,z+s*.07*y],[1.08,BED+y,z+s*.07*y]],.026,{n:fine?7:4}))
  }
  for(let i=0;i<5;i++)for(const s of [-1,1])bales.push([s,A+.72+i*1.16,BED+.07+ROLL])
  for(let i=0;i<4;i++)for(const s of [-1,1])bales.push([s,A+1.3+i*1.16,BED+.07+ROLL*2.63])
  bales.forEach(([s,z,y],i)=>{
    const r=ROLL-.035*noise(i,1),x=s>0?.012:-WIDE-.012,soft=.07
    if(!fine){m.put(F.STRAW,can([x,y,z],'x',r,WIDE,n,{foot:true}));return}
    m.put(F.STRAW,spin([[0,0],[r-soft,0],[r-soft*.3,soft*.3],[r,soft],[r,WIDE-soft],[r-soft*.3,WIDE-soft*.3],[r-soft,WIDE],[0,WIDE]],n,'x',[x,y,z]))
    for(const at of [.2,.45,.7,.95])m.put(F.CREAM,spin([[r+.003,0],[r+.003,.018]],n,'x',[x+at,y,z]))
    // The way it was rolled up shows on the side.
    for(const k of [.35,.6,.85])m.put(F.SAND,spin([[r*k+.012,.002],[r*k,.002]],14,s>0?'x':'X',[s>0?x+WIDE:x,y,z]))
  })
  const top=[[-1.17,BED+2.23],[1.17,BED+2.23],[-1.19,BED+1.9],[1.19,BED+1.9]]
  for(const i of [0,1.5,3])m.put(F.BLUE,strap([...HOOKS,...top],A+1.3+i*1.16,.05))
  return m
}
export {noise}
export const pane=(w,h,at,axis,r=.06)=>{
  const turn={z:0,x:Math.PI/2,Z:Math.PI,X:-Math.PI/2}[axis]
  return plate(soft(w,h,r),.006).turned(1,turn).moved(...at)
}
