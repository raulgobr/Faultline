// What is laid onto the skin of an animal: eyes, ears, hooves, claws, tusks and
// antlers. Pieces are [finish, bone, triangles], corners [x, y, z, nx, ny, nz].
import {FINISH as F} from '../../src/game/finishes.js'
import {BONE,KINDS} from '../../src/game/wildlife-kinds.js'
import {TABLES} from './animals-tables.mjs'
import {eyeOf} from './animals-bodies.mjs'

const at=([f,y,x=0])=>[x,y,-f]
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b,t=1)=>a.map((v,i)=>v+b[i]*t)
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)}
// A grid of points (rows of equal length) as smooth triangles, closed across if asked.
function sheet(rows,{closed=false,flip=false}={}){
  const m=rows.length,n=rows[0].length,out=[],P=(i,j)=>rows[Math.max(0,Math.min(m-1,i))][closed?(j+n)%n:Math.max(0,Math.min(n-1,j))]
  const N=(i,j)=>{
    let v=cross(sub(P(i,j+1),P(i,j-1)),sub(P(i+1,j),P(i-1,j)))
    if(Math.hypot(...v)<1e-10)v=cross(sub(P(i===0?1:m-2,j+1),P(i===0?1:m-2,j-1)),sub(P(1,j),P(0,j)))
    v=unit(v)
    return flip?v.map(x=>-x):v
  }
  for(let i=0;i<m-1;i++)for(let j=0;j<(closed?n:n-1);j++){
    const q=[[i,j],[i,j+1],[i+1,j+1],[i+1,j]].map(([a,b])=>[...P(a,b),...N(a,closed?(b+n)%n:b)])
    const tris=flip?[[0,2,1],[0,3,2]]:[[0,1,2],[0,2,3]]
    for(const t of tris){
      const [a,b,c]=t.map(k=>q[k])
      if(Math.hypot(...cross(sub(b.slice(0,3),a.slice(0,3)),sub(c.slice(0,3),a.slice(0,3))))>1e-9)out.push(a,b,c)
    }
  }
  return out
}
const mirrored=list=>{
  const out=[]
  for(let i=0;i<list.length;i+=3)for(const k of [0,2,1]){const [x,y,z,a,b,c]=list[i+k];out.push([-x,y,z,-a,b,c])}
  return out
}
function ball(c,r,rows,around,shape=[1,1,1]){
  const list=[]
  for(let i=0;i<=rows;i++){
    const a=Math.PI*i/rows
    list.push(Array.from({length:around},(_,j)=>{
      const b=2*Math.PI*j/around
      return [c[0]+r*shape[0]*Math.cos(a),c[1]+r*shape[1]*Math.sin(a)*Math.cos(b),c[2]+r*shape[2]*Math.sin(a)*Math.sin(b)]
    }))
  }
  return sheet(list,{closed:true})
}
// A tube along points [x, y, z, radius].
function tube(points,sides,tip=true){
  const rows=points.map((p,i)=>{
    const t=unit(sub((points[i+1]??p).slice(0,3),(points[i-1]??p).slice(0,3))),u=unit(cross(t,Math.abs(t[1])<.8?[0,1,0]:[1,0,0])),v=cross(t,u)
    return Array.from({length:sides},(_,j)=>{
      const a=2*Math.PI*j/sides
      return [0,1,2].map(q=>p[q]+p[3]*(Math.cos(a)*u[q]+Math.sin(a)*v[q]))
    })
  })
  if(tip)rows.push(Array.from({length:sides},()=>points.at(-1).slice(0,3)))
  return sheet(rows,{closed:true,flip:true})
}
// A line through a few points, with more of them in between.
function bent(points,steps){
  const out=[],n=points.length
  for(let i=0;i<n-1;i++)for(let k=0;k<(i===n-2?steps+1:steps);k++){
    const [a,b,c,d]=[points[Math.max(0,i-1)],points[i],points[i+1],points[Math.min(n-1,i+2)]],t=k/steps
    out.push(b.map((_,q)=>.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t*t+(3*b[q]-a[q]-3*c[q]+d[q])*t*t*t)))
  }
  return out
}
const profile={
  leaf:u=>Math.sin(Math.PI*Math.min(1,.16+.84*u**.82))**.72*(u<.12?.75+u*2:1),
  long:u=>Math.sin(Math.PI*Math.min(1,.17+.83*u**.9))**.55,
  point:u=>(1-u)**.72*(.86+.5*u),
  round:u=>Math.sqrt(Math.max(0,1-u**2.4))
}
function ear(kind,[rows,across]){
  const {joints:j}=KINDS[kind],{wide,cup,shape}=TABLES[kind].ear,root=at(j.ear),tip=at(j.earTip),way=sub(tip,root),l=Math.hypot(...way),t=way.map(v=>v/l)
  // The opening looks forward and to the side.
  const out=shape==='point'?.35:shape==='round'?.25:.62,look=unit(sub([out,0,-1],t.map(v=>v*(out*t[0]-t[2])))),side=cross(t,look)
  const half=profile[shape],thick=wide*.09
  const layer=back=>Array.from({length:rows+1},(_,i)=>{
    const u=i/rows,w=Math.max(wide*half(u),1e-4),lean=l*.10*Math.sin(u*Math.PI)*(shape==='leaf'||shape==='long'?1:.5)
    return Array.from({length:across+1},(_,k)=>{
      const v=k/across*2-1,curl=cup*(1-u*.45),edge=Math.sqrt(Math.max(0,1-v*v)),a=v*curl*1.5,x=w*Math.sin(a)/Math.max(.3,curl*1.5),d=w*(1-Math.cos(a))*1.1
      return add(add(add(root,t,u*l-(u===0?l*.12:0)),side,x),look,d-lean-(back?thick*(1+(1-u))*edge+1e-4:0))
    })
  })
  return {inside:sheet(layer(false)),outside:sheet(layer(true),{flip:true})}
}
function hoof(ankle,toe,b,fine){
  // Two claws, each a wedge that leans forward, and two small ones behind.
  const way=[0,0,Math.sign(toe[2]-ankle[2])],h=b*2.05,long=b*2.75,out=[]
  for(const s of [-1,1]){
    const c=[toe[0]+s*b*.56,0,toe[2]-way[2]*b*.35]
    const ring=(y,w,front,back)=>Array.from({length:fine},(_,k)=>{
      const a=2*Math.PI*k/fine,sx=Math.cos(a),sz=Math.sin(a),inner=sx*s<0?.62:1
      return [c[0]+sx*w*.52*inner,y,c[2]+way[2]*(sz>0?sz**.8*front:-((-sz)**.9)*back)]
    })
    const rows=[ring(h*1.02,b*.86,b*.55,b*.8),ring(h*.55,b*1.02,long*.42,b*1.0),ring(.002,b*1.12,long*.68,b*1.15),ring(0,b*.9,long*.6,b*.95),ring(0,1e-4,1e-4,1e-4)]
    out.push(...sheet(rows,{closed:true,flip:way[2]<0}))
    if(fine>6)out.push(...ball([ankle[0]+s*b*.62,ankle[1]-b*.35,ankle[2]-way[2]*b*1.0],b*.40,4,6,[.75,1.25,.8]))
  }
  return out
}
function claws(fetlock,toe,b,s,flat,sides){
  const long=Math.hypot(toe[1]-fetlock[1],toe[2]-fetlock[2]),h=flat?.05*s:.032*s,n=flat?5:4,out=[]
  for(let i=0;i<n;i++){
    const u=n===5?(i-2)/2:(i-1.5)/1.5,q=1-Math.abs(u)*.55,x=toe[0]+u*b*.82,z=toe[2]+long*(.36-.2*q)-long*(flat?.2:.3),l=flat?.052*s:.022*s,r=flat?.0088*s:.006*s
    out.push(...tube([[x,h*.72,z+l*.3,r],[x+u*l*.1,h*.70,z-l*.35,r*.85],[x+u*l*.16,h*.36,z-l*.85,r*.45]],sides))
  }
  return out
}
// Main beam, brow, bay and tray tines and a crown, in metres on the stag's head.
const BEAM=[[.955,1.725,.052,.027],[.925,1.84,.125,.0235],[.85,2.0,.245,.0205],[.795,2.17,.335,.0185],[.795,2.33,.372,.016],[.84,2.47,.352,.0115],[.885,2.575,.315,.004]]
const TINES=[
  [[.958,1.762,.075,.0165],[1.045,1.785,.105,.014],[1.135,1.845,.128,.0105],[1.185,1.955,.13,.0035]],
  [[.925,1.835,.13,.013],[1.01,1.872,.175,.0115],[1.085,1.955,.20,.0035]],
  [[.845,2.01,.255,.0145],[.925,2.045,.315,.0125],[.995,2.135,.345,.0035]],
  [[.795,2.30,.37,.014],[.875,2.395,.425,.0115],[.925,2.52,.435,.0035]],
  [[.80,2.36,.372,.013],[.745,2.46,.405,.0105],[.715,2.585,.39,.0035]]
]
function antlers(steps,sides){
  const line=(list,m=1)=>tube(bent(list.map(([f,y,x,r])=>[x,y,-f,r*m]),steps),sides)
  const out=[...line(BEAM),...TINES.flatMap(t=>line(t))]
  if(sides>5)out.push(...tube([[.95,1.715,.05,.026],[.953,1.728,.054,.037],[.95,1.742,.062,.034],[.948,1.752,.066,.026]].map(([f,y,x,r])=>[x,y,-f,r]),sides,false))
  return out
}
function tusks(sides){
  const low=[[.945,.392,.040,.0085],[.957,.418,.056,.0075],[.950,.446,.063,.0055],[.934,.468,.062,.0015]],high=[[.905,.408,.045,.008],[.912,.418,.062,.007],[.905,.436,.069,.002]]
  return [low,high].flatMap(l=>tube(bent(l.map(([f,y,x,r])=>[x,y,-f,r]),2),sides))
}
// `level` 0 is the close one.
export function detailsOf(kind,level){
  const {joints:j,tall:s,cloven,flat}=KINDS[kind],t=TABLES[kind],e=eyeOf(kind),out=[]
  const both=(finish,bone,list)=>{
    const [r,l]=Array.isArray(bone)?bone:[bone,bone]
    out.push([finish,r,list],[finish,l,mirrored(list)])
  }
  const {head,jaw,earR,earL,hoofR,hoofL,footR,footL}=BONE
  both(F.GLOSS_BLACK,head,ball([e[0]-t.eye*.12,e[1],e[2]],t.eye,...[[8,14],[4,7],[2,4]][level]))
  const {inside,outside}=ear(kind,[[9,8],[4,4],[2,2]][level])
  both(F.SKIN,[earR,earL],inside)
  if(level<2)both(F.FUR,[earR,earL],outside)
  if(cloven){
    const fine=[12,6,4][level]
    if(level<2)both(F.HORN,[hoofR,hoofL],hoof(at(j.fetlock),at(j.toe),t.fore[13][1],fine))
    if(level<2)both(F.HORN,[footR,footL],hoof(at(j.ankle),at(j.hindToe),t.rear[11][1],fine))
  }else if(level===0&&kind!=='hare'){
    both(F.HORN,[hoofR,hoofL],claws(at(j.fetlock),at(j.toe),t.fore[13][1],s,flat,flat?6:5))
    both(F.HORN,[footR,footL],claws(at(j.ankle),at(j.hindToe),t.rear[11][1],s,flat,flat?6:5))
  }
  if(kind==='stag')both(F.HORN,head,antlers(...[[4,9],[2,5],[1,3]][level]))
  if(kind==='boar'&&level<2)both(F.HORN,jaw,tusks([7,4][level]))
  return out
}
