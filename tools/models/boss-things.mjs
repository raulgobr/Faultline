import {F,Mesh,TAU,between,box,collar,counter,curve,drum,face,far,flat,lathe,merge,minus,oblong,on,onto,along,plus,rand,rod,rolled,shrunk,sides,slab,soft,spring,spun,spot,tube,vertex} from './boss-kit.mjs'

// The small things that people know the size of, made flat: x right, y up, z out.
// Bolts first: a head with six sides, with a washer where it is seen from close by.
export const bolt=(x,y,z,r,{washer=false}={})=>{
  // Small ones are a dome of twelve triangles, big ones have their flat top.
  const m=r<.03?lathe([[r,0],[r*.74,r*.7],[0,r*.82]],4):lathe([[r,0],[r*.88,r*.72],[r*.88,r*.72],[0,r*.72]],5)
  if(washer)m.add(lathe([[r*1.6,.006],[0,.006]],6))
  // Turned stands upright. Lay it so that it looks out of the surface.
  return m.turned(0,Math.PI/2).moved(x,y,z)
}
export function bolts(body,outline,z,{pitch=.4,inset=.12,r=.032,finish=F.DARK_STEEL,washer=false}={}){
  if(!body.fine)return
  const line=shrunk(counter(outline),inset),out=new Mesh()
  line.forEach((a,i)=>{
    const b=line[(i+1)%line.length],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/(pitch*1.6)))
    for(let k=0;k<n;k++)out.add(bolt(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,z,r,{washer}))
  })
  body.add(finish,out)
}
// A ring of bolts round an axis, `f` looks along it.
export function boltRing(body,f,radius,n,r=.035,{finish=F.DARK_STEEL,z=0}={}){
  if(!body.fine)return
  const out=new Mesh()
  n=Math.max(4,Math.round(n*.58))
  for(let i=0;i<n;i++){const a=TAU*(i+.5)/n;out.add(bolt(Math.cos(a)*radius,Math.sin(a)*radius,z,r))}
  body.add(finish,onto(out,f))
}
// A plate of armour with the dark gap round it, bolts, and a chain of weld along one side.
export function plate(body,f,outline,{thick=.14,bevel=.05,pitch=.42,inset=.13,r=.034,gap=.05,finish=F.OWN,z=0,round=0,washer=false}={}){
  on(body,f,b=>{
    if(gap&&b.fine)b.add(F.GAP,flat(shrunk(counter(outline),-gap),z+.012))
    b.add(finish,slab(outline,z+thick,{bevel,from:z-.03,r:round}))
    if(pitch)bolts(b,outline,z+thick,{pitch,inset,r,washer})
  })
}
// A web of plate between two joints: an outline with a thickness, nothing more.
export function web(outline,thick){
  const m=new Mesh(),points=counter(outline),n=points.length,at=([x,y],z,normal)=>vertex([x,y,z],normal,.3,.5)
  for(const e of sides)for(let i=2;i<n;i++)m.tri(...[0,i-1,i].map(k=>at(points[k],e*thick*.5,[0,0,e])))
  points.forEach((a,i)=>{
    const b=points[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]),normal=[(b[1]-a[1])/l,(a[0]-b[0])/l,0]
    m.quad(at(a,-thick*.5,normal),at(b,-thick*.5,normal),at(b,thick*.5,normal),at(a,thick*.5,normal))
  })
  return m
}
export const weld=(a,b,r=.022)=>tube([a,b],r,5)
// A handle for one glove, standing off the surface.
export const handle=(x,y,w=.3,{out=.08,r=.014,upright=false,z=0}={})=>{
  const h=w*.5,path=[[-h,0,0],[-h,0,out*.7],[-h*.86,0,out],[h*.86,0,out],[h,0,out*.7],[h,0,0]]
  const m=tube(path,r,4)
  return (upright?m.turned(2,Math.PI/2):m).moved(x,y,z)
}
// Two stringers with a rung every thirty centimetres, from y=0 up to h.
export function ladder(body,f,h,{w=.42,out=.17,finish=F.GALVANISED}={}){
  if(!body.fine)return
  on(body,f,b=>{
    const m=new Mesh()
    for(const s of sides){
      m.add(box([s*w*.5,h*.5,out],[.022,h,.06]))
      for(let y=.25;y<h;y+=1.5)m.add(box([s*w*.5,y,out*.5],[.03,.07,out]))
    }
    for(let y=.15;y<h-.05;y+=.3)m.add(rod([-w*.5,y,out],[w*.5,y,out],.017,3,false))
    b.add(finish,m)
  })
}
// Steps of bent bar, for a climb without a ladder.
export function rungs(body,f,n,{w=.36,pitch=.32,finish=F.GALVANISED}={}){
  if(!body.fine)return
  const m=new Mesh()
  for(let i=0;i<n;i++)m.add(handle(0,i*pitch,w,{out:.12,r:.016}))
  body.add(finish,onto(m,f))
}
// Posts, two rails and a toe board along a path on a deck. `up` points away from it.
export function railing(body,path,{h=1.02,up=[0,1,0],pitch=1.3,finish=F.YELLOW,r=.022}={}){
  const m=new Mesh(),high=(p,k)=>plus(p,up,h*k),n=body.fine?5:3
  for(let i=0;i+1<path.length;i++){
    const [a,b]=[path[i],path[i+1]],count=Math.max(1,Math.round(far(a,b)/pitch))
    for(let k=i?1:0;k<=count;k++){
      const p=between(a,b,k/count)
      if(!body.fine&&k%2&&k<count)continue
      m.add(rod(p,high(p,1),r,n,false))
      if(body.fine)m.add(rod(plus(p,up,-.01),plus(p,up,.02),.055,5))
    }
  }
  m.add(tube(path.map(p=>high(p,1)),r*1.1,n))
  if(body.fine)m.add(tube(path.map(p=>high(p,.52)),r*.8,n))
  body.add(finish,m)
}
// A door for the crew: frame, gap, leaf, two hinges, a lever and its label.
export function hatch(body,f,w,h,{finish=F.OWN,wheel=false,label=true,z=0}={}){
  if(!body.fine)return body.add(finish,onto(slab(oblong(w,h,.08),z+.05,{bevel:.02,from:z-.02}),f))
  on(body,f,b=>{
    b.add(finish,slab(oblong(w+.18,h+.18,.12),z+.035,{bevel:.015,from:z-.02}))
    b.add(F.GAP,flat(oblong(w+.045,h+.045,.09),z+.037))
    b.add(finish,slab(oblong(w,h,.08),z+.075,{bevel:.018,from:z}))
    bolts(b,oblong(w+.18,h+.18,.12),z+.035,{pitch:.4,inset:.045,r:.018})
    for(const s of sides)b.add(F.DARK_STEEL,rod([-w*.5-.03,s*h*.3-.07,z+.08],[-w*.5-.03,s*h*.3+.07,z+.08],.026,5),box([-w*.5+.06,s*h*.3,z+.082],[.16,.08,.014]))
    if(wheel)b.add(F.STEEL,ring([0,0,z+.17],w*.27,.016,12),rod([0,0,z+.07],[0,0,z+.18],.028,7),box([0,0,z+.165],[w*.52,.022,.016]),box([0,0,z+.165],[.022,w*.52,.016]))
    else b.add(F.STEEL,handle(w*.3,0,.2,{out:.06,r:.012,upright:true,z:z+.075}),box([w*.3,-.16,z+.09],[.05,.12,.03]))
    if(label)b.add(F.WHITE,box([-w*.08,h*.3,z+.077],[w*.4,.07,.006]))
  })
}
export const ring=(p,radius,r,n=10,k=4)=>tube(Array.from({length:n+1},(_,i)=>[p[0]+Math.cos(TAU*i/n)*radius,p[1]+Math.sin(TAU*i/n)*radius,p[2]]),r,k)
// Slanted blades in a frame, black behind them.
export function louvres(body,f,w,h,n,{finish=F.OWN,blade=F.DARK_STEEL,back=F.GAP,deep=.12,rim=.07}={}){
  on(body,f,b=>{
    if(back!==null)b.add(back,flat(oblong(w-rim,h-rim),.01))
    b.add(finish,...sides.flatMap(s=>[box([s*(w-rim)*.5,0,deep*.5],[rim,h,deep]),box([0,s*(h-rim)*.5,deep*.5],[w-rim*2,rim,deep])]))
    const m=new Mesh(),count=b.fine?n:Math.ceil(n*.5),step=(h-rim*2)/count,lean=.7
    for(let i=0;i<count;i++){
      const y=-h*.5+rim+(i+.5)*step,l=Math.min(deep*.95,step*1.1)
      m.add(box([0,0,0],[w-rim*2,.014,l]).turned(0,lean).moved(0,y,deep*.5))
    }
    b.add(blade,m)
    bolts(b,oblong(w,h),deep,{pitch:.5,inset:rim*.5,r:.016})
  })
}
// A hydraulic cylinder from a to b: end caps held by tie rods, ports, a gland and the
// polished rod with its eye. `share` is how much of the way the cylinder takes. Thin ones
// leave out what nobody can see on them.
export function ram(body,a,b,r,{share=.58,finish=F.OWN,bore=.5,eyes=true,hoses=true,side}={}){
  const l=far(a,b),f=along(a,b,side),big=r>.15,n=body.fine?big?12:8:7
  on(body,f,k=>{
    const y=t=>[0,t,0],end=l*share
    k.add(finish,rod(y(.02),y(end),r,n,!k.fine))
    k.add(F.CHROME,rod(y(end-.02),y(l-(eyes?r*.6:0)),r*bore,k.fine?big?10:6:5,false))
    if(!k.fine)return
    const cap=(from,to)=>spun(y(from),y(to),[[0,0],[r*1.2,0],[r*1.2,0],[r*1.2,to-from],[r*1.2,to-from],[r*bore,to-from]],n)
    k.add(F.DARK_STEEL,cap(0,.16),cap(end-.16,end))
    k.add(F.RUBBER,rod(y(end),y(end+.05),r*bore*1.35,n))
    if(eyes)k.add(F.DARK_STEEL,rod([-r*.7,l-r*.2,0],[r*.7,l-r*.2,0],r*.72,big?10:7),rod([-r*.7,0,0],[r*.7,0,0],r*.72,big?10:7))
    if(big){
      const ties=new Mesh()
      for(let i=0;i<6;i++){
        const w=TAU*(i+.5)/6,x=Math.cos(w)*r*1.08,z=Math.sin(w)*r*1.08
        ties.add(rod([x,.14,z],[x,end-.14,z],r*.07,4,false),rod([x,end,z],[x,end+.035,z],r*.13,5))
      }
      k.add(F.STEEL,ties)
    }
    if(!hoses)return
    const o=r*1.2
    k.add(F.RUBBER,tube(curve([[0,end-.1,o*.9],[0,end-.14,o+.1],[.02,end*.5,o+.07],[0,.2,o+.1],[0,.09,o*.9]],big?3:2),big?.03:.02,big?6:4))
  })
}
// Cables side by side along a path of surface points, held by clamps.
export function loom(body,points,{n=4,r=.028,across=[1,0,0],out=[0,0,1],clamp=1.1,finish=F.RUBBER}={}){
  const count=body.fine?n:1,path=curve(points,body.fine?2:1),wide=(n-1)*r*2.15
  for(let i=0;i<count;i++){
    const d=count>1?(i/(n-1)-.5)*wide:0,rr=body.fine?r*(.82+.3*((i*7)%3)/2):r*n*.5
    body.add(i%4===2&&body.fine?F.ORANGE:finish,tube(path.map(p=>plus(plus(p,across,d),out,rr)),rr,body.fine?4:3))
  }
  if(!body.fine)return
  let gone=clamp*.5
  for(let i=1;i<path.length;i++){
    gone+=far(path[i-1],path[i])
    if(gone<clamp)continue
    gone=0
    const t=minus(path[i],path[i-1]),f=face(path[i],across,t)
    // The clamp lies over the cables, whichever way the frame turned out.
    const s=f.n[0]*out[0]+f.n[1]*out[1]+f.n[2]*out[2]<0?-1:1
    body.add(F.STEEL,onto(box([0,0,s*r*1.1],[wide+r*3.2,.055,r*2.5]),f))
  }
}
// A work light that always burns: a housing with fins, a hood and a guard of wire.
export function worklight(body,f,s=.24){
  on(body,f,b=>{
    b.add(F.DARK_STEEL,soft([0,0,s*.3],[s*1.35,s*.86,s*.6],.02))
    b.add(F.LAMP,flat(oblong(s*1.1,s*.62),s*.61))
    if(!b.fine)return
    b.add(F.DARK_STEEL,box([0,s*.46,s*.7],[s*1.4,.012,s*.5]))
    b.add(F.STEEL,...[-.2,.2].map(x=>rod([x*s*1.2,-s*.4,s*.68],[x*s*1.2,s*.4,s*.68],.01,3,false)),rod([-s*.6,0,s*.68],[s*.6,0,s*.68],.01,3,false))
  })
}
// A box on a wall with a lid, four screws and glands for its cables below.
export function junction(body,f,w,h,d=.13,{finish=F.GREY,cables=2}={}){
  if(!body.fine)return
  on(body,f,b=>{
    b.add(finish,soft([0,0,d*.5],[w,h,d],.02))
    b.add(F.STEEL,box([0,0,d+.004],[w*.86,.02,.012]))
    for(let i=0;i<cables;i++){
      const x=(i-(cables-1)*.5)*w*.26
      b.add(F.RUBBER,tube(curve([[x,-h*.5,d*.5],[x,-h*.5-.16,d*.5],[x*1.3,-h*.5-.32,.02]],2),.018,4))
    }
    b.add(F.YELLOW,flat([[-.045,-.03],[.045,-.03],[0,.05]],d+.021))
  })
}

// Letters of a stencil, drawn with straight strokes on a field four wide and six high.
const font={A:'0004 0426 2644 4440 0242',B:'0006 0636 3645 4544 4433 3303 3342 4241 4130 3000',C:'4516 1605 0501 0110 1041',D:'0006 0626 2644 4442 4220 2000',
  E:'4000 0006 0646 0333',F:'0006 0646 0333',G:'4516 1605 0501 0110 1030 3042 4223',H:'0006 4046 0343',I:'2026',K:'0006 0246 1340',L:'0600 0040',M:'0006 0623 2346 4640',
  N:'0006 0640 4046',O:'1030 3041 4145 4536 3616 1605 0501 0110',P:'0006 0636 3645 4544 4433 3303',R:'0006 0636 3645 4544 4433 3303 2340',S:'4536 3616 1605 0504 0413 1333 3342 4241 4130 3010 1001',
  T:'0646 2026',U:'0601 0110 1030 3041 4146',V:'0620 2046',W:'0610 1023 2330 3046',X:'0046 0640',Y:'0623 2346 2320',Z:'0646 4600 0040',
  0:'1030 3041 4145 4536 3616 1605 0501 0110',1:'1526 2620 1030',2:'0516 1636 3645 4544 4400 0040',3:'0516 1636 3645 4544 4433 3342 4241 4130 3010 1001',
  4:'3036 3602 0242',5:'4606 0603 0333 3342 4241 4130 3010 1001',6:'4536 3616 1605 0501 0110 1030 3041 4142 4233 3303',7:'0646 4610',8:'1636 3645 4544 4433 3313 1304 0405 0516 1302 0201 0110 1030 3041 4142 4233',9:'4303 0305 0516 1636 3645 4541 4130 3010','-':'0343','/':'0046'}
export function text(words,size,{x=0,y=0,z=0,bold=.85,align=0}={}){
  const m=new Mesh(),k=size/6,step=5.4*k,wide=words.length*step-1.4*k,w=bold*k*.5
  ;[...words].forEach((c,i)=>{
    for(const stroke of (font[c]??'').split(' ').filter(Boolean)){
      const [a,b,d,e]=[...stroke].map(Number),px=x+i*step-wide*(.5+align*.5),dx=(d-a)*k,dy=(e-b)*k,l=Math.hypot(dx,dy)||1
      const u=[dx/l*w,dy/l*w],v=[-u[1],u[0]],p=[px+a*k-u[0],y+(b-3)*k-u[1]],q=[px+d*k+u[0],y+(e-3)*k+u[1]]
      m.quad(...[[p[0]-v[0],p[1]-v[1]],[q[0]-v[0],q[1]-v[1]],[q[0]+v[0],q[1]+v[1]],[p[0]+v[0],p[1]+v[1]]].map(([s,t])=>vertex([s,t,z],[0,0,1],.3,.5)))
    }
  })
  return m
}
// Black and yellow bars across a strip, cut off at its ends.
export function stripes(w,h,bar=.18,z=0){
  const out=[new Mesh(),new Mesh()],slant=h*.8
  for(let i=0,x=-w*.5-slant;x<w*.5;i++,x+=bar){
    let points=[[x,-h*.5],[x+bar,-h*.5],[x+bar+slant,h*.5],[x+slant,h*.5]]
    for(const s of sides)points=trim(points,s,w*.5)
    if(points.length<3)continue
    const c=points.map(([a,b])=>vertex([a,b,z],[0,0,1],.3,.5))
    for(let k=2;k<c.length;k++)out[i&1].tri(c[0],c[k-1],c[k])
  }
  return out
}
function trim(points,s,at){
  const out=[]
  points.forEach((a,i)=>{
    const b=points[(i+1)%points.length],p=at-a[0]*s,q=at-b[0]*s
    if(p>=0)out.push(a)
    if(p*q<0){const t=p/(p-q);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}
  })
  return out
}
export function hazard(body,f,w,h,bar=.18,z=.012,way=m=>m){
  const [yellow,black]=stripes(w,h,bar,z)
  body.add(F.YELLOW,onto(way(yellow),f)).add(F.BLACK,onto(way(black),f))
}
// A small enamel plate: coloured head, white field, two lines nobody can read.
export function label(body,f,w=.26,h=.18,head=F.ORANGE){
  if(!body.fine)return
  on(body,f,b=>b.add(F.WHITE,slab(oblong(w,h),.008,{bevel:.003,from:0})).add(head,flat(oblong(w*.92,h*.3,0,0,h*.29),.0095))
    .add(F.BLACK,flat(oblong(w*.7,h*.06,0,0,-h*.02),.0095),flat(oblong(w*.8,h*.06,0,0,-h*.18),.0095),flat(oblong(w*.5,h*.06,0,-w*.1,-h*.33),.0095)))
}
// Dust and mud: a torn edge along a strip, from y=0 up to about h.
export function dirt(w,h,{z=.012,step=.16,down=0}={}){
  const m=new Mesh(),n=Math.max(2,Math.round(w/step))
  let before=null
  for(let i=0;i<=n;i++){
    const x=-w*.5+w*i/n,y=h*(.25+.75*rand()**1.6),pair=[vertex([x,-down,z],[0,0,1],.3,.5),vertex([x,y,z],[0,0,1],0,.5)]
    if(before)m.quad(before[0],pair[0],pair[1],before[1])
    before=pair
  }
  return m
}
export {spring,rolled,drum,rod,tube,curve,box,soft,slab,flat,oblong,merge,spun,spot,collar,on,face,along}
