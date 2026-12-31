import {Mesh,cross,sheet,steps,unit} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {TAU,bar,bend,border,box,circle,curve,disc,done,dome,dot,length,minus,place,plate,plus,rect,ring,spin,tubeMesh,turn} from './kit-core.mjs'
import {bolt,screw} from './kit-fasteners.mjs'
import {fan,louvre,slats} from './kit-panels.mjs'
import {pipe} from './kit-pipes.mjs'

// Building services: air conditioning, ventilation, solar, water, meters.

// Air conditioner on a wall (z=0). kind 'split' (outdoor unit on brackets, w=.8 h=.55 d=.3), 'window' (box through a window, w=.62 h=.4 d=.38).
export function airConditioner({kind='split',w=kind==='split'?.8:.62,h=kind==='split'?.55:.4,d=kind==='split'?.3:.38,finish=F.CREAM,n=22,...o}={}){
  if(kind==='window'){
    const parts=[[finish,box(w,h,d,[0,0,d/2],.012)],...slats({w:w*.58,h:h*.72,bars:9,d:.012,frame:.012,finish,at:[-w*.17,0,d]}),[finish,border(rect(w+.05,h+.05,.01),rect(w-.01,h-.01),{z1:.03,bevel:.006})]]
    for(const [k,y] of [.24,.05,-.14].entries())parts.push([k?F.PLASTIC:F.SCREEN,k?turn([[.019,0],[.018,.014],[0,.014]],12).moved(w*.33,y*h,d):plate(rect(w*.18,.03,.004),{z0:d,z1:d+.002}).moved(w*.33,y*h,0)])
    for(const s of [-1,1])parts.push(...louvre({w:d*.6,h:h*.6,blades:7,d:.01,frame:.008,screws:false,finish,at:[s*w/2,0,d*.55],out:[s,0,0]}))
    parts.push([F.COPPER,bar([w*.38,-h/2+.01,d*.8],[w*.38,-h/2-.05,d*.84],.006,6)])
    return done(parts,o)
  }
  const z=.09,r=Math.min(h*.41,w*.29),fx=-w*.17,parts=[
    [finish,box(w,h,d,[0,0,z+d/2],.014)],[finish,box(w*1.008,.05,d*1.02,[0,h/2-.022,z+d/2],.01)],
    ...fan({r,blades:3,d:.03,n,finish:F.PLASTIC,frame:finish,at:[fx,0,z+d]}),
    [F.GAP,box(.003,h*.86,.002,[w*.235,-.01,z+d],.0005)],...slats({w:w*.2,h:h*.3,bars:6,d:.008,finish,at:[w*.365,-h*.26,z+d]}),
    [F.WHITE,plate(rect(w*.11,.05,.004),{z0:z+d,z1:z+d+.0015}).moved(w*.37,h*.2,0)]]
  for(const x of [.29,.45])for(const y of [-.42,.36])parts.push(...screw({r:.0045,at:[w*x,h*y,z+d]}))
  parts.push(...louvre({w:d*.76,h:h*.74,blades:11,d:.008,frame:.012,screws:false,finish,at:[-w/2,0,z+d/2],out:[-1,0,0]}))
  // Brackets, service valves, pipes and the wrapped line to the wall.
  for(const x of [-w*.34,w*.34]){
    parts.push([F.GALVANISED,box(.04,.04,z+d*.95,[x,-h/2-.035,(z+d*.95)/2],.004)],[F.GALVANISED,box(.04,.34,.006,[x,-h/2-.17,.003],.001)],[F.GALVANISED,bar([x,-h/2-.31,.01],[x,-h/2-.05,z+d*.7],.011,4,false)],[F.RUBBER,box(.05,.018,.05,[x,-h/2-.008,z+d*.24],.004)],[F.RUBBER,box(.05,.018,.05,[x,-h/2-.008,z+d*.78],.004)])
    for(const y of [-.06,-.29])parts.push(...bolt({r:.01,at:[x,-h/2+y+(y>-.1?-.03:0),.006]}))
  }
  for(const [i,y] of [-.12,-.24].entries())parts.push(...place([[F.BRASS,turn([[.022,0],[.022,.012],[.013,.014],[.013,.05],[0,.05]],8)]],{at:[w/2,h*y,z+d*.4],out:[1,0,0]}),
    [i?F.COPPER:F.WHITE,tubeMesh(bend([[w/2+.03,h*y,z+d*.4],[w/2+.075+i*.02,h*y,z+d*.4],[w/2+.075+i*.02,-h*.62-i*.03,z*.7],[w/2+.02,-h*.62-i*.03,-.01]],.05,4),i?.007:.017,{n:7})])
  return done(parts,o)
}

// Ventilator standing on a flat roof (y=0). kind 'mushroom' (spun cowl), 'turbine' (turning vanes), 'box' (louvred cube). r radius, h height.
export function roofFan({kind='mushroom',r=.32,h=r*1.7,n=22,finish=F.GALVANISED,...o}={}){
  const parts=[[F.ROOFING,box(r*2.2,h*.14,r*2.2,[0,h*.07,0],.02)],[finish,box(r*1.9,h*.12,r*1.9,[0,h*.2,0],.008)]]
  if(kind==='box'){
    parts.push([finish,box(r*1.8,h*.76,r*1.8,[0,h*.6,0],.01)],[finish,box(r*2.05,.03,r*2.05,[0,h*.985,0],.008)])
    for(const a of [0,1,2,3])parts.push(...place(louvre({w:r*1.6,h:h*.6,blades:8,d:.02,frame:.02,finish}),{at:[Math.sin(a*TAU/4)*r*.9,h*.6,Math.cos(a*TAU/4)*r*.9],out:[Math.sin(a*TAU/4),0,Math.cos(a*TAU/4)]}))
    return done(parts,o)
  }
  parts.push([finish,spin([[r*.86,h*.25],[r*.8,h*.29],[r*.78,h*.46],[r*.84,h*.48]],n)])
  if(kind==='turbine'){
    const y0=h*.47,y1=h*.97,vane=sheet(steps(0,1,5),[-.5,.5],(t,k)=>{
      const q=r*(.8+.3*Math.sin(Math.PI*(.12+t*.86))),a=k*.5+t*.18
      return [(q-(k+.5)*r*.14)*Math.sin(a),y0+(y1-y0)*t,(q-(k+.5)*r*.14)*Math.cos(a)]
    })
    parts.push(...ring([[finish,vane],[finish,vane.reversed()]],Math.round(n*.8),{axis:[0,1,0]}),[F.GAP,spin([[r*.7,y0],[r*.86,(y0+y1)/2],[r*.5,y1]],14)])
    parts.push([finish,spin([[r*.86,y0-.012],[r*.88,y0],[r*.86,y0+.012]],n)],[finish,spin([[r*.92,y1-.005],[r*.9,y1+.01],[r*.4,y1+.05*r],[r*.1,y1+.08*r],[0,y1+.08*r]],n)])
    return done(parts,o)
  }
  parts.push([F.GAP,spin([[r*.74,h*.46],[r*.74,h*.66]],14)],...ring([[finish,bar([r*.82,h*.47,0],[r*.82,h*.68,0],.004,4,false)]],n,{axis:[0,1,0]}))
  parts.push([finish,spin([[r*1.2,h*.6],[r*1.22,h*.61],[r*1.21,h*.66],[r*1.12,h*.77],[r*.8,h*.87],[r*.5,h*.91],[r*.46,h*.99],[r*.2,h*1.03],[0,h*1.03]],n+4)],[finish,spin([[r*1.19,h*.605],[r*1.08,h*.75],[r*.6,h*.85]],n+4,{inward:true})])
  parts.push(...ring(bolt({r:.007,at:[0,h*.875,r*.76],out:[0,.93,.36]}),6,{axis:[0,1,0]}))
  return done(parts,o)
}

// Sheet metal duct. Path of straight runs with square corners, w x h section (h = size along `up`), flanged every `joint` metres.
// round = true gives a spiral seam pipe of diameter w instead.
export function duct({path=[[0,0,0],[2,0,0]],w=.5,h=.35,joint=1.1,round:isRound=false,up=[0,1,0],caps=true,n=18,finish=F.GALVANISED,...o}={}){
  const parts=[],m=new Mesh()
  if(isRound){
    const smooth=bend(path,w*1.1,5)
    parts.push([finish,tubeMesh(smooth,w/2,{n,caps})])
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],l=length(minus(b,a)),d=unit(...minus(b,a)),from=i>1?w*1.1:0,to=i<path.length-1?w*1.1:0
      for(let k=0,c=Math.floor((l-from-to)/.16);k<=c;k++)parts.push(...place([[finish,turn([[w/2,-.008],[w/2+.005,-.004],[w/2+.005,.004],[w/2,.008]],n)]],{at:plus(a,d,from+(l-from-to)*k/Math.max(1,c)),out:d}))
    }
    return done(parts,o)
  }
  const dirs=path.slice(1).map((p,i)=>unit(...minus(p,path[i])))
  let normal=Math.abs(dot(dirs[0],up))>.9?[0,0,1]:up
  const frames=dirs.map((d,i)=>{
    if(i){
      // Carry the section around the corner without twisting it.
      const axis=cross(dirs[i-1],d),s=length(axis),c=dot(dirs[i-1],d)
      if(s>1e-6){const k=unit(...axis),a=cross(k,normal);normal=[0,1,2].map(j=>normal[j]*c+a[j]*s+k[j]*dot(k,normal)*(1-c))}
    }
    return {d,v:normal,u:cross(normal,d)}
  })
  frames.forEach(({d,u,v},i)=>{
    const a=path[i],b=path[i+1],l=length(minus(b,a)),runs=Math.max(1,Math.round(l/joint))
    const before=i?unit(...plus(dirs[i-1],d)):d,after=i<dirs.length-1?unit(...plus(d,dirs[i+1])):d
    const cut=(p,x,y,plane)=>{const at=plus(plus(p,u,x*w/2),v,y*h/2);return plus(at,d,-dot(minus(at,p),plane)/dot(d,plane))}
    for(let k=0;k<runs;k++){
      const p=plus(a,d,l*k/runs),q=plus(a,d,l*(k+1)/runs),pa=k?d:before,pb=k<runs-1?d:after
      for(const [x0,y0,x1,y1,normalOf] of [[-1,1,1,1,v],[1,1,1,-1,u],[1,-1,-1,-1,v.map(t=>-t)],[-1,-1,-1,1,u.map(t=>-t)]]){
        // The faces are creased crosswise, as real ducts are, and bulge a little.
        const c=[cut(p,x0,y0,pa),cut(p,x1,y1,pa),cut(q,x1,y1,pb),cut(q,x0,y0,pb)],mid=plus([0,1,2].map(j=>(c[0][j]+c[1][j]+c[2][j]+c[3][j])/4),normalOf,.012)
        c.forEach((e,j)=>{
          const f=c[(j+1)%4],g=cross(minus(f,e),minus(mid,e)),flip=dot(g,normalOf)<0?-1:1,face=unit(...g.map(t=>t*flip))
          m.tri([...e,...face,0,0,0,0],[...f,...face,1,0,1,0],[...mid,...face,.5,.5,.5,.5])
        })
      }
      const collar=[[finish,border(rect(w+.06,h+.06),rect(w-.01,h-.01),{z0:-.007,z1:.007,bevel:.0015,back:true})]]
      for(const x of [-1,1])for(const y of [-1,1])collar.push(...bolt({r:.009,washer:false,at:[x*(w/2+.014),y*(h/2+.014),.007]}))
      if(k)parts.push(...place(collar,{at:p,out:d,up:v}))
      else for(const s of i?[]:[.007])parts.push(...place(collar,{at:plus(p,d,s),out:d,up:v}))
      if(k===runs-1&&i===dirs.length-1)parts.push(...place(collar,{at:plus(q,d,-.007),out:d,up:v}))
    }
  })
  parts.push([finish,m])
  if(caps)for(const [p,f,s] of [[path[0],frames[0],-1],[path[path.length-1],frames[frames.length-1],1]])parts.push(...place([[F.GAP,plate(rect(w-.01,h-.01),{z1:.001})]],{at:p,out:f.d.map(t=>t*s),up:f.v}))
  return done(parts,o)
}

// Solar module on a frame, foot at y=0 (stand) facing +Z and up by tilt (0 = upright, 1.2 = nearly flat). cells = [columns, rows].
export function solarPanel({w=1,h=1.65,cells=[6,10],tilt=.95,stand=true,n=8,...o}={}){
  const [nx,ny]=cells,iw=w-.05,ih=h-.05,cw=iw/nx,ch=ih/ny,panel=[[F.ALUMINIUM,border(rect(w,h),rect(iw,ih),{z0:-.035,z1:.004,bevel:.002})],[F.WHITE,plate(rect(w-.02,h-.02),{z0:-.02,z1:-.001})],[F.GREY,plate(rect(w-.02,h-.02),{z0:0,z1:.03}).turned(1,Math.PI).moved(0,0,-.002)]]
  for(let i=0;i<nx;i++)for(let k=0;k<ny;k++){
    const x=(i-(nx-1)/2)*cw,y=(k-(ny-1)/2)*ch,c=Math.min(cw,ch)*.12,a=cw/2-.0022,b=ch/2-.0022
    panel.push([F.WINDOW,plate([[x-a+c,y-b],[x+a-c,y-b],[x+a,y-b+c],[x+a,y+b-c],[x+a-c,y+b],[x-a+c,y+b],[x-a,y+b-c],[x-a,y-b+c]],{z0:0,z1:.0004})])
  }
  for(let i=0;i<nx;i++)for(const s of [-.24,.24])panel.push([F.ALUMINIUM,plate(rect(.0016,ih,0,0,(i-(nx-1)/2+s)*cw,0),{z0:.0004,z1:.0008})])
  if(!stand)return done(panel,o)
  const c=Math.cos(tilt),s=Math.sin(tilt),low=.12,mid=low+h*c/2,parts=place(panel,{at:[0,mid,0],pitch:-tilt})
  for(const x of [-w*.32,w*.32]){
    const front=[x,low-.03,h*s*.46],rear=[x,low+h*c*.92-.02,-h*s*.42]
    parts.push([F.ALUMINIUM,bar(front,rear,.02,4)],[F.ALUMINIUM,box(.04,.04,h*s,[x,.02,0],.004)],[F.ALUMINIUM,bar([x,.03,front[2]],[x,front[1]+.02,front[2]],.018,4)],[F.ALUMINIUM,bar([x,.03,rear[2]],rear,.018,4)])
    for(const z of [front[2],rear[2]])parts.push([F.CONCRETE,box(.2,.06,.24,[x,.03,z],.012)],...bolt({r:.009,at:[x+.02,.04,z],out:[1,0,0]}))
  }
  return done(parts,o)
}

// Water tap on a wall (z=0), spout downwards. kind 'garden' (brass, cross handle), 'hydrant' (red street hydrant standing on y=0, h=.75).
export function tap({kind='garden',n=12,finish=kind==='garden'?F.BRASS:F.RED,...o}={}){
  if(kind==='garden')return done([[finish,turn([[.028,0],[.027,.005],[.013,.008],[.012,.05]],n)],
    [finish,tubeMesh(bend([[0,0,.04],[0,0,.095],[0,-.055,.112]],.03,4),.0115,{n:n-2,caps:false})],[finish,spin([[.0135,-.072],[.0145,-.07],[.0145,-.05],[.011,-.046]],n).moved(0,0,.114)],[F.GAP,disc(.0125,0,.001,n).turned(0,Math.PI/2).moved(0,-.0715,.114)],
    [finish,spin([[.014,0],[.015,.016],[.009,.022],[.0085,.04]],n).moved(0,.008,.068)],...ring([[finish,bar([.004,.05,0],[.026,.052,0],.0045,6)],[finish,dome(.006,.004,8,2).turned(1,Math.PI/2).moved(.026,.052,0)]],4,{axis:[0,1,0]}).map(([f,m])=>[f,m.moved(0,0,.068)]),
    [finish,spin([[.009,.04],[.009,.056],[.005,.06],[0,.06]],10).moved(0,0,.068)]],o)
  const parts=[[finish,spin([[.15,0],[.15,.02],[.1,.03],[.095,.07],[.1,.075],[.1,.09],[.088,.1],[.085,.48],[.115,.5],[.115,.53],[.1,.55],[.085,.62],[.045,.67],[.03,.68]],n+6)],
    ...place([[finish,plate(circle(.022,5),{z1:.045,bevel:.004})]],{at:[0,.675,0],out:[0,1,0]}),...ring(bolt({r:.011,at:[.125,.02,0],out:[0,1,0]}),8,{axis:[0,1,0]})]
  for(const [a,r] of [[0,.055],[Math.PI/2,.042],[-Math.PI/2,.042]]){
    const d=[Math.sin(a),0,Math.cos(a)]
    parts.push(...place([[finish,turn([[r*1.05,.07],[r*1.05,.115],[r*1.3,.118],[r*1.3,.15],[r*1.15,.16],[r*.4,.165],[0,.165]],n)],[finish,plate(circle(r*.34,5),{z0:.165,z1:.19,bevel:.003})],...ring([[finish,box(r*.16,r*.2,.03,[r*1.3,0,.134],.003)]],8)],{at:[0,.4,0],out:d}))
    if(a)parts.push([F.STEEL,tubeMesh(curve([[d[0]*.14,.37,0],[d[0]*.13,.3,.05],[d[0]*.09,.33,.075]],4),.0035,{n:4})])
  }
  return done(parts,o)
}

// Meter on a wall (z=0), centred. kind 'electric' (cabinet with window and dial, conduits), 'gas' (tin body with two pipes and counter).
export function meterBox({kind='electric',w=kind==='electric'?.34:.27,h=kind==='electric'?.48:.33,d=.17,finish=F.GREY,n=16,...o}={}){
  if(kind==='gas'){
    const parts=[[finish,box(w,h*.7,d,[0,-h*.12,d/2+.03],.03)],[finish,box(w*1.03,.012,d*1.04,[0,-h*.04,d/2+.03],.004)],[F.WHITE,box(w*.56,h*.2,.03,[0,h*.02,d+.035],.006)],[F.GAP,plate(rect(w*.44,h*.065,.003),{z0:d+.05,z1:d+.0508}).moved(0,h*.035,0)],[F.CLEAR,plate(rect(w*.48,h*.085,.004),{z0:d+.05,z1:d+.054,bevel:.002}).moved(0,h*.035,0)]]
    for(let i=0;i<6;i++)parts.push([i<4?F.WHITE:F.RED,plate(rect(w*.05,h*.045),{z0:d+.0508,z1:d+.0515}).moved((i-2.5)*w*.068,h*.035,0)])
    for(const s of [-1,1])parts.push([F.YELLOW,tubeMesh(bend([[s*w*.3,h*.2,d/2+.03],[s*w*.3,h*.62,d/2+.03],[s*w*(s>0?1.1:.3),h*(s>0?.62:1),d/2+.03]],.04,4),.0145,{n:10})],[F.BRASS,plate(circle(.026,6),{z0:-.012,z1:.022,bevel:.003,back:true}).turned(0,-Math.PI/2).moved(s*w*.3,h*.25,d/2+.03)])
    parts.push([F.YELLOW,box(.075,.011,.012,[-w*.3+.02,h*.5,d/2+.055],.003)],[F.BRASS,disc(.02,0,.02,10).moved(-w*.3,h*.5,d/2+.035)])
    return done(parts,o)
  }
  const parts=[[finish,box(w,h,d,[0,0,d/2],.008)],[F.GAP,plate(rect(w-.02,h-.02,.01),{z0:d,z1:d+.0008})],[finish,plate(rect(w-.028,h-.028,.008),{z0:d,z1:d+.007,bevel:.002,holes:[rect(w*.5,h*.3,.01,2,0,h*.2)]})],
    [F.WHITE,plate(rect(w*.5,h*.3),{z0:d,z1:d+.0012}).moved(0,h*.2,0)],[F.CLEAR,plate(rect(w*.5,h*.3,.01,2),{z0:d+.0045,z1:d+.006}).moved(0,h*.2,0)],
    [F.BLACK,plate(rect(w*.3,h*.055),{z0:d+.0012,z1:d+.002}).moved(0,h*.27,0)],[F.ALUMINIUM,box(w*.36,.0025,.002,[0,h*.17,d+.0022],.0004)],[F.PLASTIC,border(rect(w*.54,h*.34,.012),rect(w*.5,h*.3,.01),{z0:d+.007,z1:d+.01,bevel:.001}).moved(0,h*.2,0)],
    [F.YELLOW,plate([[0,.034],[.032,-.02],[-.032,-.02]],{z0:d+.007,z1:d+.0076}).moved(0,-h*.12,0)],[F.BLACK,plate([[.004,.02],[-.007,-.002],[-.001,-.002],[-.004,-.015],[.007,.004],[.001,.004]],{z0:d+.0076,z1:d+.0081}).moved(0,-h*.12,0)],
    [F.STEEL,disc(.012,d+.007,d+.012,12).moved(w*.38,-h*.1,0)],[F.GAP,box(.002,.012,.001,[w*.38,-h*.1,d+.0122],.0003)]]
  for(let i=0;i<5;i++)parts.push([F.WHITE,plate(rect(w*.04,h*.036),{z0:d+.002,z1:d+.0025}).moved((i-2)*w*.056,h*.27,0)])
  for(const s of [-1,1])parts.push([F.STEEL,bar([-w/2-.003,s*h*.33-.02,d-.012],[-w/2-.003,s*h*.33+.02,d-.012],.006,8)])
  for(const x of [-.25,.1])parts.push([F.GALVANISED,bar([x*w,-h/2-.3,d*.4],[x*w,-h/2,d*.4],.0135,10,false)],[F.GALVANISED,spin([[.0135,-.03],[.02,-.028],[.02,0]],8).moved(x*w,-h/2,d*.4)])
  return done(parts,o)
}
