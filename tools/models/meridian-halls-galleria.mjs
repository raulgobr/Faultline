import {F,SIDES,TAU,facing,k,model,pipe,rod,sheet,steps} from './terminal-kit.mjs'
import {ARCADE,vaultAt} from '../../src/game/areas/meridian-halls-arcade.js'
import {between} from './meridian-halls-lines.mjs'

// The Galleria: shops, walkways, vault and fronts of one bay, see meridian-halls-galleria.js.
const {bay:BAY,nave:NAVE,walk:WALK,deep:DEEP,floor:UP,top:TOP,spring:SPRING}=ARCADE,H=BAY/2
const wall=(m,f,x0,x1,y0,y1,z,s)=>m.put(f,facing(sheet([x0,x1],[y0,y1],(x,y)=>[x,y,z]),[0,0,s]))
const flank=(m,f,x,y0,y1,z0,z1,s)=>m.put(f,facing(sheet([z0,z1],[y0,y1],(z,y)=>[x,y,z]),[s,0,0]))
const deck=(m,f,x0,x1,y,z0,z1,s=1)=>m.put(f,facing(sheet([x0,x1],[z0,z1],(x,z)=>[x,y,z]),[0,s,0]))

// ---- a shop: front with a wide open door, room, and what it sells ----
function shop(goods){
  const m=model(),z=NAVE,back=DEEP-3.4,top=4.5,w=H-.36,door=1.15
  // Pilasters of dark wood, a board for the name and a lamp under it.
  for(const s of SIDES){
    m.slab(F.WOOD,s*H-.36,s*H+.36,0,top,z-.12,z+.3,.03)
    m.crate(F.BRASS,s*H-.4,s*H+.4,.0,.16,z-.16,z,'y-z+');m.crate(F.BRASS,s*H-.4,s*H+.4,top-.62,top-.5,z-.18,z,'z+')
  }
  m.slab(F.OWN,-w,w,3.32,4.1,z-.1,z+.06,.03);m.crate(F.LAMP,-w+.2,w-.2,3.26,3.3,z-.16,z-.02)
  m.crate(F.BRASS,-w,w,4.1,4.18,z-.2,z+.06)
  for(const s of SIDES){
    const [a,b]=s<0?[-w,-door]:[door,w]
    m.crate(F.WOOD,a,b,.0,.46,z-.04,z+.1);m.crate(F.BRASS,a,b,.46,.5,z-.06,z+.1)
    for(const e of SIDES)m.put(F.CLEAR,facing(sheet([a,b],[.5,3.3],(x,y)=>[x,y,z+.02+e*.008]),[0,0,e]))
    for(const x of [a+(b-a)*.5,s*door])m.crate(F.BRASS,x-.03,x+.03,.46,3.3,z-.02,z+.06)
    // The stage behind the window.
    m.slab(F.CREAM,Math.min(a,b)+.1,Math.max(a,b)-.1,0,.44,z+.12,z+1.25,.02)
  }
  deck(m,F.WOOD,-w,w,.012,z,back);deck(m,F.CERAMIC,-w,w,top-.02,z,back,-1)
  wall(m,F.OWN,-w,w,0,top,back,-1)
  for(const s of SIDES)flank(m,F.OWN,s*w,0,top,z,back,-s)
  for(const s of SIDES)for(const zz of [1.6,5,8.4])m.crate(F.LAMP,s*1.9-.5,s*1.9+.5,top-.08,top-.04,z+zz-.1,z+zz+.1)
  goods(m,z,back,w)
  return m
}
// A tailor's bust on its brass stand, in a dress with a wide hem or in a jacket.
const BUST=[[.15,.8],[.175,.86],[.172,.96],[.128,1.1],[.15,1.24],[.17,1.36],[.165,1.44],[.11,1.5],[.055,1.54],[.05,1.62],[0,1.63]]
const DRESS=[[.33,.34],[.31,.38],[.2,.86],[.18,.98],[.138,1.1],[.162,1.24],[.182,1.36],[.172,1.43]]
const JACKET=[[.2,.74],[.196,.8],[.19,.98],[.16,1.1],[.178,1.24],[.196,1.36],[.19,1.43],[.14,1.49]]
const flat=(profile,n=14)=>k.spin(profile,n).map(v=>{v[2]*=.68;v[5]/=.68})
const mannequin=(m,x,z,y,f,jacket=0)=>{
  const at=mesh=>mesh.moved(x,y,z)
  m.put(F.CANVAS,at(flat(BUST))).put(f,at(flat(jacket?JACKET:DRESS)))
  m.put(F.BRASS,at(k.spin([[.19,0],[.19,.02],[.03,.05],[.018,.1],[.018,.82]],10)),at(k.ball(.035,8,5).moved(0,1.66,0)))
  for(const s of SIDES)if(jacket)m.put(f,at(k.pod([s*.205,1.4,0],[.11,.14,.13],.8,8,5)),at(rod([s*.215,1.4,0],[s*.25,.86,.03],.045,7)))
}
const STUFF=[F.OWN,F.CREAM,F.BLUE,F.GREEN,F.ORANGE,F.CERAMIC,F.SAND,F.TERRACOTTA]
// Rails with clothes, tables with folded ones, figures in the window.
function wear(m,z,back,w){
  for(const s of SIDES){
    mannequin(m,s*2,z+.65,.44,s<0?F.OWN:F.BLUE);mannequin(m,s*3.3,z+.7,.44,s<0?F.CANVAS:F.OWN,1)
    for(const zz of [3,6.2]){
      m.rod(F.BRASS,[s*(w-.5),1.6,z+zz-1.2],[s*(w-.5),1.6,z+zz+1.2],.02,6)
      for(let i=0;i<11;i++){const c=STUFF[(i*3+zz*2|0)%STUFF.length];m.crate(c,Math.min(s*(w-.28),s*(w-.74)),Math.max(s*(w-.28),s*(w-.74)),.62+.1*(i%3),1.55,z+zz-1.1+i*.2,z+zz-1.02+i*.2)}
    }
  }
  for(const zz of [2.8,5.6]){
    m.slab(F.WOOD,-.9,.9,.78,.84,z+zz-.5,z+zz+.5,.02);for(const s of SIDES)m.crate(F.BRASS,s*.8-.03,s*.8+.03,0,.78,z+zz-.4,z+zz+.4)
    for(let i=0;i<8;i++)m.slab(STUFF[(i+zz|0)%STUFF.length],-.8+(i%4)*.42,-.46+(i%4)*.42,.84,.94+.06*(i%3),z+zz-.42+(i>>2)*.44,z+zz-.08+(i>>2)*.44,.02)
  }
  counter(m,back)
}
function counter(m,back,f=F.OWN){
  m.slab(f,-1.5,1.5,0,.95,back-1.7,back-1.1,.03);m.slab(F.STONE,-1.6,1.6,.95,1,back-1.78,back-1.02,.01)
  m.slab(F.GLOSS_BLACK,.5,.9,1,1.3,back-1.5,back-1.4,.01);wall(m,F.OWN,-1.9,1.9,1.4,3.4,back-.03,-1)
  m.put(F.BRASS,k.spin([[.32,0],[.34,.06],[.02,.1]],14).moved(0,2.4,back-.06))
}
const shelves=(m,x0,x1,y0,z,rows,fill)=>{
  m.crate(F.WOOD,x0,x1,y0,y0+rows*.42,z-.02,z,'z+')
  for(let r=0;r<=rows;r++)m.crate(F.WOOD,x0,x1,y0+r*.42-.03,y0+r*.42,z-.32,z,'z+')
  for(const x of [x0,x1])m.crate(F.WOOD,x-.03,x+.03,y0,y0+rows*.42,z-.32,z,'z+')
  for(let r=0;r<rows;r++)fill(y0+r*.42,r)
}
// Books and toys: full shelves on three walls and a big table.
function books(m,z,back,w){
  const spines=(x0,x1,zz)=>(y,r)=>{for(let x=x0+.06,i=0;x<x1-.12;i++){const t=.1+.09*((i*7+r*5)%4);m.crate(STUFF[(i*5+r*3)%STUFF.length],x,x+t-.012,y,y+.24+.03*((i+r)%4),zz-.27,zz-.04,'y-z+');x+=t}}
  shelves(m,-w+.1,-1.95,.1,back-.02,7,spines(-w+.1,-1.95,back-.02));shelves(m,1.95,w-.1,.1,back-.02,7,spines(1.95,w-.1,back-.02))
  for(const s of SIDES){
    const side=model();shelves(side,-2.6,2.6,.1,0,6,(y,r)=>{for(let x=-2.5,i=0;x<2.4;i++){const t=.16+.1*((i*5+r*3)%4);side.crate(STUFF[(i*3+r*7)%STUFF.length],x,x+t-.014,y,y+.25+.03*((i+r)%4),-.27,-.04,'y-z+');x+=t}})
    m.add(side.at({at:[s*(w-.02),0,z+5.2],yaw:s*Math.PI/2}))
    for(let i=0;i<5;i++)m.slab(STUFF[(i*3+(s+1))%STUFF.length],s*(1.7+i*.45)-.17,s*(1.7+i*.45)+.17,.44,.9+.12*(i%3),z+.5,z+.56,.01)
  }
  m.slab(F.WOOD,-1.1,1.1,.7,.78,z+2.6,z+4.6,.02);m.slab(F.WOOD,-.8,.8,0,.7,z+3,z+4.2,.02)
  for(let i=0;i<12;i++)m.slab(STUFF[(i*5+1)%STUFF.length],-1+(i%4)*.52,-.62+(i%4)*.52,.78,.86+.07*((i*3)%4),z+2.72+(i/4|0)*.62,z+3.2+(i/4|0)*.62,.01)
  counter(m,back,F.GREEN)
}
// A coffee house: counter with a display, a machine of brass, tables.
function cafe(m,z,back,w){
  m.slab(F.WOOD,-3.1,3.1,0,1.05,back-2.2,back-1.5,.03);m.slab(F.STONE,-3.2,3.2,1.05,1.1,back-2.3,back-1.42,.01)
  for(const e of SIDES)m.put(F.CLEAR,facing(sheet([-2.9,.2],[1.1,1.55],(x,y)=>[x,y,back-2.2+e*.006]),[0,0,e]))
  for(let i=0;i<9;i++)m.put([F.SAND,F.TERRACOTTA,F.CREAM][i%3],k.pod([-2.7+i*.33,1.18,back-2],[.24,.14,.24],.8,8,4))
  m.slab(F.BRASS,.8,1.9,1.1,1.62,back-2,back-1.55,.05);m.put(F.BRASS,k.spin([[.2,1.62],[.22,1.7],[.1,1.9],[.03,1.95],[.05,2.02],[0,2.08]],14).moved(1.35,0,back-1.78))
  shelves(m,-w+.2,w-.2,1.5,back-.02,3,(y,r)=>{for(let i=0;i<20;i++)m.put([F.GREEN,F.CREAM,F.TERRACOTTA,F.BRASS][(i+r)%4],k.spin([[.07,0],[.07,.18],[.03,.24],[.03,.3]],7).moved(-w+.45+i*.4,y,back-.18))})
  for(const [x,zz] of [[-2.9,2.6],[2.9,2.6],[-2.9,5.6],[2.9,5.6],[-.2,4.2]]){
    m.put(F.STONE,k.spin([[.4,.72],[.42,.74],[.4,.76],[0,.76]],18).moved(x,0,z+zz));m.put(F.BRASS,k.spin([[.24,0],[.24,.03],[.04,.06],[.035,.72]],12).moved(x,0,z+zz))
    for(let i=0;i<3;i++){const a=i/3*TAU+x;m.add(k.place([[F.OWN,k.spin([[.2,.44],[.2,.5],[0,.51]],12)],[F.OWN,crateBack()],...[-1,1].flatMap(s=>[-1,1].map(e=>[F.WOOD,rod([s*.13,.45,e*.13],[s*.17,0,e*.17],.016,5,false)]))],{at:[x+Math.sin(a)*.68,0,z+zz+Math.cos(a)*.68],yaw:a}))}
  }
  for(const s of SIDES)for(let i=0;i<3;i++)m.put(F.TERRACOTTA,k.spin([[.13,.44],[.17,.72],[.15,.72],[0,.7]],12).moved(s*(1.8+i*.9),0,z+.7)).put(F.LEAF,k.pod([s*(1.8+i*.9),1.02,z+.7],[.5,.62,.5],1.1,9,6))
}
const crateBack=()=>facing(sheet(steps(-.8,.8,4),[.5,.92],(a,y)=>[Math.sin(a)*.21,y,Math.cos(a)*.21]),v=>[v[0],0,v[2]])
// Lamps, vases and clocks on steps, under a chandelier.
function gifts(m,z,back,w){
  for(const s of SIDES){
    for(let r=0;r<4;r++)m.slab(F.CERAMIC,s>0?w-1.9+r*.42:-w+.02,s>0?w-.02:-w+1.9-r*.42,r*.42,r*.42+.42,z+2.2,z+8.6,.01)
    for(let r=0;r<4;r++)for(let i=0;i<8;i++){
      const x=s*(w-1.72+r*.42),y=(r+1)*.42,zz=z+2.6+i*.78,t=(i*3+r*5)%4,f=STUFF[(i+r*3)%STUFF.length]
      if(t===0)m.put(f,k.spin([[.07,0],[.12,.1],[.13,.2],[.05,.32],[.07,.38]],10).moved(x,y,zz))
      else if(t===1)m.put(F.BRASS,rod([x,y,zz],[x,y+.26,zz],.015,5)).put(F.LAMP,k.spin([[.14,.24],[.07,.42]],10).moved(x,y,zz))
      else if(t===2)m.slab(f,x-.12,x+.12,y,y+.22,zz-.1,zz+.1,.02)
      else m.put(f,k.pod([x,y+.13,zz],[.26,.26,.26],1,10,6))
    }
    m.put(F.OWN,k.spin([[.14,.44],[.3,.7],[.32,1.1],[.12,1.45],[.18,1.6]],16).moved(s*2.6,0,z+.68))
  }
  m.put(F.BRASS,k.tubeMesh(k.arc(.7,0,TAU,20).slice(0,-1).map(([x,y])=>[x,3.4,z+5+y]),.025,{n:5,closed:true}),rod([0,3.4,z+5],[0,4.5,z+5],.015,5))
  for(let i=0;i<10;i++){const a=i/10*TAU;m.put(F.LAMP,k.pod([Math.cos(a)*.7,3.5,z+5+Math.sin(a)*.7],[.08,.16,.08],1,6,4));m.put(F.BRASS,rod([Math.cos(a)*.7,3.4,z+5+Math.sin(a)*.7],[0,3.95,z+5],.008,4,false))}
  counter(m,back,F.CERAMIC)
}

// One leaf, both of its sides: tip away from `at` in the direction a, raised by the angle up.
function leaf(m,at,size,a,up,wide=.4){
  const c=Math.cos(up),e=[Math.sin(a)*c,Math.sin(up),Math.cos(a)*c],r=[Math.cos(a),0,-Math.sin(a)],n=[r[1]*e[2]-r[2]*e[1],r[2]*e[0]-r[0]*e[2],r[0]*e[1]-r[1]*e[0]]
  const p=(u,v)=>[0,1,2].map(i=>at[i]+size*(e[i]*(u+v)*.55+r[i]*(u-v)*wide))
  for(const s of SIDES)m.put(F.LEAF,facing(sheet([0,1],[0,1],p),n.map(x=>x*s)))
}
// ---- the walkway along the upper shops, on brackets of cast iron ----
function walk(){
  const m=model(),y=UP,z0=WALK,z1=NAVE
  m.slab(F.STONE,-H,H,y-.24,y-.04,z0,z1,.02);deck(m,F.TILE,-H,H,y-.036,z0+.1,z1)
  m.crate(F.OWN,-H,H,y-.34,y-.05,z0-.04,z0,'z+');m.crate(F.LAMP,-H+.3,H-.3,y-.29,y-.26,z0+.3,z0+.42)
  for(const x of [-H,-H/3,H/3])m.put(F.OWN,k.tubeMesh([[x,y-.24,z0+.1],[x,y-.5,z0+.5],[x,y-1.2,z1-.35],[x,y-1.6,z1-.12]],.05,{n:6}),k.tubeMesh(k.arc(.22,0,TAU,12).slice(0,-1).map(([a,b])=>[x,y-.62+b,z1-.6+a]),.022,{n:5,closed:true}))
  // Railing: rings between bars, a rail of brass, boxes with trailing plants.
  for(let i=0;i<=24;i++){const x=-H+i*BAY/24;m.rod(F.OWN,[x,y,z0+.03],[x,y+1,z0+.03],i%8?.011:.03,5)}
  for(let i=0;i<24;i++)if(i%2)m.put(F.OWN,k.tubeMesh(k.arc(.15,0,TAU,10).slice(0,-1).map(([a,b])=>[-H+(i+.5)*BAY/24+a,y+.72+b,z0+.03]),.01,{n:4,closed:true}))
  m.crate(F.OWN,-H,H,y+.06,y+.1,z0+.01,z0+.05);m.put(F.BRASS,pipe([[-H,y+1.04,z0+.03],[H,y+1.04,z0+.03]],.035,8))
  for(const x of [-3.1,0,3.1]){
    m.slab(F.OWN,x-1,x+1,y+.02,y+.34,z0-.32,z0-.04,.02)
    // Ivy and ferns: leaves over the earth, and strands of them over the edge.
    for(let i=0;i<22;i++)leaf(m,[x-.92+i*.088,y+.4+.07*Math.sin(i*2.3),z0-.18+.1*Math.cos(i*3.1)],.15,i*2.4,.5+.3*Math.sin(i*1.7))
    for(let i=0;i<12;i++){
      const px=x-.9+i*.163,n=4+(i*5)%6
      for(let j=0;j<n;j++)leaf(m,[px+.05*(j%2?1:-1)+.03*Math.sin(j+i),y+.32-j*.105,z0-.35-.05*Math.sin(j*1.9+i)],.115-.006*j,Math.PI+.7*(j%2?1:-1),-1.05)
    }
  }
  return m
}

// ---- outer walls and the flat roof of the side wings ----
function side(up){
  const m=model(),y0=up?UP:0,y1=up?TOP:UP,z=DEEP,r=1.35,arches=[-3.1,0,3.1]
  // Three round-headed windows in a wall of stone.
  const spring=y0+(up?2.9:2.7),sill=y0+(up?1:.7),hole=x=>[...k.arc(r*.72,0,Math.PI,9,[x,spring,0]).map(([a,b])=>[a,b]),[x-r*.72,sill],[x+r*.72,sill]]
  m.put(F.OWN,k.plate(k.rect(BAY,y1-y0,0,1,0,(y0+y1)/2),{z0:z-.5,z1:z,holes:arches.map(hole),back:true}))
  for(const x of arches){
    m.put(F.OWN,k.border(hole(x).map(([a,b])=>[x+(a-x)*1.16,b<spring?b-.0:spring+(b-spring)*1.16]),hole(x),{z0:z,z1:z+.09}))
    wall(m,F.WINDOW,x-r*.72,x+r*.72,sill,spring+r*.72,z-.3,1)
    m.crate(F.GREEN,x-.03,x+.03,sill,spring+r*.72,z-.3,z-.22);m.crate(F.GREEN,x-r*.72,x+r*.72,spring-.04,spring+.04,z-.3,z-.22)
    m.slab(F.STONE,x-r*.84,x+r*.84,sill-.16,sill,z-.1,z+.16,.02)
  }
  for(const s of [-1])m.slab(F.STONE,s*H-.3,s*H+.3,y0,y1,z-.02,z+.2,.03)
  if(!up){m.slab(F.STONE,-H,H,0,.5,z,z+.14,.03);m.slab(F.STONE,-H,H,y1-.3,y1,z,z+.16,.03);return m}
  // Cornice, parapet with urns, and the lead roof behind it.
  m.slab(F.STONE,-H,H,y1-.35,y1-.1,z,z+.34,.04);m.slab(F.STONE,-H,H,y1-.1,y1+.1,z-.3,z+.5,.04);m.slab(F.OWN,-H,H,y1+.1,y1+.9,z-.3,z-.02,.03)
  m.put(F.STONE,k.spin([[.24,y1+.9],[.24,y1+1.05],[.1,y1+1.15],[.3,y1+1.5],[.26,y1+1.6],[.08,y1+1.7],[0,y1+1.85]],14).moved(-H,0,z-.16))
  deck(m,F.SLATE,-H,H,y1,NAVE-.3,z-.3)
  wall(m,F.OWN,-H,H,y1,SPRING+.3,NAVE-.3,1);m.crate(F.OWN,-H,H,UP+4.05,SPRING,NAVE-.3,NAVE,'z+')
  // Medallions on the wall between the shops and the vault
  for(const x of arches){m.put(F.BRASS,k.border(k.circle(.5,18,x,UP+4.95),k.circle(.4,18,x,UP+4.95),{z0:0,z1:.06}).turned(1,Math.PI).moved(0,0,NAVE-.3));m.put(F.CERAMIC,k.plate(k.circle(.4,18,x,UP+4.95),{z0:0,z1:.03}).turned(1,Math.PI).moved(0,0,NAVE-.3))}
  m.slab(F.BRASS,-H,H,SPRING-.12,SPRING+.02,NAVE-.42,NAVE-.02,.02)
  return m
}

// ---- the vault: ribs of iron, panes, a ridge that lets the warm air out ----
function vault(){
  const m=model(),n=14,zAt=i=>NAVE*Math.sin((i/n-.5)*Math.PI),pt=(x,i,d=0)=>[x,vaultAt(zAt(i))+d,zAt(i)*(1+d*.1)]
  const rib=(x,r,d=0)=>m.put(F.OWN,k.tubeMesh(steps(0,n,n).map(i=>pt(x,i,d)),r,{n:6,caps:false}))
  rib(-H,.13);rib(-H,.06,-.55)
  for(let i=1;i<n;i++)m.put(F.OWN,rod(pt(-H,i),pt(-H,i,-.55),.03,4,false))
  for(let i=1;i<n;i+=2)m.put(F.OWN,k.tubeMesh(k.arc(.2,0,TAU,10).slice(0,-1).map(([a,b])=>{const p=pt(-H,i,-.3);return [p[0],p[1]+b,p[2]+a]}),.018,{n:4,closed:true}))
  for(const x of [-H/3,H/3])rib(x,.045)
  for(let i=0;i<=n;i+=1)m.put(F.OWN,rod(pt(-H,i),pt(H,i),i%2?.03:.045,4,false))
  for(const e of [.02,-.02])for(const [a,b] of [[-H,-H/3],[-H/3,H/3],[H/3,H]])m.put(F.CLEAR,facing(sheet(steps(0,n,n),[a,b],(i,x)=>pt(x,i,e)),v=>[0,(v[1]-SPRING+1)*e,v[2]*e]))
  const y=vaultAt(0)
  m.slab(F.OWN,-H,H,y+.5,y+.62,-.9,.9,.03);for(const s of SIDES)for(let i=0;i<4;i++)m.rod(F.OWN,[-H+.6+i*2.7,y-.02,s*.7],[-H+.6+i*2.7,y+.52,s*.7],.03,5)
  // A lantern hangs from every second rib.
  m.rod(F.BRASS,[-H,y-.55,0],[-H,y-3,0],.02,5);m.put(F.BRASS,k.spin([[.05,y-3],[.42,y-3.15],[.4,y-3.25],[.3,y-3.3]],12).moved(-H,0,0));m.put(F.LAMP,k.pod([-H,y-3.5,0],[.62,.62,.62],1,12,8));m.put(F.BRASS,k.spin([[.12,y-3.8],[.02,y-4]],10).moved(-H,0,0))
  return m
}

// A window with a round head on a wall, in a frame of stone
function arched(page,x,sill,spring,r,z){
  const line=q=>[...k.arc(q,0,Math.PI,10,[x,spring,0]).map(([a,b])=>[a,b]),[x-q,sill],[x+q,sill]]
  page.put(F.STONE,k.border(line(r*1.24),line(r),{z0:z,z1:z+.16}));page.put(F.WINDOW,k.plate(line(r),{z0:z,z1:z+.03}))
  page.crate(F.GREEN,x-.035,x+.035,sill,spring+r-.03,z+.03,z+.08);page.crate(F.GREEN,x-r,x+r,spring-.04,spring+.04,z+.03,z+.08);page.slab(F.STONE,x-r*1.3,x+r*1.3,sill-.2,sill,z,z+.3,.03)
}
// ---- the front at either end of the nave, seen along +x from outside ----
function front(){
  const m=model(),w=NAVE+.2,at=(z,y,x)=>[x,y,z],r=NAVE-.35
  // Made in the plane of the page and turned: u across, v up.
  const page=model(),arch=[...k.arc(r,0,Math.PI,24,[0,SPRING-.6,0]).map(([a,b])=>[a,b]),[-r,0],[r,0]],top=SPRING+NAVE+2.2
  page.put(F.OWN,k.plate([[w+.9,0],[w+.9,SPRING+1.6],[w-.4,SPRING+4.4],[3.2,top-.6],[0,top+.5],[-3.2,top-.6],[-w+.4,SPRING+4.4],[-w-.9,SPRING+1.6],[-w-.9,0]],{z0:-.5,z1:.5,holes:[arch],back:true}))
  page.put(F.STONE,k.border(arch.map(([a,b])=>[a*1.06,b<=0?b:SPRING-.6+(b-SPRING+.6)*1.06]),arch,{z0:.5,z1:.72}))
  // Sunburst of bars in the arch, over a bar of bronze that carries the name.
  const c=6.2,ray=a=>{const d=[Math.cos(a),Math.sin(a)];let t=2.2;while(Math.abs(d[0]*t)<r&&(c+d[1]*t<SPRING-.6||Math.hypot(d[0]*t,c+d[1]*t-SPRING+.6)<r))t+=.1;return [d[0]*t,c+d[1]*t]}
  for(let i=0;i<=12;i++){const a=.02+i/12*(Math.PI-.04),e=ray(a);page.put(F.GREEN,rod([Math.cos(a)*2,c+Math.sin(a)*2,0],[e[0],e[1],0],.045,5))}
  for(const q of [2,4.2])page.put(F.GREEN,k.tubeMesh(k.arc(q,0,Math.PI,22,[0,c,0]),.06,{n:6}))
  page.slab(F.BRASS,-r,r,c-1.5,c-.1,-.25,.34,.03);page.slab(F.OWN,-r+.4,r-.4,c-1.35,c-.25,.34,.36,.004)
  for(const e of SIDES)page.put(F.CLEAR,facing(sheet(steps(-r,r,16),[0,1],(x,v)=>{const h=SPRING-.6+Math.sqrt(Math.max(0,r*r-x*x));return [x,c-.1+(h-c+.1)*v,e*.02]}),[0,0,e]))
  // Glass beside a wide open way in.
  for(const s of SIDES){
    for(const x of [3.1,r])page.crate(F.BRASS,s*x-.06,s*x+.06,0,c-1.5,-.1,.1)
    for(const e of SIDES)page.put(F.CLEAR,facing(sheet([s*3.1,s*r],[.1,c-1.5],(x,y)=>[x,y,e*.012]),[0,0,e]))
    page.put(F.STONE,k.spin([[.9,0],[.9,.4],[.62,.5],[.62,.9],[.5,1]],16).moved(s*(w+.1),0,1.15));page.put(F.STONE,k.spin([[.42,1],[.36,8.4],[.5,8.7],[.62,9.2]],16).moved(s*(w+.1),0,1.15));page.slab(F.STONE,s*(w+.1)-.75,s*(w+.1)+.75,9.2,9.8,.3,1.9,.04)
    // A globe of light on each column
    page.put(F.BRASS,k.spin([[.34,9.8],[.52,9.95],[.2,10.2],[.34,10.42]],14).moved(s*(w+.1),0,1.1));page.put(F.LAMP,k.ball([s*(w+.1),10.95,1.1],.62,14))
    page.slab(F.OWN,s*(w+.9)+Math.min(0,s*(DEEP-w-1.1)),s*(w+.9)+Math.max(0,s*(DEEP-w-1.1)),0,TOP+.9,-.5,.1,.03)
    const near=Math.min(s*w,s*DEEP),far=Math.max(s*w,s*DEEP)
    page.slab(F.STONE,near,far,0,.8,.1,.34,.04);page.slab(F.STONE,near,far,UP-.3,UP+.08,.1,.4,.04)
    for(let i=0;i<3;i++){
      const x=s*(w+3+i*4.1)
      arched(page,x,1.2,3.1,1.02,.1);arched(page,x,6.1,7.8,1.02,.1)
      for(const e of SIDES){const c=x+e*2.05;page.slab(F.STONE,c-.24,c+.24,.8,TOP-.35,.1,.26,.03);page.slab(F.STONE,c-.34,c+.34,TOP-.75,TOP-.35,.1,.36,.03)}
      page.put(F.STONE,k.spin([[.24,TOP+.9],[.24,TOP+1.05],[.1,TOP+1.15],[.3,TOP+1.5],[.26,TOP+1.6],[.08,TOP+1.7],[0,TOP+1.85]],12).moved(x,0,-.2))
      page.put(F.BRASS,rod([x+s*2.05,3.7,.24],[x+s*2.05,3.9,.6],.03,5));page.put(F.LAMP,k.ball([x+s*2.05,4.05,.62],.17,9))
    }
    page.slab(F.STONE,Math.min(s*w,s*DEEP),Math.max(s*w,s*DEEP),TOP-.35,TOP+.1,.1,.5,.04)
  }
  page.put(F.BRASS,k.spin([[1.05,-.1],[1.05,.1],[.9,.14]],28).turned(0,Math.PI/2).moved(0,SPRING+NAVE+.6,.56));page.put(F.CREAM,k.disc(.88,.5,.66,28).moved(0,SPRING+NAVE+.6,0))
  for(const [a,l] of [[.9,.5],[2.5,.72]])page.put(F.BLACK,rod([0,SPRING+NAVE+.6,.68],[Math.cos(a)*l,SPRING+NAVE+.6+Math.sin(a)*l,.68],.035,4))
  return m.add(page.at({yaw:Math.PI/2}))
}

// ---- the bridge between the walkways, and a pair of moving stairs that lead to it ----
function span(){
  const m=model(),y=UP,l=WALK,w=1.7,soffit=z=>y-.3-.5*(z/l)**2
  m.put(F.OWN,facing(sheet([-w,w],steps(-l,l,8),(x,z)=>[x,soffit(z),z]),[0,-1,0]));deck(m,F.TILE,-w,w,y-.036,-l,l)
  for(const s of SIDES){
    m.put(F.OWN,facing(sheet(steps(-l,l,8),[0,1],(z,v)=>[s*w,soffit(z)+(y-soffit(z))*v,z]),[s,0,0]))
    for(let i=0;i<=16;i++)m.rod(F.OWN,[s*w,y,-l+i*l/8],[s*w,y+1,-l+i*l/8],i%4?.012:.03,5)
    m.put(F.BRASS,pipe([[s*w,y+1.04,-l],[s*w,y+1.04,l]],.035,8));m.crate(F.LAMP,s*w-.02,s*w+.02,y-.12,y-.08,-l+.2,l-.2)
  }
  return m
}
export const MOVER={long:9.4,flat:1.1}
function mover(){
  // From its foot at the origin up along +x, two flights side by side.
  const m=model(),{long,flat}=MOVER,n=24,step=(long-2*flat)/n,rise=UP/n
  for(const s of SIDES){
    const z=s*.78,z0=z-.5,z1=z+.5
    for(let i=0;i<n;i++){
      const x=flat+i*step,y=(i+1)*rise
      m.put(F.ALUMINIUM,facing(sheet([x,x+step],[z0,z1],(a,b)=>[a,y,b]),[0,1,0]));m.put(F.DARK_STEEL,facing(sheet([0,1],[z0,z1],(v,b)=>[x,y-rise*v,b]),[-1,0,0]))
      m.put(F.YELLOW,facing(sheet([x,x+.03],[z0,z1],(a,b)=>[a,y+.003,b]),[0,1,0]))
    }
    m.crate(F.ALUMINIUM,0,flat,-.02,.02,z0,z1);m.crate(F.ALUMINIUM,long-flat,long,UP-.03,UP+.0,z0,z1)
    const line=up=>[[.1,up,0],[flat,up,0],[long-flat,UP+up,0],[long-.1,UP+up,0]]
    for(const e of SIDES){
      const zz=z+e*.6,path=line(.92).map(([x,y])=>[x,y,zz])
      m.put(F.RUBBER,k.tubeMesh(k.bend(path,.4,3),.045,{n:6}))
      for(const f of SIDES)m.put(F.CLEAR,facing(sheet([0,1,2,3],[0,1],(i,v)=>{const [x,y]=between(line(.1),i);return [x,y+.78*v,zz+f*.008]}),[0,0,f]))
      m.put(F.OWN,facing(sheet([0,1,2,3],[0,1],(i,v)=>{const [x,y]=between(line(.12),i);return [x,Math.max(0,y-.75*v),zz+e*.06]}),[0,0,e]))
    }
  }
  m.put(F.OWN,facing(sheet([flat*.6,long],[-1.42,1.42],(x,z)=>[x,Math.max(0,(x-flat)/(long-2*flat)*UP-.72),z]),[0,-1,0]))
  return m
}

// ---- floor of the nave, a fountain, and a palm in its tub ----
function mosaic(){
  const m=model();deck(m,F.CREAM,-H,H,.01,-NAVE,NAVE)
  const tile=(f,pts,y)=>m.put(f,facing(k.plate(pts,{z0:0,z1:.002}).turned(0,-Math.PI/2).moved(0,y,0),[0,1,0]))
  for(const s of SIDES){deck(m,F.TERRACOTTA,-H,H,.014,s*(NAVE-.7)-.16,s*(NAVE-.7)+.16);deck(m,F.SLATE,-H,H,.014,s*(NAVE-1.15)-.05,s*(NAVE-1.15)+.05)}
  tile(F.SLATE,[[H-.3,0],[0,4.3],[-H+.3,0],[0,-4.3]],.013);tile(F.SAND,[[H-1,0],[0,3.65],[-H+1,0],[0,-3.65]],.015)
  tile(F.TERRACOTTA,Array.from({length:16},(_,i)=>[Math.cos(i/16*TAU)*(i%2?.9:2.3),Math.sin(i/16*TAU)*(i%2?.9:2.3)]),.017);tile(F.CREAM,k.circle(.6,16),.019)
  return m
}
function fountain(){
  const m=model()
  m.put(F.STONE,k.spin([[3,0],[3,.16],[2.86,.2],[2.86,.42],[3.05,.5],[3.05,.6],[2.6,.6],[2.6,.2],[0,.2]],36))
  m.put(F.OWN,k.spin([[.6,.2],[.5,.5],[.2,.8],[.17,1.5],[.3,1.62]],16),k.spin([[.3,1.55],[1.2,1.72],[1.62,1.98],[1.66,2.05],[1.52,2.03],[.2,1.85]],28),k.spin([[.16,1.8],[.11,2.7],[.2,2.8]],12),k.spin([[.2,2.76],[.7,2.88],[.95,3.06],[.86,3.06],[.1,2.95]],22),k.spin([[.09,2.9],[.06,3.5],[.16,3.62],[.05,3.9],[0,4]],12))
  // Leaves of bronze that hold the lower bowl.
  for(let i=0;i<8;i++){const a=i/8*TAU;m.put(F.OWN,k.tubeMesh([[Math.cos(a)*.3,.45,Math.sin(a)*.3],[Math.cos(a)*.8,.9,Math.sin(a)*.8],[Math.cos(a)*.95,1.4,Math.sin(a)*.95],[Math.cos(a)*1.25,1.72,Math.sin(a)*1.25]],.05,{n:5}))}
  return m
}
function palm(){
  const m=model()
  m.put(F.TERRACOTTA,k.spin([[.4,0],[.52,.62],[.58,.62],[.58,.72],[.5,.72],[.46,.64],[0,.64]],18))
  m.put(F.BARK_SMOOTH,k.tubeMesh(steps(0,1,8).map(t=>[.14*Math.sin(t*2.2),.6+t*2.3,.05*t]),t=>.1-.03*t,{n:8}))
  for(let i=0;i<14;i++){
    const a=i*2.4,up=.62-.85*(i%5)/5,l=1.5+.25*(i%3),top=[.11,2.9,.05]
    const bone=t=>[top[0]+Math.cos(a)*l*t,top[1]+up*t*1.5-1.15*t*t,top[2]+Math.sin(a)*l*t]
    m.put(F.LEAF,k.tubeMesh(steps(0,1,4).map(bone),.014,{n:4,caps:false}))
    // Narrow leaflets in pairs along the rib. They point further ahead and hang more
    // towards the tip.
    for(let j=0;j<15;j++)for(const e of SIDES){const t=.1+.88*(j+(e>0?.3:0))/15;leaf(m,bone(t),.62*Math.sin(Math.PI*(.17+.72*t)),Math.PI/2-a+e*(1.2-.7*t),-.25-.6*t,.055)}
  }
  return m
}
export const galleria=[['mhShopWear',()=>shop(wear)],['mhShopBooks',()=>shop(books)],['mhShopCafe',()=>shop(cafe)],['mhShopGifts',()=>shop(gifts)],['mhWalk',walk],
  ['mhSideLow',()=>side(false)],['mhSideUp',()=>side(true)],['mhVault',vault,{shade:false}],['mhFront',front],['mhSpan',span],['mhMover',mover],['mhMosaic',mosaic,{shade:false}],['mhFountain',fountain],['mhPalm',palm,{shade:false}]]
