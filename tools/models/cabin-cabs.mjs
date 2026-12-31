import {cabShell} from '../../src/game/automotive-cab.js'
import {Mesh,vertex,pod,block,lathe,steps,mix} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {HEAVY} from '../../src/game/cabin-parts.js'
import {CREW} from './rescue-engine-cab.mjs'
import {Bin,frontSeat,bench,looseBelt,tube,loft,brick} from './cabin-seats.mjs'
import {dashboard,pedals} from './cabin-dash.mjs'

// The inside of the upright cabs: lorry and tanker, and the fire engine.
// Walls follow the outline of the shell (automotive-cab.js), a hand's width in.
const IN=-.05,GLASS=-.014
const looks={
  truck:{wall:F.GREY,top:F.CREAM,trim:F.WOOD},
  crew:{wall:F.GREY,top:F.WHITE,trim:F.ALUMINIUM}
}
export function cab(name){
  const shell=name==='crew'?cabShell(name,CREW):cabShell(name),{head,x:side,z}=HEAVY[name],{w,front,back,low,high,corner,screen:{y:[y0]}}=shell
  const hz=z,floor=head-.985,half=w/2+IN
  const base=x=>{
    const over=Math.max(0,Math.abs(x)-(half-corner))
    return [y0-.03,front+.07+corner-Math.sqrt(Math.max(0,corner**2-over**2))]
  }
  const wheel=[-side,head-.36,hz-.43],edge=[Math.min(y0-.01,wheel[1]+.0),wheel[2]-.12]
  const d={name,side,head,hz,floor,wheel,tilt:.72,radius:.2,base,edge,width:2*half-.16,trim:looks[name].trim,console:.5}
  const bin=new Bin()
  walls(bin,shell,d,looks[name])
  bin.take(dashboard(d))
  pedals(bin,d)
  for(const s of [-1,1]){
    bin.take(frontSeat({side:-s,upright:true,arms:name==='truck'}),m=>m.moved(s*side,head,hz))
    // Pedestal under each seat.
    bin.add(F.DARK_STEEL,brick([s*side,(floor+head-.94)/2,hz-.18],[.3,Math.max(.05,head-.94-floor),.4]))
  }
  bin.take(looseBelt([half-.03,head+.02,hz+.24],[half-.02,floor+.12,hz+.2]))
  extras[name](bin,{...d,shell,half,back,high,front})
  return bin
}
// The way of the outline at one place, as a direction.
function along(shell,a,y,sign){
  const p=shell.point(a-.01,y),q=shell.point(a+.01,y),d=q.map((x,k)=>(x-p[k])*sign),l=Math.hypot(...d)
  return d.map(x=>x/l)
}
// One half of the walls as a grid over (way along the outline, height), with
// the windows left out, a frame around each, and its mirror image.
function walls(bin,shell,{floor},{wall,top}){
  const {windows,screen:{to,y:[y0,y1]},high,length}=shell,holes=[[-1,to,y0,y1],...windows]
  const sort=list=>[...new Set(list)].sort((a,b)=>a-b)
  const as=sort([0,to,...windows.flatMap(([a,b])=>[a,b]),...shell.columns()].filter((a,i,l)=>a<=length&&a>=0))
  const ys=sort([floor,...holes.flatMap(([,,a,b])=>[a,b]),high-.07]),meshes=new Map()
  const at=(a,y)=>{const v=shell.on(a,y,IN);for(let k=3;k<6;k++)v[k]*=-1;return v}
  for(let i=1;i<as.length;i++)for(let j=1;j<ys.length;j++){
    const a=(as[i-1]+as[i])/2,y=(ys[j-1]+ys[j])/2
    // Nobody sees the wall behind the dashboard.
    if(as[i]-as[i-1]<.004||a<to&&y<y0||holes.some(([a0,a1,h0,h1])=>a>a0&&a<a1&&y>h0&&y<h1))continue
    const finish=y>y0?top:wall
    if(!meshes.has(finish))meshes.set(finish,new Mesh())
    meshes.get(finish).quad(at(as[i],ys[j-1]),at(as[i-1],ys[j-1]),at(as[i-1],ys[j]),at(as[i],ys[j]))
  }
  for(const [finish,mesh] of meshes)bin.add(finish,mesh.both())
  for(const [a0,a1,h0,h1] of holes){
    // Bottom, rear edge, top, and the front edge of a side window.
    const edges=[[a0,h0,a1,h0],[a1,h0,a1,h1],[a1,h1,a0,h1],...a0<0?[]:[[a0,h1,a0,h0]]],frame=new Mesh()
    edges.forEach(([a,y,b,h],k)=>{
      const parts=k%2?1:4,start=Math.max(0,a),end=Math.max(0,b)
      for(let i=0;i<parts;i++){
        const [p,q]=[i/parts,(i+1)/parts].map(t=>[mix(start,end,t),mix(y,h,t)])
        const n=k%2?along(shell,a,h0,k===1?-1:1):[0,k?-1:1,0]
        frame.quad(...[[p,GLASS],[q,GLASS],[q,IN],[p,IN]].map(([[s,t],lift])=>vertex(shell.on(s,t,lift).slice(0,3),n)))
      }
    })
    bin.add(F.BLACK,frame.both())
  }
  // Roof and floor in strips that follow the walls.
  const zs=steps(shell.front+.12,shell.back-.07,4),half=shell.w/2-.09
  loft(zs.map(z=>[-half,0,half].map(x=>[x,high-.07,z])),{flip:true,pick:()=>top,out:bin})
  loft(zs.map(z=>[-half,0,half].map(x=>[x,floor,z])),{pick:()=>F.RUBBER,out:bin})
}
// Handle, pocket and armrest on each door, visors, lamp and grab handles.
function common(bin,{half,head,hz,side,floor,shell,front,high,edge}){
  const top=shell.screen.y[1],belt=shell.windows[0][2]
  for(const s of [-1,1]){
    const x=s*(half-.02)
    bin.add(F.LEATHER,brick([x-s*.03,belt-.16,hz-.12],[.07,.05,.44])).add(F.PLASTIC,brick([x-s*.03,floor+.2,hz-.1],[.08,.2,.5]))
    bin.add(F.CHROME,brick([x-s*.012,belt-.08,hz-.42],[.012,.03,.12])).add(F.GAP,brick([x-s*.004,belt-.08,hz-.42],[.012,.05,.15]))
    bin.add(F.YELLOW,tube([[x-s*.05,belt+.1,front+.6],[x-s*.075,belt+.14,front+.6],[x-s*.075,belt+.5,front+.56],[x-s*.05,belt+.54,front+.56]],.011,5,{}))
    bin.add(F.BLACK,brick([s*side*.95,top+.03,front+.27],[.62,.02,.17]))
  }
  bin.add(F.GREY,brick([0,high-.085,hz],[.2,.03,.14])).add(F.WHITE,brick([0,high-.102,hz],[.15,.006,.1]))
  // Papers on the dashboard, a mug that somebody forgot.
  bin.add(F.WHITE,brick([.42,edge[0]+.035,edge[1]-.2],[.21,.006,.15]).turned(0,0),brick([.5,edge[0]+.03,edge[1]-.16],[.2,.004,.14]))
  bin.add(F.RED,lathe([[.034,0],[.036,.085],[.031,.085],[.03,.01],[0,.01]],10).moved(.2,edge[0]+.02,edge[1]-.12))
}
const extras={
  // A bunk behind the seats with its curtain, a radio in the roof, a fan.
  truck(bin,d){
    const {half,back,floor,high,hz,front,shell}=d,top=shell.screen.y[1],z=back-.33,y=floor+.42
    common(bin,d)
    bin.add(F.PLASTIC,brick([0,(floor+y)/2,z],[2*half-.1,y-floor,.5]))
    bin.add(F.WHITE,pod([.0,y+.07,z],[2*half-.14,.16,.5],.35,12,4)).add(F.BLUE,pod([-.18,y+.12,z],[1.5,.13,.52],.4,12,4)).add(F.CREAM,pod([half-.33,y+.19,z],[.44,.14,.32],.55,10,5))
    bin.add(F.STEEL,tube([[-half+.05,high-.17,back-.62],[half-.05,high-.17,back-.62]],.011,5,{}))
    for(const s of [-1,1])loft(steps(0,1,10).map(t=>[[s*(half-.06-t*.34),high-.18,back-.62+(Math.round(t*10)%2)*.05],[s*(half-.06-t*.3),y+.05,back-.62+(Math.round(t*10)%2)*.06]]),{pick:()=>F.CLOTH,out:bin,flip:s>0}),
      loft(steps(0,1,10).map(t=>[[s*(half-.06-t*.34),high-.18,back-.62+(Math.round(t*10)%2)*.05],[s*(half-.06-t*.3),y+.05,back-.62+(Math.round(t*10)%2)*.06]]),{pick:()=>F.CLOTH,out:bin,flip:s<0})
    bin.add(F.BLACK,brick([0,top+.075,front+.3],[.2,.055,.16])).add(F.AMBER_LENS,brick([-.03,top+.08,front+.382],[.08,.02,.004]))
    bin.add(F.BLACK,tube(steps(0,1,9).map(t=>[.12+.05*Math.sin(t*20),top+.05-.24*Math.sin(t*3.1),front+.36]),.005,4,{}))
    bin.add(F.STEEL,lathe([[.075,0],[.078,.012],[.075,.024]],12).turned(0,Math.PI/2).moved(-.98,top-.1,front+.36)).add(F.BLACK,pod([-.98,top-.1,front+.37],[.13,.13,.02],1,8,3))
  },
  // A second row with breathing sets, helmets on hooks, a bank of switches.
  crew(bin,d){
    const {half,back,high,hz,floor,shell,front,edge,head}=d,rear=hz+1.42,top=shell.screen.y[1]
    common(bin,d)
    bin.take(bench({width:2*half-.3,heads:[-1,0,1]}),m=>m.moved(0,head-.02,rear))
    for(const x of [-.72,-.24,.24,.72]){
      bin.add(F.YELLOW,lathe([[0,0],[.07,.012],[.075,.05],[.075,.42],[.05,.47],[.02,.48],[.02,.52],[0,.52]],10).moved(x,head-.6,rear+.36))
      bin.add(F.STEEL,brick([x,high-.24,back-.12],[.03,.03,.1])).add(x<0?F.YELLOW:F.WHITE,pod([x,high-.36,back-.24],[.26,.2,.33],1,12,6)).add(F.GLOSS_BLACK,pod([x,high-.39,back-.36],[.2,.09,.06],.7,8,4))
    }
    // Rows of lit switches over the windscreen, with a handset on each side.
    bin.add(F.BLACK,block([0,top+.075,front+.34],[1.0,.1,.12],.012))
    for(let i=0;i<9;i++)bin.add([F.RED_LENS,F.AMBER_LENS,F.SCREEN][i%3],brick([-.4+i*.1,top+.075,front+.402],[.06,.03,.004]))
    for(const s of [-1,1])bin.add(F.BLACK,brick([s*.16,edge[0]-.1,edge[1]+.05],[.05,.16,.04]))
    bin.add(F.SCREEN,brick([.42,edge[0]+.13,edge[1]-.04],[.26,.17,.012]).turned(0,0)).add(F.BLACK,brick([.42,edge[0]+.13,edge[1]-.055],[.29,.2,.016]),brick([.42,edge[0]+.02,edge[1]-.07],[.05,.1,.03]))
  }
}
