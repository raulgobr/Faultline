import {Mesh,sheet,steps} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {TAU,bar,bend,border,box,disc,done,place,plate,rect,row,spin,tubeMesh,turn} from './kit-core.mjs'
import {bolt,rivet} from './kit-fasteners.mjs'
import {clamp} from './kit-pipes.mjs'

// Fixed parts of buildings and streets: railings, stairs, fences, gutters.

// Railing along X, centred, foot at y=0. kind 'bars' (upright), 'rails' (three lines), 'glass', 'mesh'. posts = distance of the posts.
export function railing({l=2.4,h=1.05,kind='bars',posts=1.2,gap=.11,feet=true,n=8,finish=F.DARK_STEEL,...o}={}){
  const parts=[],fields=Math.max(1,Math.round(l/posts)),field=l/fields,post=.02,rail=.022
  parts.push([finish,tubeMesh([[-l/2-.03,h,0],[l/2+.03,h,0]],rail,{n:n+2,caps:'round'})])
  for(let i=0;i<=fields;i++){
    const x=-l/2+field*i
    parts.push([finish,box(post*2,h-.012,post*2,[x,(h-.012)/2,0],.004)])
    if(feet){
      parts.push([finish,plate(rect(.11,.11,.012),{z1:.01,bevel:.003}).turned(0,-Math.PI/2).moved(x,0,0)])
      for(const s of [-1,1])parts.push(...bolt({r:.009,at:[x+s*.038,.01,s*.038],out:[0,1,0]}))
    }
  }
  for(let i=0;i<fields;i++){
    const x=-l/2+field*(i+.5),w=field-post*2
    if(kind==='rails'){
      for(const y of [.28,.53,.78])parts.push([finish,bar([x-w/2,h*y/1.05,0],[x+w/2,h*y/1.05,0],.009,n-2,false)])
      continue
    }
    for(const y of [.1,h-.09])parts.push([finish,box(w,.022,.03,[x,y,0],.004)])
    const inner=h-.21,mid=(h+.01)/2
    if(kind==='glass'){
      parts.push([F.CLEAR,box(w-.05,inner-.04,.009,[x,mid,0],.001)])
      for(const s of [-1,1])for(const y of [.24,h-.24])parts.push([F.STEEL,box(.045,.045,.03,[x+s*(w/2-.02),y,0],.006)])
    }else if(kind==='mesh'){
      const nx=Math.round(w/.05),ny=Math.round(inner/.05)
      for(let k=1;k<nx;k++)parts.push([finish,bar([x-w/2+w*k/nx,.11,.003],[x-w/2+w*k/nx,h-.1,.003],.002,3,false)])
      for(let k=1;k<ny;k++)parts.push([finish,bar([x-w/2,.11+inner*k/ny,-.001],[x+w/2,.11+inner*k/ny,-.001],.002,3,false)])
    }else for(let k=1,m=Math.round(w/gap);k<m;k++)parts.push([finish,box(.012,inner,.012,[x-w/2+w*k/m,mid,0],.0025)])
  }
  return done(parts,o)
}

// Stair flight: first step at the origin, climbing towards -Z. count steps of rise x run; kind 'steel' (gratings between
// stringers), 'concrete' (solid with nosings), 'wood'. rails = 0, 1 (right) or 2.
export function stairs({w=1,count=8,rise=.175,run=.27,kind='steel',rails=2,finish=kind==='steel'?F.GALVANISED:kind==='wood'?F.WOOD:F.CONCRETE,...o}={}){
  const parts=[],L=run*count,H=rise*count,edge=kind==='steel'?.03:.04
  for(let i=0;i<count;i++){
    const y=rise*(i+1),z=-run*(i+.5)
    if(kind==='concrete'){
      parts.push([finish,box(w,rise*(i+1),run,[0,y/2,z],.008)],[F.GAP,box(w*.96,.002,.035,[0,y,z+run/2-.05],.0005)])
      continue
    }
    if(kind==='wood')parts.push([finish,box(w,.035,run+.03,[0,y-.0175,z+.015],.008)],[F.WHITE,box(w*.98,rise-.035,.015,[0,y-rise/2-.0175,z+run/2-.02],.002)])
    else{
      // Grating: bearing bars, a chequered nosing and two cross rods.
      for(let k=0,m=Math.round(w/.045);k<m;k++)parts.push([finish,box(.004,.028,run-.02,[-w/2+.02+(w-.04)*k/(m-1),y-.016,z],0)])
      for(const q of [-.3,0,.3])parts.push([finish,bar([-w/2,y-.004,z+q*run],[w/2,y-.004,z+q*run],.003,4,false)])
      parts.push([finish,box(w,.036,.02,[0,y-.018,z+run/2-.008],.004)],[F.YELLOW,box(w*.96,.002,.016,[0,y+.0005,z+run/2-.008],.0005)])
    }
  }
  if(kind!=='concrete'){
    const drop=.15,side=plate([[0,0],[.02,rise+.03],[L+.02,H+.03],[L+.02,H-drop],[run*.7,0]],{z0:-edge/2,z1:edge/2,bevel:edge*.25,back:true})
    for(const s of [-1,1])parts.push(...place([[kind==='wood'?F.WHITE:finish,side]],{at:[s*(w/2+edge/2),0,0],yaw:Math.PI/2}))
  }
  for(const s of [1,-1].slice(0,rails)){
    const x=s*(w/2+edge/2),top=[[x,.95+rise*.5,run*.4],[x,.95+rise,0],[x,.95+H,-L+run],[x,.95+H,-L]]
    parts.push([F.DARK_STEEL,tubeMesh(bend(top,.1,3),.02,{n:8,caps:'round'})],[F.DARK_STEEL,tubeMesh([[x,.5+rise,-run*.3],[x,.5+H,-L+run*.5]],.012,{n:6})])
    for(let i=0,m=Math.max(1,Math.round(L/1.1));i<=m;i++){
      const t=Math.min(count-1,Math.round((count-1)*i/m)),y=rise*(t+1),z=-run*(t+.5)
      parts.push([F.DARK_STEEL,bar([x,y-.1,z],[x,y+.94-rise*.5+(t===count-1?rise*.5:0),z],.016,8,false)],...bolt({r:.009,at:[x+s*edge/2,y-.07,z],out:[s,0,0]}))
    }
  }
  return done(parts,o)
}

// Chain link panel between two posts, centred on x, foot at y=0. pitch = side of a diamond, barbed = three wires on top.
export function chainLink({w=2.4,h=1.8,pitch=.075,r=.0018,post=.024,barbed=false,n=3,finish=F.GALVANISED,...o}={}){
  const parts=[],step=pitch*Math.SQRT2,y0=.05,ih=h-.1
  for(let c=-(w+ih)/2+step/2;c<(w+ih)/2;c+=step)for(const s of [-1,1]){
    const x0=Math.max(-w/2,c-ih/2),x1=Math.min(w/2,c+ih/2)
    if(x1-x0>.01)parts.push([finish,bar([x0,y0+ih/2+s*(x0-c),s*r],[x1,y0+ih/2+s*(x1-c),s*r],r,n,false)])
  }
  for(const s of [-1,1])parts.push([finish,spin([[post,0],[post,h+.02],[post*1.12,h+.022],[post*1.12,h+.035],[post*.7,h+.055],[0,h+.062]],10).moved(s*w/2,0,0)])
  parts.push([finish,bar([-w/2,h-.03,0],[w/2,h-.03,0],.017,8,false)],[finish,bar([-w/2,y0,0],[w/2,y0,0],.0022,4,false)])
  for(const s of [-1,1])for(const y of steps(.2,h-.2,4))parts.push([finish,spin([[post*1.03,-.012],[post*1.1,-.011],[post*1.1,.011],[post*1.03,.012]],10).moved(s*w/2,y,0)],
    ...bolt({r:.007,washer:false,at:[s*(w/2-post*1.3),y,.002]}))
  if(barbed)for(let i=0;i<3;i++){
    const y=h+.12+i*.11,z=.05+i*.07,barb=[[finish,bar([-.012,-.006,0],[.012,.006,0],.0011,3)],[finish,bar([0,-.012,-.006],[0,.012,.006],.0011,3)]]
    parts.push([finish,bar([-w/2,y,z],[w/2,y,z],.0016,3,false)],...row(barb,Math.floor(w/.12),.12,{centre:true}).map(([f,m])=>[f,m.moved(0,y,z)]))
  }
  if(barbed)for(const s of [-1,1])parts.push([finish,bar([s*w/2,h,0],[s*w/2,h+.38,.21],.012,6)])
  return done(parts,o)
}

// Half-round gutter along X, centred; rim at y=0, back against z=0. brackets = their distance, ends = closed.
export function gutter({l=3,r=.062,brackets=.6,ends=true,n=10,finish=F.GALVANISED,...o}={}){
  const z=r+.006,trough=(k,flip)=>sheet([-l/2,l/2],steps(Math.PI,TAU,n),(x,a)=>[x,k*Math.sin(a),z-k*Math.cos(a)],{flip})
  const parts=[[finish,trough(r,true)],[finish,trough(r-.002,false)],[finish,bar([-l/2,.002,z+r],[l/2,.002,z+r],.0075,8)],[finish,box(l,.012,.003,[0,.004,.004],.001)]]
  if(ends)for(const s of [-1,1])parts.push(...place([[finish,plate(Array.from({length:n+1},(_,i)=>[r*Math.cos(Math.PI+Math.PI*i/n),r*Math.sin(Math.PI+Math.PI*i/n)]),{z0:-.002,z1:.002,bevel:.001,back:true})]],{at:[s*(l/2-.002),0,z],out:[s,0,0]}))
  for(let i=0,m=Math.max(1,Math.round(l/brackets));i<m;i++){
    const x=-l/2+l*(i+.5)/m
    parts.push([finish,tubeMesh([[x,.03,.004],...steps(Math.PI,TAU,8).map(a=>[x,(r+.004)*Math.sin(a),z-(r+.004)*Math.cos(a)]),[x,.012,z+r+.006]],.009,{n:4,flat:.3})])
    parts.push(...rivet({r:.005,finish,at:[x,.024,.009]}))
  }
  return done(parts,o)
}
// Rain pipe up a wall (z=0), foot at the origin. h height, r pipe; neck = bend at the top out to the gutter, shoe = outlet, hopper = funnel head.
export function downpipe({h=3,r=.04,neck=.12,shoe=true,hopper=false,n=12,finish=F.GALVANISED,...o}={}){
  const z=r+.035,top=neck?[[0,h-.28,z],[0,h-.1,z+neck],[0,h,z+neck]]:[[0,h,z]],foot=shoe?[[0,.08,z+.1],[0,.16,z]]:[[0,0,z]]
  const parts=[[finish,tubeMesh(bend([...foot,...top],r*2,4),r,{n,caps:false})]]
  if(shoe)parts.push(...place([[finish,turn([[r,-.01],[r*1.12,-.005],[r*1.12,.02],[r*.95,.02]],n)],[F.GAP,disc(r*.96,0,.012,n)]],{at:[0,.08,z+.1],out:[0,-.62,.78]}))
  for(let y=h<1.6?h*.5:.55;y<h-.35;y+=1.2)parts.push(...clamp({r,stand:z,n,finish,at:[0,y,0]}),[finish,spin([[r,-.07],[r*1.14,-.065],[r*1.14,.0],[r,.005]],n).moved(0,y+.14,z)])
  if(hopper){
    const y=h-.02,q=z+neck,box3=[[.05,0],[.06,.05],[.12,.16],[.12,.2]]
    const m=new Mesh()
    for(let i=0;i<3;i++)for(const [x,s] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const [a,ya]=box3[i],[b,yb]=box3[i+1],ny=(a-b)/(Math.hypot(b-a,yb-ya)),k=(yb-ya)/Math.hypot(b-a,yb-ya)
      const c=(e,y,t)=>[x*e+(x?0:t*e),y,q+s*e*.7+(s?0:t*e*.7),x*k,ny,s*k,t,y,t,y]
      m.quad(c(a,ya+y,-1),c(a,ya+y,1),c(b,yb+y,1),c(b,yb+y,-1))
    }
    parts.push([finish,m],[finish,border(rect(.27,.195,.006),rect(.225,.15),{z0:0,z1:.02,bevel:.004,back:true}).turned(0,-Math.PI/2).moved(0,y+.19,q)],[F.GAP,plate(rect(.23,.155),{z1:.001}).turned(0,-Math.PI/2).moved(0,y+.17,q)])
  }
  return done(parts,o)
}

// Satellite dish on a wall arm (wall z=0), looking along +Z and up. r radius.
export function dish({r=.36,tilt=-.45,n=22,finish=F.GREY,...o}={}){
  const depth=r*.26,face=steps(.001,1,5).map(t=>[r*t,depth*t*t]),lnb=r*1.05
  const parts=[[finish,turn(face,n,{inward:true})],[finish,turn(face.map(([a,b])=>[a,b-.004]),n)],[finish,turn([[r-.004,depth-.004],[r+.004,depth-.004],[r+.005,depth+.002],[r,depth+.004],[r-.004,depth]],n)],
    [F.DARK_STEEL,plate(rect(.13,.16,.02),{z0:-.02,z1:-.006,bevel:.003,back:true})],
    [F.DARK_STEEL,tubeMesh(bend([[0,-r*.2,-.012],[0,-r*1.08,.02],[0,-r*.5,lnb]],.05,4),.009,{n:6})],
    ...place([[F.WHITE,turn([[.018,-.09],[.022,-.08],[.022,-.02],[.03,-.012],[.03,.004],[.025,.01],[0,.012]],14)]],{at:[0,-r*.44,lnb],out:[0,.32,-1]}),
    ...[-1,1].flatMap(x=>[-1,1].flatMap(y=>bolt({r:.006,at:[x*.035,y*.05,.004]})))]
  return done([...place(parts,{at:[0,.1,.3],pitch:tilt}),[F.DARK_STEEL,plate(rect(.12,.2,.01),{z1:.006,bevel:.002})],...[-1,1].flatMap(s=>bolt({r:.01,at:[0,s*.075,.006]})),
    [F.GALVANISED,tubeMesh(bend([[0,0,0],[0,0,.2],[0,.16,.2]],.06,4),.021,{n:10,caps:true})],
    ...[.045,.13].map(y=>[F.DARK_STEEL,box(.07,.012,.07,[0,y,.215],.003)]),
    [F.RUBBER,tubeMesh(bend([[0,.03,.24],[.03,-.02,.2],[.035,-.01,.02],[.035,-.3,.008]],.03,3),.0035,{n:5})]],o)
}
// Arm of a folding awning: shoulder on the wall (z=0), elbow, front bar bracket. l reach, open 0 to 1.
export function awningArm({l=1.4,open=1,side=1,n=8,finish=F.WHITE,...o}={}){
  const half=l*.52,reach=l*open*.98,bow=Math.sqrt(Math.max(.0004,half*half-reach*reach/4)),y=-.02,elbow=[side*bow,y,.07+reach/2],hand=[0,y,.07+reach]
  const arm=(a,b)=>[finish,tubeMesh([a,b],.02,{n,flat:.75})]
  const joint=(p,r=.028)=>[[finish,disc(r,-.03,.03,14).turned(0,-Math.PI/2).moved(...p)],[F.STEEL,disc(r*.45,.03,.036,8).turned(0,-Math.PI/2).moved(...p)],[finish,turn([[0,0],[r,.0001]],14,{inward:true}).turned(0,-Math.PI/2).moved(p[0],p[1]-.03,p[2])]]
  return done([[finish,plate(rect(.09,.16,.012),{z1:.01,bevel:.003})],...[-1,1].flatMap(x=>[-1,1].flatMap(q=>bolt({r:.008,at:[x*.03,q*.06,.01]}))),
    [finish,box(.05,.075,.07,[0,y,.035],.008)],...joint([0,y,.07],.03),arm([0,y,.07],elbow),...joint(elbow),arm(elbow,hand),...joint(hand,.024),
    [F.STEEL,tubeMesh([[side*.018,y+.022,.09],[elbow[0]*.94,y+.024,elbow[2]*.97]],.0022,{n:4})],[finish,box(.11,.05,.03,[0,y,hand[2]+.035],.006)]],o)
}
