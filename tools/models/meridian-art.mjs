// The large pieces on the squares of Meridian: a knot, a ribbon of steel and a wave
// of boards one can sit on. OWN and TINT wear the colour of the part.
import {F,Mesh,TAU,box,build,count,crisp,pipe,plate,turned} from './east-core.mjs'
import {vertex,unit,cross} from '../../src/game/automotive-mesh.js'

const plinth=(fine,r,h=.5)=>turned(crisp([[r,0],[r,h-.06],[r-.06,h],[0,h]]),fine?48:16)
export const knot=fine=>build(b=>{
  const n=fine?132:44,at=t=>{const r=1.85+.8*Math.cos(3*t);return [r*Math.cos(2*t)*1,3.75+r*Math.sin(2*t)*1.12,.86*Math.sin(3*t)]}
  b.add(F.TINT,pipe(count(n+3).map(i=>at(i/n*TAU)),.3,fine?16:7))
  b.add(F.STONE,plinth(fine,1.3,.55))
  if(fine)b.add(F.DARK_STEEL,turned(crisp([[.5,.55],[.5,.6],[0,.6]]),24))
})
// A band that turns over one and a half times on its way round.
export const ribbon=fine=>build(b=>{
  const n=fine?120:40,m=new Mesh(),W=.62,T=.05
  const frame=t=>{
    const r=2.55+.22*Math.sin(2*t),out=[Math.cos(t),Math.sin(t),0],turn=1.5*t+.5,a=[out[0]*Math.cos(turn),out[1]*Math.cos(turn),Math.sin(turn)]
    const along=unit(-Math.sin(t),Math.cos(t),0),up=unit(...cross(along,a))
    return {p:[out[0]*r,3.72+out[1]*r,.25*Math.sin(t*3)],a,up}
  }
  const corner=({p,a,up},u,v,normal)=>vertex([0,1,2].map(k=>p[k]+a[k]*u*W+up[k]*v*T),normal,u,v)
  for(const i of count(n)){
    const f=frame(i/n*TAU),g=frame((i+1)/n*TAU),neg=v=>v.map(x=>-x)
    m.quad(corner(f,-1,1,f.up),corner(f,1,1,f.up),corner(g,1,1,g.up),corner(g,-1,1,g.up))
    m.quad(corner(f,1,-1,neg(f.up)),corner(f,-1,-1,neg(f.up)),corner(g,-1,-1,neg(g.up)),corner(g,1,-1,neg(g.up)))
    m.quad(corner(f,1,1,f.a),corner(f,1,-1,f.a),corner(g,1,-1,g.a),corner(g,1,1,g.a))
    m.quad(corner(f,-1,-1,neg(f.a)),corner(f,-1,1,neg(f.a)),corner(g,-1,1,neg(g.a)),corner(g,-1,-1,neg(g.a)))
  }
  b.add(F.CHROME,m)
  b.add(F.STONE,plinth(fine,1.15,.5))
  b.add(F.STEEL,box(0,.72,0,.5,.5,.3,fine?{bevel:.04}:{}))
})
export const wave=fine=>build(b=>{
  const n=fine?32:16
  for(const i of count(n)){
    const u=i/(n-1),x=(u-.5)*8.5,high=1.05+1.5*(.5-.5*Math.cos(u*TAU*1.5+.6)),deep=1+.45*Math.sin(u*TAU+1),s=fine?{}:{}
    const line=[[-1,0],[-1+deep*1.5,0],[-1+deep*1.5,.4],[-1+deep*1.44,.46],[-1+deep*.62,.43],[-1+deep*.5,.6],[-1+deep*.24,high-.07],[-1+deep*.14,high],[-1,high*.9]]
    b.add(F.WOOD,plate(line,-.055,.055,{back:true,...s}).turned(1,-Math.PI/2).moved(x,.06,0))
  }
  for(const z of [-.6,.3])b.add(F.DARK_STEEL,box(0,.1,z,8.5,.08,.1))
  b.add(F.LAMP,box(0,.05,-.2,8.3,.02,.05))
})
