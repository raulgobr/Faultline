import {vec,part,link,rot,ID,TAU,MAT as M} from '../common.js'
import {fine} from './hills-carpentry.js'
import {ZINC,STEEL,CONCRETE,box,steel,round,member} from './goldfield-parts.js'

// Where the harvest is kept. A bin is a stack of rings under a cone. Under the cone
// hangs the dust: it is the `fuel` of the structure and goes up with the first spark,
// see steelwork-fire.js, and the lid goes with it. What the rings hold runs out where
// they are torn, see goldfield-fire.js, which knows them by `grain`.
export const RING=3,LID=2.5
export function bin(id,x,z,{d=8,rings=4,color=0xffffff}={}){
  const list=[]
  for(let n=0;n<rings;n++)list.push(steel(id+n,[part(x,(n+.5)*RING,z,d,RING,d,color,M.METAL,ID,'farmBin')],2.4*d/8,[round(x,(n+.5)*RING,z,d,RING)],n?[id+(n-1)]:[],
    {hp:86,joint:.7,burst:'dust',grain:{d,h:rings*RING}}))
  const k=d/8
  list.push(steel(id+'lid',[part(x,rings*RING+LID*k/2,z,d*1.0625,LID*k,d*1.0625,color,M.METAL,ID,'farmCone')],1.3*k,[round(x,rings*RING+LID*k*.3,z,d,LID*k*.6)],[id+(rings-1)],
    {hp:48,joint:.3,fuel:5.5+d*.42,hollow:0,brittle:false}))
  return list
}
// A lattice tower with the two casings of a bucket elevator in it, in sections, with
// the head on top. `spouts` lead from it to the lids.
export function elevator(id,x,z,h,spouts){
  const list=[],n=Math.round(h/8),step=h/n,w=2.2,at=k=>[[-1,1,1,-1][k&3]*w/2+x,[-1,-1,1,1][k&3]*w/2+z]
  for(let i=0;i<n;i++){
    const y=i*step,parts=[]
    for(let k=0;k<4;k++){
      const [ax,az]=at(k),[bx,bz]=at(k+1)
      parts.push(link(vec(ax,y,az),vec(ax,y+step,az),.18,ZINC,M.METAL,'box'),link(vec(ax,y+step-.1,az),vec(bx,y+step-.1,bz),.12,ZINC,M.METAL,'box'))
      for(let j=0;j<2;j++){const up=(j+k+i)%2,a=[ax,az],b=[bx,bz];parts.push(link(vec((up?b:a)[0],y+j*step/2,(up?b:a)[1]),vec((up?a:b)[0],y+(j+1)*step/2,(up?a:b)[1]),.09,ZINC,M.METAL,'box'))}
    }
    for(const s of [-1,1])parts.push(part(x,y+step/2,z+s*.5,.42,step,.42,ZINC,M.METAL))
    for(let k=0;k<step/.6;k++)parts.push(fine(part(x+w/2+.1,y+k*.6,z,.05,.05,.5,0xb79a3a,M.METAL)))
    if(!i)parts.push(part(x,.3,z,w+1.2,.6,w+1.2,CONCRETE,M.CONCRETE))
    list.push(steel(id+i,parts,2.2,[box(x,y+step/2,z,w+.2,step,w+.2)],i?[id+(i-1)]:[],{hp:92,joint:1.4}))
  }
  list.push(steel(id+'head',[part(x,h+1.4,z,2.8,2.8,2.6,ZINC,M.METAL,ID,'farmHead'),part(x,h+3,z,.3,.34,.3,0xff3a26,M.GLOW,ID,'ball')],1.5,[box(x,h+1.2,z,2.4,2.2,2.2)],[id+(n-1)],{hp:70}))
  spouts.forEach(([to,tx,ty,tz],i)=>{
    const a=vec(x,h-.6,z),b=vec(tx,ty,tz),q=link(a,b,.3,ZINC,M.METAL,'drum')
    list.push(steel(id+'spout'+i,[q],.25,[{p:q.p,s:vec(.3,q.s.y,.3),q:q.q}],[id+'head',to],{needs:2,hp:26,joint:0,wire:true}))
  })
  return list
}
export function dryer(id,x,z,yaw=0){
  const q=rot(0,yaw)
  return steel(id,[part(x,4.7,z,3.4,9.4,3,ZINC,M.METAL,q,'farmDryer')],7.5,[{p:vec(x,4.7,z),s:vec(3.3,9.2,2.9),q}],[],{hp:130,fuel:7,joint:1})
}
// Staves of concrete in steel hoops, as high as a church tower.
export function tallSilo(id,x,z,{d=6,rings=6,h=4.2,words=null}={}){
  const list=[]
  for(let n=0;n<rings;n++){
    const parts=[part(x,(n+.5)*h,z,d,h,d,CONCRETE,M.CONCRETE,ID,'farmStave')]
    if(words&&n===rings-2)parts.push(...words)
    list.push(member(id+n,parts,17*d/6,[round(x,(n+.5)*h,z,d,h)],n?[id+(n-1)]:[],{hp:150,joint:.9,brittle:true,hollow:.18,burst:'dust',grain:{d,h:rings*h}}))
  }
  list.push(steel(id+'lid',[part(x,rings*h+1.1*d/6,z,d*1.034,2.3*d/6,d*1.034,ZINC,M.METAL,ID,'farmHood')],1.1,[round(x,rings*h+.7,z,d,1.4)],[id+(rings-1)],{hp:50,joint:.3,fuel:8}))
  // The chute for the unloader, with its ladder, up the wall.
  const chute=[]
  for(let i=0;i<rings;i++)chute.push(part(x,(i+.5)*h,z+d/2+.42,1,h,.8,ZINC,M.METAL,ID,'box'))
  for(let y=.4;y<rings*h;y+=.45)chute.push(fine(part(x,y,z+d/2+.86,.5,.05,.05,0xb79a3a,M.METAL)))
  list.push(steel(id+'chute',chute,1.6,[box(x,rings*h/2,z+d/2+.42,1,rings*h,.8)],[id+'0',id+(rings-1)],{hp:60,joint:.2}))
  return list
}
// Slurry in a concrete ring, gas under a skin of rubber.
export function digester(id,x,z,{d=18,wall=4.2,dome=6,color=0x4f6f5a,fuel=15}={}){
  const list=[],n=6
  for(let i=0;i<n;i++){
    const a=(i+.5)*TAU/n,parts=[],hulls=[]
    for(const e of [-1/3,0,1/3]){
      const b=a+e*TAU/n,q=rot(0,b),r=d/2-.15,w=TAU*(d/2)/n/3+.03,p=vec(x+Math.sin(b)*r,wall/2,z+Math.cos(b)*r)
      parts.push(part(p.x,p.y,p.z,w,wall,.3,CONCRETE,M.CONCRETE,q),part(x+Math.sin(b)*(r+.17),wall-.25,z+Math.cos(b)*(r+.17),w,.18,.06,0x5b6164,M.METAL,q))
      hulls.push({p,s:vec(w,wall,.4),q})
    }
    list.push(member(id+'wall'+i,parts,11,hulls,[],{hp:150,joint:.4,brittle:true}))
  }
  list.push(steel(id+'gas',[part(x,wall+dome/2,z,d,dome,d,color,M.PLAIN,ID,'farmDome')],1.2,[round(x,wall+dome*.3,z,d*.92,dome*.6),round(x,wall+dome*.72,z,d*.6,dome*.5)],
    range(n,i=>id+'wall'+i),{needs:4,hp:62,joint:.1,fuel,hollow:0}))
  return list
}
const range=(n,f)=>Array.from({length:n},(_,i)=>f(i))
// An open tank for slurry, a round wall of concrete.
export function pit(id,x,z,{d=20,wall=3}={}){
  const list=digester(id,x,z,{d,wall}).slice(0,-1)
  list.push(member(id+'slurry',[part(x,wall*.4,z,d-.7,wall*.8,d-.7,0x4a3f2c,M.PLAIN,ID,'barrel')],60,[round(x,wall*.4,z,d-1,wall*.8)],[],{hp:4000,joint:0}))
  return list
}
