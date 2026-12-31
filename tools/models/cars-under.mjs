import {TAU} from '../../src/game/common.js'
import {Mesh,merge,sheet,sweep,steps,mix,smooth,vertex,round,lathe,pod} from '../../src/game/automotive-mesh.js'
import {deck} from '../../src/game/automotive-skin.js'
import {section,at,plus,crate} from './cars-tools.mjs'
import {uv} from './cars-body.mjs'

// What is seen through the wheel arches, under a car on its roof and below a
// bonnet that has come off.
const pipe=(points,r,n=8)=>sweep(points.map(p=>vertex(p,[0,1,0])),round(r,n),{caps:true})

// Liners follow the rim of the arch, with ribs pressed around them.
export function liners({spec,skin}){
  const out=[]
  for(const h of skin.hubs){
    const low=spec.lip??.2,from=Math.asin(Math.max(-1,(low-h.y)/h.arch)),wall=skin.on(h.a,h.y)[0]-.34
    const arc=(t,d)=>{
      const angle=mix(from,Math.PI-from,t),rib=d>.12&&d<.94?.006*(Math.abs((d*7)%1-.5)<.22?1:0):0,r=h.arch+.006+.012*smooth(0,.1,d)-rib
      const p=skin.on(h.a+h.arch*Math.cos(angle),h.y+h.arch*Math.sin(angle))
      const z=h.z+r*Math.cos(angle)*(h.a?1:1)
      return [mix(p[0]-.03,wall,d),h.y+r*Math.sin(angle),mix(p[2],z,smooth(0,.15,d))]
    }
    const rows=[0,.12,.4,.7,1],top=steps(0,1,12)
    const inward=(f,o)=>sheet(top,rows,f,{h:.004,k:.004,...o})
    let mesh=inward(arc)
    // The sheet has to face the wheel.
    let sum=0
    for(const v of mesh.v)sum+=v[3]*0+v[4]*(h.y-v[1])+v[5]*(h.z-v[2])
    if(sum<0)mesh=mesh.reversed()
    out.push(mesh)
    const back=new Mesh(),hub=vertex([wall,h.y,h.z],[1,0,0])
    top.slice(1).forEach((t,i)=>back.tri(hub,vertex(arc(top[i],1),[1,0,0]),vertex(arc(t,1),[1,0,0])))
    out.push(back)
  }
  return out
}

// Floor pan, exhaust, tank and axles. The plain model already closes the view
// with a dark box down to 0.2 m; all of this hangs below it.
export function underbody({spec,skin}){
  const front=spec.hubs[0],rear=spec.hubs[1],floor=(spec.floor??.33)-.13,out={pan:[],steel:[],rust:[],dark:[],alloy:[]}
  const half=(spec.keel??1.24)/2,z0=front.z+.35,z1=rear.z-.32
  const press=x=>floor-.004+.012*(Math.abs((Math.abs(x)*7.2)%1-.5)<.24?1:0)
  out.pan.push(sheet(steps(z0,z1,9),[0,.1,.14,.2,.24,.33,.37,.43,.47,.56,half],(z,x)=>[x,press(x),z],{flip:true,h:.004,k:.004}))
  // Exhaust: manifold pipe, resonator, bend over the axle, rear silencer.
  const y=floor-.045,[tip,mouth]=spec.exhaust||[.45,.285],last=skin.point(skin.length,4)[2]
  const line=[[.06,y+.02,front.z+.1],[.05,y,front.z+.5],[.03,y,0],[.03,y,rear.z-.5],[.1,y+.03,rear.z-.2],[.16,y+.05,rear.z+.1],[.2,y+.04,rear.z+.3]]
  out.rust.push(pipe(line,.027,6),lathe([[.02,-.24],[.068,-.19],[.068,.19],[.02,.24]],9).turned(0,Math.PI/2).moved(.03,y,-.15))
  out.steel.push(pod([.12,y+.06,Math.min(last-.32,rear.z+.5)],[.62,.15,.26],.55,12,5))
  if(spec.exhaust!==false)for(const s of [-1,1])out.steel.push(pipe([[s*(tip-.2),y+.06,last-.42],[s*tip,mouth-.01,last-.34],[s*tip,mouth,last-.24]],.026,6))
  else out.dark.push(pipe([[.2,y+.06,last-.5],[.45,y+.07,last-.36],[.45,y+.07,last-.1]],.027,9))
  // Tank ahead of the rear axle, spare wheel well behind it.
  out.dark.push(pod([-.28,floor-.03,rear.z-.42],[.62,.13,.42],.35,12,4),pod([-.18,floor+.03,rear.z+.5],[.56,.14,.5],.6,12,4))
  for(const h of [front,rear]){
    const r=h.r
    out.dark.push(pipe([[-spec.track+.12,h.y-.02,h.z],[-.3,h.y-.05,h.z+.03],[.3,h.y-.05,h.z+.03],[spec.track-.12,h.y-.02,h.z]],h===rear?.034:.019,6))
    for(const s of [-1,1]){
      // Lower arm, strut with its spring, and the link of the anti-roll bar.
      out.dark.push(sweep([[s*.3,h.y-.1,h.z+.14],[s*(spec.track-.16),h.y-.11,h.z+.01]].map(p=>vertex(p,[0,1,0])),round(.05,6,.35),{caps:true}))
      const foot=[s*(spec.track-.17),h.y-.04,h.z+.02],head=[s*(spec.track-.25),h.y+r+.05,h.z+.03]
      // A sleeve stands for the spring: nobody sees its coils behind a wheel.
      const leg=t=>[0,1,2].map(k=>mix(foot[k],head[k],t))
      out.steel.push(pipe([foot,leg(.45)],.026,6))
      out.dark.push(pipe([leg(.42),leg(.97)],.052,8))
    }
  }
  // Sill beams with their drain plugs, and the tray below the engine.
  for(const s of [-1,1])out.pan.push(crate([s*(half-.02),floor-.012,(z0+z1)/2],[.09,.05,z1-z0-.1],-1))
  out.pan.push(crate([0,floor-.02,front.z-.12],[1.0,.03,.72],-1),crate([0,floor-.036,front.z-.05],[.5,.006,.3],-1))
  return out
}

// The engine bay under the bonnet: tub, engine with its cover, battery, air
// box, tanks, strut towers and hoses.
export function engine({spec,skin}){
  const nose=skin.point(0,5)[2]+.2,{y,z}=spec.hubs[0],back=z+.62,x=.7,low=y+.12
  const lip=[skin.point(0,skin.top)[1]-.055,skin.point(skin.find(['z',z]),skin.top)[1]-.07]
  const out={tub:[],dark:[],paint:[],plastic:[],steel:[],alloy:[],rubber:[],yellow:[],white:[],red:[]}
  const corners=[[-x,nose,lip[0]],[-x,back,lip[1]],[x,back,lip[1]],[x,nose,lip[0]]],tub=new Mesh()
  corners.forEach((a,i)=>{
    const b=corners[(i+1)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[(b[1]-a[1])/l,0,(a[0]-b[0])/l]
    tub.quad(...[[b[0],low,b[1]],[a[0],low,a[1]],[a[0],a[2],a[1]],[b[0],b[2],b[1]]].map(p=>vertex(p,n)))
  })
  tub.quad(...corners.map(([a,b])=>vertex([a,low,b],[0,1,0])))
  out.tub.push(tub)
  const top=lip[1]-.075,c=z+.02,B=(p,s)=>crate(p,s)
  // Crash beam and radiator stand behind the bumper cover.
  out.steel.push(B([0,y+.13,nose-.02],[1.22,.13,.05]))
  for(const s of [-1,1])out.steel.push(B([s*.46,y+.13,nose+.05],[.1,.11,.14]))
  out.dark.push(B([0,y+.22,nose+.1],[.92,.4,.035]))
  out.plastic.push(B([0,lip[0]-.03,nose+.07],[1.3,.05,.13],.015),B([0,lip[0]-.18,nose+.045],[1.24,.26,.03],.01))
  out.plastic.push(B([0,y+.43,nose+.1],[1.04,.045,.07]))
  // Engine: block, head, ribbed cover, oil cap, belts.
  out.dark.push(B([.04,(low+top)/2-.03,c],[.62,top-low-.08,.44]))
  out.plastic.push(B([.04,top-.012,c],[.56,.05,.36]))
  for(let i=0;i<5;i++)out.plastic.push(B([.04,top+.016,c-.13+i*.065],[.4,.012,.022]))
  out.alloy.push(B([.04,top+.017,c+.155],[.18,.004,.03]))
  out.yellow.push(lathe([[.026,0],[.026,.018],[0,.024]],8).moved(-.15,top+.012,c+.11))
  for(let i=0;i<4;i++)out.alloy.push(pipe([[-.16+i*.13,top-.05,c-.2],[-.16+i*.13,top-.1,c-.3],[-.16+i*.13,top-.2,c-.34]],.02,5))
  // Battery, air box, washer and coolant tanks, brake booster, strut towers.
  out.plastic.push(B([-.5,top-.05,z+.1],[.2,.18,.28]),B([.5,top-.03,z-.22],[.24,.14,.3]))
  out.dark.push(B([-.5,top+.043,z+.1],[.19,.012,.27]))
  out.red.push(lathe([[.014,0],[.012,.022],[0,.022]],8).moved(-.45,top+.05,z+.19))
  out.alloy.push(lathe([[.012,0],[.01,.02],[0,.02]],8).moved(-.55,top+.05,z+.01))
  out.white.push(pod([-.52,top-.04,z-.26],[.18,.16,.18],.5,8,4),pod([.55,top-.02,z+.32],[.13,.13,.16],.5,8,4))
  out.rubber.push(lathe([[.03,0],[.03,.02],[0,.026]],8).moved(-.52,top+.035,z-.26),lathe([[.024,0],[0,.018]],8).moved(.55,top+.042,z+.32))
  out.dark.push(lathe([[.02,-.1],[.11,-.07],[.11,.02],[.06,.05],[0,.05]],10).turned(0,Math.PI/2).moved(-.36,top-.03,back-.09))
  for(const s of [-1,1])out.paint.push(lathe([[.13,-.16],[.115,-.01],[.05,0],[0,-.01]],10).moved(s*.575,top+.005,z+.03))
  // Hoses and looms.
  out.rubber.push(pipe([[.3,top-.05,c-.16],[.36,top-.02,c-.3],[.32,top-.05,nose+.22],[.3,top-.09,nose+.13]],.021,6),
    pipe([[.4,top-.02,z-.1],[.36,top+.01,c+.02],[.24,top+.005,c+.06]],.034,6),pipe([[-.42,top+.03,z+.2],[-.3,top+.01,c+.24],[.1,top-.02,c+.27],[.4,top-.02,c+.3]],.012,4),
    pipe([[-.24,top-.07,c-.17],[-.36,top-.05,c-.24],[-.42,top-.09,nose+.2]],.018,5))
  return out
}

// The black panel below the wipers, with its air slots.
export function cowl(fine){
  const {body,skin,spec}=fine,end=skin.find(spec.bonnet.to),front=fine.frontDeck,sheetOf=(from,to,n,lift)=>sheet(steps(from,to,n),[0,.25,.5,.7,.85,1],front,{up:true,uv}).raised(lift)
  const plastic=[sheetOf(end-.012,end+.42,9,-.012)],gap=[]
  for(const [q0,q1] of [[.12,.42],[.5,.78]])for(let i=0;i<9;i++){
    const q=mix(q0,q1,i/9),w=(q1-q0)/9*.55
    gap.push(sheet(steps(end+.02,end+.055,2),[q,q+w],front,{up:true}).raised(-.0105))
  }
  return {plastic,gap}
}
