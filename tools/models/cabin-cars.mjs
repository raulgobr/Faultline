import {coach} from '../../src/game/automotive-coach.js'
import {steps,mix,block,vertex,sweep,strip,lathe,pod} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {PITCH} from '../../src/game/cabin-parts.js'
import {SEATED} from './cabin-people.mjs'
import {Bin,frontSeat,bench,looseBelt,tube,loft,brick} from './cabin-seats.mjs'
import {dashboard,pedals} from './cabin-dash.mjs'
import {room,shelf,things} from './cabin-room.mjs'

// The four cars of the street and what is special in each of them.
const cars={
  saloon:{doors:[[-.78,.235],[.265,.98]],rear:1.02,benchTop:.0,handles:[-.02,.62],trim:F.WOOD},
  suv:{doors:[[-.74,.235],[.265,.99]],rear:.98,handles:[.0,.66],trim:F.ALUMINIUM,cover:1.75},
  hatch:{doors:[[-.7,.285],[.315,.86]],rear:.9,handles:[.02,.7],trim:F.GLOSS_BLACK,cover:1.42},
  van:{doors:[[-1.62,-.63]],seated:'van',handles:[-1.05],trim:F.PLASTIC,upright:true}
}
export function plan(name){
  const own=cars[name],{spec,body}=coach(name),{head,x:side,z}=spec.seat,{house}=body,{v0}=spec.house
  const hz=z+PITCH,{wheel,tilt,radius}=SEATED[own.seated??'car'],screen=house.find(spec.glass[0].to)
  // The foot of the windscreen as height and place over the width.
  const foot=steps(0,screen,16).map(s=>house.point(s,v0-.02))
  const base=x=>{
    const a=Math.abs(x)
    for(let i=1;i<foot.length;i++)if(foot[i][0]>=a){
      const t=(a-foot[i-1][0])/(foot[i][0]-foot[i-1][0]||1)
      return [mix(foot[i-1][1],foot[i][1],t)-.012,mix(foot[i-1][2],foot[i][2],t)+.035]
    }
    return [foot.at(-1)[1]-.012,foot.at(-1)[2]+.035]
  }
  const belt=house.point(house.find(['z',z]),v0)[1],at=[-side,head+wheel[1],hz-wheel[2]]
  const floor=head-.985,edge=[Math.min(at[1]+.0,base(0)[0]+(own.upright?.06:-.005)),at[2]-.135]
  const d={...own,name,spec,body,side,head,hz,floor,belt,wheel:at,tilt,radius,base,edge,
    width:2*Math.min(foot.at(-1)[0]-.035,spec.seat.width/2+.03),
    front:base(0)[1]+.12,back:own.rear?own.rear+.1:z+.42,half:body.skin.on(body.skin.find(['z',z]),belt-.2)[0]-.06}
  const mirror=house.point(0,spec.house.v1)
  d.mirror=[.01,mirror[1]-.06,mirror[2]+.05]
  d.phone=[.2,edge[0]+.075,edge[1]+.03]
  d.top=x=>{const [y,b]=base(x);return [mix(y,edge[0],.45)+.012,mix(b,edge[1],.45)]}
  d.seat=[side,head-.79,hz-.12]
  return d
}
const TOP=.3 // of the console over the floor, see cabin-dash.mjs
export function interior(name){
  const d=plan(name),bin=room(d.body,d),{side,head,hz}=d
  bin.take(dashboard(d))
  pedals(bin,d)
  for(const s of [-1,1]){
    bin.take(frontSeat({side:-s,upright:d.upright,arms:d.upright}),m=>m.moved(s*side,head,hz))
    // The driver's belt is on the driver, see cabin-people.mjs.
    if(s>0){const x=d.half-.05;bin.take(looseBelt([x-.1,d.belt+.24,hz+.26],[x-.02,d.floor+.1,hz+.2]))}
  }
  // Slots of the defroster and a dome for the light sensor.
  bin.add(F.GAP,sweep(steps(-.62,.62,6).map(x=>{const [y,z]=d.base(x);return vertex([x,y+.012,z+.05],[0,1,0])}),strip(.022,.001)))
  bin.add(F.GLOSS_BLACK,pod([.0,d.base(0)[0]+.012,d.base(0)[1]+.1],[.03,.022,.03],.9,6,4))
  if(d.rear)rear(bin,d)
  else hold(bin,d)
  return bin
}
function rear(bin,d){
  const {spec,body:{house},rear:z}=d,back=house.point(house.length-.001,spec.house.v0),y=d.belt-.0
  const width=2*(d.half-.05),drop=spec.seat.head-.09
  bin.take(bench({width,heads:d.name==='suv'?[-1,0,1]:[-1,1]}),m=>m.moved(0,Math.min(drop,y+.17),z))
  const far=back[2]-.05
  if(!d.cover)return shelf(bin,{y:y+.0,z0:z+.3,z1:far,half:d.half-.02})
  // A blind over the boot, its cassette, and the tailgate's own lining.
  shelf(bin,{y:y+.005,z0:z+.32,z1:far,half:d.half-.03,speakers:false})
  bin.add(F.PLASTIC,tube([[-d.half+.05,y+.0,z+.33],[d.half-.05,y+.0,z+.33]],.028,10),brick([0,y+.012,far-.02],[.9,.02,.05]))
}
// Behind the seats of the van: a steel bulkhead with a barred opening, and in
// the hold shelves, boxes and a cage for the dog.
function hold(bin,d){
  const z=d.spec.seat.z+.42,x=d.half-.02,y0=d.floor,y1=1.98,zEnd=2.45
  const plate=(a,b,c,e)=>bin.add(F.GREY,brick([(a+b)/2,(c+e)/2,z],[b-a,e-c,.02]))
  plate(-x,x,y0,1.36);plate(-x,x,1.82,y1);plate(-x,-.42,1.36,1.82);plate(.42,x,1.36,1.82)
  for(const h of [.55,.8,1.05,1.25])bin.add(F.GREY,...[-1,1].map(s=>brick([0,h+.2,z+s*.012],[2*x-.1,.03,.012])))
  bin.add(F.BLACK,...steps(-.4,.4,10).map(a=>tube([[a,1.36,z],[a,1.82,z]],.005,5)),...steps(1.4,1.78,4).map(h=>tube([[-.42,h,z],[.42,h,z]],.005,5)))
  loft([z+.02,.8,zEnd].map(a=>[-x,-.4,.4,x].map(b=>[b,y0+.05,a])),{flip:false,pick:()=>F.WOOD,out:bin})
  for(const s of [-1,1]){
    loft([z+.02,.8,zEnd].map(a=>[y0,1.2,y1].map(h=>[s*x,h,a])),{flip:s>0,pick:()=>F.GREY,out:bin})
    for(const h of [1.0,1.42]){
      bin.add(F.WOOD,brick([s*(x-.18),h,1.45],[.34,.02,1.7]))
      bin.add(F.STEEL,brick([s*(x-.355),h+.02,1.45],[.012,.05,1.7]))
    }
    for(const a of [.62,1.45,2.28])bin.add(F.STEEL,brick([s*(x-.35),1.1,a],[.025,1.5,.025]))
    const tones=[F.SAND,F.BLUE,F.WOOD,F.ORANGE,F.SAND,F.GREY,F.WOOD]
    for(let i=0;i<7;i++){const h=.14+.04*(i*5%4),w=.2+.03*(i*3%3);bin.add(tones[(i+(s>0?3:0))%7],brick([s*(x-.18),(i%2?1.01:1.43)+h/2,.75+i*.235],[.26,h,w]))}
  }
  // The cage stands in the way between the shelves.
  const c=[0,y0+.38,1.72],size=[.62,.6,.86],bars=[]
  for(const t of steps(-1,1,9))bars.push(tube([[t*size[0]/2,c[1]-.3,c[2]+size[2]/2],[t*size[0]/2,c[1]+.3,c[2]+size[2]/2],[t*size[0]/2,c[1]+.3,c[2]-size[2]/2]],.004,4))
  for(const h of steps(-1,1,5))for(const s of [-1,1])bars.push(tube([[s*size[0]/2,c[1]+h*.3,c[2]+size[2]/2],[s*size[0]/2,c[1]+h*.3,c[2]-size[2]/2]],.004,4))
  for(const h of steps(-1,1,4))bars.push(tube([[-size[0]/2,c[1]+h*.3,c[2]+size[2]/2],[size[0]/2,c[1]+h*.3,c[2]+size[2]/2]],.005,4))
  bin.add(F.STEEL,...bars).add(F.CLOTH,pod([0,y0+.12,1.72],[.56,.14,.78],.5,14,6))
  bin.add(F.CARPET,loft([y1-.02,y1-.02].map((h,i)=>[-x,0,x].map(b=>[b,h,i?zEnd:z])),{flip:true,pick:()=>F.CARPET}).map.get(F.CARPET))
}
// What only a cab has: a partition with a hatch, meter, licence, card reader.
export function taxi(){
  const d=plan('saloon'),bin=new Bin(),z=d.hz+.36,x=d.half-.06,y0=d.belt-.14,y1=d.head+.13
  const frame=[[-x,y0],[x,y0],[x*.8,y1],[-x*.8,y1]]
  bin.add(F.PLASTIC,...frame.map((p,i)=>{const q=frame[(i+1)%4];return tube([[...p,z],[...q,z]],.013,6)}),tube([[-.16,y0,z],[-.16,y1,z]],.011),tube([[.16,y0,z],[.16,y1,z]],.011),tube([[-.16,y0+.2,z],[.16,y0+.2,z]],.009))
  bin.add(F.YELLOW,brick([.0,y0+.1,z+.006],[.27,.15,.006])).add(F.BLACK,...[0,1,2].map(i=>brick([0,y0+.14-i*.035,z+.01],[.2-.05*(i%2),.01,.002])))
  bin.add(F.WHITE,brick([.33,y0+.14,z+.008],[.16,.1,.004])).add(F.SCREEN,brick([-.36,y0+.17,z+.02],[.21,.13,.012]))
  const mz=d.edge[1]+.02,my=d.edge[0]+.155
  bin.add(F.BLACK,brick([.13,my+.055,mz-.02],[.17,.062,.07],.01)).add(F.RED_LENS,brick([.13,my+.06,mz+.0165],[.14,.03,.003]))
  bin.add(F.PLASTIC,tube([[.13,my+.03,mz-.02],[.13,my-.1,mz-.05]],.012)).add(F.WHITE,brick([.44,d.edge[0]+.055,mz-.06],[.17,.11,.004]).turned(0,-.2).moved(0,.19,.01))
  return bin
}
// The patrol car: a computer on an arm, radio, handset, cage behind the seats.
export function police(){
  const d=plan('saloon'),bin=new Bin(),z=d.hz+.36,x=d.half-.08,y0=d.belt-.2,y1=d.head+.14,lap=d.edge[0]-.02,lz=d.edge[1]+.2
  const mesh=[];for(const t of steps(-1,1,16))mesh.push(tube([[t*x,y0,z],[t*x*.82,y1,z]],.0035,4))
  for(const h of steps(y0,y1,9))mesh.push(tube([[-x*mix(1,.82,(h-y0)/(y1-y0)),h,z],[x*mix(1,.82,(h-y0)/(y1-y0)),h,z]],.0035,4))
  bin.add(F.BLACK,...mesh,...[[-x,y0,-x*.82,y1],[x,y0,x*.82,y1],[-x,y0,x,y0],[-x*.82,y1,x*.82,y1]].map(([a,b,c,e])=>tube([[a,b,z],[c,e,z]],.014)))
  bin.add(F.DARK_STEEL,brick([0,0,0],[.31,.022,.23]).turned(1,-.35).moved(.16,lap,lz),tube([[.12,lap-.01,lz],[.09,lap-.3,lz-.02]],.016))
  bin.add(F.GLOSS_BLACK,brick([0,.105,-.115],[.31,.21,.012]).turned(0,-.2).turned(1,-.35).moved(.16,lap+.01,lz)).add(F.SCREEN,brick([0,.107,-.1085],[.285,.182,.002]).turned(0,-.2).turned(1,-.35).moved(.16,lap+.01,lz))
  bin.add(F.GAP,brick([0,.012,.0],[.27,.003,.12]).turned(1,-.35).moved(.16,lap,lz))
  bin.add(F.BLACK,brick([0,d.edge[0]-.19,d.edge[1]+.05],[.19,.06,.05])).add(F.AMBER_LENS,brick([-.03,d.edge[0]-.18,d.edge[1]+.0755],[.07,.018,.002])).add(F.RED_LENS,brick([.05,d.edge[0]-.18,d.edge[1]+.0755],[.02,.018,.002]))
  bin.add(F.BLACK,block([.1,d.edge[0]-.13,d.edge[1]+.07],[.045,.075,.035],.01),tube(steps(0,1,16).map(t=>[.1-.1*t+.012*Math.sin(t*44),d.edge[0]-.17-.07*Math.sin(t*3.14)+.012*Math.cos(t*44),d.edge[1]+.07]),.004,4))
  // A long torch between the seats and a cap on the shelf.
  bin.add(F.BLACK,lathe([[0,0],[.018,0],[.018,.2],[.03,.23],[.03,.27],[0,.272]],12).turned(0,-1.2).moved(.0,d.floor+.42,d.hz-.1))
  return bin
}
export const extras=(name,i)=>{
  const d=plan(name)
  const wz=d.wheel[2]+.455,mid=d.edge[1]+.028,g=mid-.03+.27
  return things[i]({...d,cup:[d.floor+TOP+.03,g+.115+.088]})
}
