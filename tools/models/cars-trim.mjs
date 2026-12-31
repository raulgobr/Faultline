import {TAU} from '../../src/game/common.js'
import {Mesh,merge,sheet,sweep,cut,box2,steps,mix,smooth,vertex,unit,round,rounded,block,lathe,dense} from '../../src/game/automotive-mesh.js'
import {section,offset,around,at,normal,plus} from './cars-tools.mjs'

// Things that are bolted onto the panels: mirrors, door handles, mouldings,
// sill covers and roof rails.
const power=(t,e)=>Math.sign(t)*Math.abs(t)**e
const sum=(...m)=>merge(...m)

export function mirror(fine){
  const {spec}=fine,[x,y,z]=spec.mirror,[w,h,d]=spec.mirrorSize||[.19,.13,.12],back=z+d*.45,deep=d*.95,e=.55
  const ring=(u,k,shrink=1)=>[x+w*.5*shrink*k*power(Math.cos(u),e),y+h*.5*shrink*k*power(Math.sin(u),e)]
  // Row 0 is the open back, row 1 the nose of the housing.
  const shell=(u,t)=>{
    const a=t*TAU/4,k=Math.max(0,Math.cos(a))**.55,[px,py]=ring(u,Math.max(.001,k))
    return [px-.012*Math.sin(a),py,back-deep*Math.sin(a)]
  }
  const around=steps(0,TAU,18),body=sheet(around,[0,.22,.46,.68,.86,.96,1],shell,{flip:true,h:.01,k:.002,ab:(u,t,p)=>[p[0],p[1]]})
  const split=y-h*.17,[foot,cap]=cut(body,box2(x-1,x+1,y-1,split))
  const rim=(k0,z0,k1,z1)=>sheet(around,[0,1],(u,t)=>[...ring(u,mix(k0,k1,t)),back+mix(z0,z1,t)],{h:.01})
  const plastic=[foot,rim(1,0,.985,.004),rim(.985,.004,.93,.004),rim(.93,.004,.925,-.015)]
  // The glass itself comes with the lamps and badges, in front of this plate.
  const plate=new Mesh(),centre=vertex([x,y,back-.014],[0,0,1]),line=around.map(u=>vertex([...ring(u,.93),back-.014],[0,0,1]))
  line.slice(1).forEach((p,i)=>plate.tri(centre,line[i],p))
  // The repeater wraps from the outer end to the front.
  const strip=steps(.16,.72,8).map(t=>{
    const p=shell(.16,t),q=shell(.16,t+.01),r=shell(.17,t),a=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],b=[r[0]-p[0],r[1]-p[1],r[2]-p[2]]
    const n=unit(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]),s=n[0]<0?-1:1
    return vertex(p,n.map(v=>v*s))
  })
  const [amber,seat]=[[.0062,.0025],[.0085,.0012]].map(([k,l])=>sweep(strip,section([[k,-.003],[k*.8,l],[-k*.8,l],[-k,-.003]]),{caps:true}))
  const door=fine.body.house.row(fine.body.house.find(['z',z+.01]),-.03)
  const arm=sweep([[x-w*.2,y-h*.42,z+.004],[x-w*.42,y-h*.62,z+.006],[mix(x-w*.45,door[0],.6),mix(y-h*.62,door[1],.75),z+.008],[door[0]-.012,door[1]-.012,z+.01]]
    .map(p=>vertex(p,[0,0,1])),round(.034,10,.55))
  const parts={paint:[cap],plastic:[...plastic,plate,arm],amber:[amber],gloss:[seat]}
  // Vans have a second, wide-angle glass and an arm above.
  if(h>.2){
    const top=fine.body.house.row(fine.body.house.find(['z',z+.06]),.42)
    parts.plastic.push(sweep([[x-w*.2,y+h*.3,z],[x-w*.5,y+h*.32,z+.01],[top[0]-.01,top[1],z+.05]].map(p=>vertex(p,[0,0,1])),round(.02,8,.7)),
      block([x,y-h*.2,back-.004],[w*.84,.012,.014],.003))
  }
  return parts
}

// A pull handle over a scooped cup, with the key cylinder at its rear end.
export function handles(fine){
  const {spec,side}=fine,out={paint:[],bright:[],plastic:[],dark:[]}
  spec.handles.forEach(([z0,z1,y],index)=>{
    const a0=fine.z(z0),a1=fine.z(z1),l=a1-a0,m=a0+l*.44
    // The cup is cut first: its rim is rolled like every other opening.
    const line=dense(rounded(box2(m-l*.29,m+l*.29,y-.026,y+.026),.024,3),.04),cx=m,cy=y
    const inner=offset(line,-.004,true)
    side.take(inner)
    out.paint.push(sheet(steps(0,line.length,line.length),[0,.24,.6,1],(i,t)=>{
      const k=((i%line.length)+line.length)%line.length,j=Math.floor(k),f=k-j,p=inner[j],q=inner[(j+1)%line.length]
      return at(side.on(mix(mix(p[0],q[0],f),cx,t),mix(mix(p[1],q[1],f),cy,t),-.017*smooth(0,.62,t)))
    },{flip:true,h:.02,k:.01}))
    const lift=t=>.0045+.0175*Math.min(1,smooth(0,.2,t)*smooth(0,.2,1-t)*1.05)
    const grip=(u,v)=>{
      const t=u,ends=Math.min(1,Math.sqrt(Math.max(0,1-Math.abs(2*t-1)**7))),hh=(.0128+.002*Math.sin(t*Math.PI))*Math.max(.05,ends),tt=.0062*Math.max(.1,ends)
      return at(side.on(a0+l*t,y+hh*power(Math.sin(v),.75),lift(t)+tt*power(Math.cos(v),.75)))
    }
    out.paint.push(sheet([.001,.04,.14,.32,.68,.86,.96,.999],steps(0,TAU,8),grip,{h:.004,k:.05,flip:true}))
    // Feet below both ends, then a bright line along the lower edge.
    for(const t of [.05,.95]){
      const p=side.on(a0+l*t,y,.003)
      out.dark.push(sheet(steps(0,TAU,8),[0,1],(u,k)=>at(side.on(a0+l*t+.0165*Math.cos(u)*(1-.1*k),y+.0145*Math.sin(u)*(1-.1*k),.006*k-.002)),{h:.05,k:.05}))
    }
    if(!index)out.bright.push(...lock(side,a0+l*.94,y))
  })
  return out
}
function lock(side,a,y){
  const v=side.on(a,y,.0118),yaw=Math.atan2(v[3],v[5])
  return [lathe([[.0062,0],[.0062,.0012],[.005,.0018],[0,.0018]],12).turned(0,Math.PI/2).turned(1,yaw).moved(v[0],v[1],v[2])]
}

// Black cover over the sill, with two caps where the jack goes.
export function sill(fine){
  const {fine:draw,side}=fine,out={plastic:[],gap:[]}
  if(!draw.sill)return out
  const {from,to,low,high,out:d}=draw.sill,a=steps(fine.z(from),fine.z(to),22)
  const line=a.map(s=>side.on(s,(low+high)/2)),h=(high-low)/2
  out.plastic.push(sweep(around(line,[0,2,0]).map(v=>v),section([[h+.004,-.006],[h,d*.75],[h-.008,d],[.004,d],[0,d-.0035],[-.004,d],[-h+.012,d*.9],[-h,d*.3],[-h-.006,-.014]]),{caps:true}))
  // Two caps where the jack goes.
  for(const at of [fine.z(from)+.2,fine.z(to)-.2]){
    const cap=dense(rounded(box2(at-.035,at+.035,low+.016,high-.012),.008,2),.05)
    out.gap.push(sweep(cap.map(([a,y])=>side.on(a,y,d-.0005)),[[.0018,.0012,0,1],[-.0018,.0012,0,1]],{closed:true}))
  }
  return out
}
// The wing above the rear window of an SUV, black below.
export function wing({spec}){
  if(!spec.spoiler)return {paint:[],plastic:[]}
  const [w,y,z]=spec.spoiler,n=18,at=(x,t)=>[x,y-.02*(x/w)**2+.018*Math.sin(t),z-.06*(x/w)**3+.115*Math.cos(t)]
  const made=(from,to)=>sheet(steps(0,w,7),steps(from,to,n/2),at),tip=new Mesh(),ring=steps(0,TAU,n).map(t=>vertex(at(w,t),[1,0,0]))
  for(let i=2;i<n;i++)tip.tri(ring[0],ring[i-1],ring[i])
  const slot=steps(-.16,.16,4).map(x=>vertex([x,y-.02*(x/w)**2+.002,z+.1165],[0,0,1]))
  return {paint:[made(0,Math.PI),tip],plastic:[made(Math.PI,TAU),sweep(slot,section([[.007,-.002],[.006,.0015],[-.006,.0015],[-.007,-.002]]),{caps:true})]}
}
// Rub strip along the flanks of a van.
export function moulding(fine){
  const {fine:draw,side}=fine
  if(!draw.moulding)return []
  const {y,h,from,to}=draw.moulding,runs=[[from,-.63],[-.61,-.51],[-.49,.63],[.65,1.18],[2.06,to]]
  return runs.map(([z0,z1])=>{
    const line=dense([[fine.z(z0),y],[fine.z(z1),y]],.12,false).map(([a,b])=>side.on(a,b)),k=h/2
    return sweep(around(line,[0,3,0]),section([[k,-.004],[k-.004,.009],[k-.012,.0125],[.012,.0125],[.009,.0095],[-.009,.0095],[-.012,.0125],[-k+.012,.0125],[-k+.004,.009],[-k,-.004]]),{caps:true})
  })
}
// Rails on feet along the roof of an SUV.
export function rails(fine,house){
  const {spec}=fine
  if(!spec.rails)return {bar:[],foot:[]}
  const [x,z0,z1]=spec.rails,bow=z=>x-.02*smooth(.6,1,Math.abs(2*(z-z0)/(z1-z0)-1))
  const rise=t=>.05*Math.min(1,smooth(0,.12,t)*smooth(0,.12,1-t)*1.02)
  const path=steps(0,1,18).map(t=>{const z=mix(z0,z1,t),v=house.onRoof(bow(z),z);return vertex([v[0],v[1]-.006+rise(t),v[2]],[0,1,0])})
  const foot=[.045,.5,.955].map(t=>{
    const z=mix(z0,z1,t),v=house.onRoof(bow(z),z),h=rise(t)+.004
    return sheet(steps(0,TAU,12),[0,.45,1],(u,k)=>[v[0]+(.021-.007*k)*power(Math.cos(u),.6),v[1]-.004+h*k,v[2]+(.085-.045*smooth(0,1,k))*power(Math.sin(u),.6)],{h:.02,k:.02,flip:true})
  })
  return {bar:[sweep(path,round(.0155,8,1.15),{caps:true})],foot}
}
