import {Erosion,creep,drops} from './erosion.mjs'
import {fbm,mix,noise,ramp,ridged,smooth} from './noise.mjs'
import {DEEP,NATURE,TERRACES,ashore,basin,brookAway,fieldAway,flatAway,inBasin,lakeAway,outside,rise,riseFar} from './plan.mjs'

// From the composition to heights, on finer and finer grids. A coarse one finds
// the valleys, each finer one cuts its own gullies into what it was given.
const RAISE=.1
export class Sheet{
  constructor(left,top,wide,deep,cell){
    if(!Number.isInteger(wide)||!Number.isInteger(deep))throw Error('A grid needs whole cells')
    Object.assign(this,{left,top,wide,deep,cell,n:wide*deep})
    this.h=new Float32Array(this.n)
  }
  each(f){for(let j=0,i=0;j<this.deep;j++)for(let k=0;k<this.wide;k++,i++)f(this.left+k*this.cell,this.top+j*this.cell,i)}
  at(x,z){
    const u=Math.min(this.wide-1.001,Math.max(0,(x-this.left)/this.cell)),v=Math.min(this.deep-1.001,Math.max(0,(z-this.top)/this.cell))
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,at=(p,q)=>this.h[Math.min(this.deep-1,Math.max(0,q))*this.wide+Math.min(this.wide-1,Math.max(0,p))]
    const w=t=>[t*(-.5+t*(1-.5*t)),1+t*t*(-2.5+1.5*t),t*(.5+t*(2-1.5*t)),t*t*(-.5+.5*t)],wa=w(a),wb=w(b)
    let sum=0
    for(let q=0;q<4;q++)for(let p=0;p<4;p++)sum+=wa[p]*wb[q]*at(i+p-1,j+q-1)
    return sum
  }
}
// Everything about a place that does not change while it is worn down.
function survey(sheet){
  const {n}=sheet,want=new Float32Array(n),fixed=new Uint8Array(n),floor=new Float32Array(n),foot=new Float32Array(n),
    hard=new Float32Array(n),tilt=new Float32Array(n),shore=new Float32Array(n)
  sheet.each((x,z,i)=>{
    const out=outside(x,z),{any,place,road}=flatAway(x,z),s=ashore(x,z)
    let w=out>900?riseFar(x,z):mix(rise(x,z),riseFar(x,z),smooth(out/900))
    w=Math.max(w,8+5*fbm(x/170,z/170,3,31))
    // Room for the valley of a road, for a level field and for a beach.
    w*=ramp(-10,150,road)*.75+.25
    w=mix(w,3+2.5*fbm(x/120,z/120,2,33),1-ramp(0,70,fieldAway(x,z)))
    want[i]=w
    shore[i]=s
    foot[i]=Math.min(ramp(4,46,place),ramp(3,30,road),ramp(2,60,s))
    hard[i]=.5+.5*fbm(x/210,z/210,3,51)
    tilt[i]=x*.06-z*.045+26*fbm(x/260,z/260,3,52)
    const bowl=inBasin(x,z)
    if(any<=0||s<0||bowl){fixed[i]=1;floor[i]=bowl?6:any<=0?0:-4}
  })
  return {want,fixed,floor,foot,hard,tilt,shore}
}
// The steepest slope that stands: loose ground at 33 degrees, sound rock up to
// 70, in layers that lie over each other a little tilted.
function standing(facts,h,lean){
  const {want,foot,hard,tilt}=facts
  for(let i=0;i<lean.length;i++){
    const high=ramp(60,190,Math.max(want[i]*.8,h[i])),layer=.5+.5*Math.sin((h[i]+tilt[i])*.155)
    const rock=mix(.95,2.7,Math.pow(layer,1.6)*(.35+.65*hard[i])),loose=.5+.22*hard[i]
    lean[i]=mix(loose,rock,high*ramp(.28,.62,hard[i]+.35*high))*mix(.12,1,foot[i])
  }
}
export function wear(sheet,{steps,cut,seed,start=700}){
  const facts=survey(sheet),{n,h,wide,deep,cell}=sheet,{want,fixed,floor}=facts
  const run=new Erosion(wide,deep,cell,fixed,seed),force=new Float32Array(n),lean=new Float32Array(n),soil=new Float32Array(n)
  sheet.each((x,z,i)=>{
    if(fixed[i])h[i]=floor[i]
    force[i]=cut*RAISE*(.7+.6*(1-facts.hard[i]))*(1+.5*noise(x/60,z/60,57))*mix(.5,1,ramp(20,120,want[i]))
    soil[i]=.35*(1-ramp(15,90,want[i]))
  })
  for(let t=0;t<steps;t++){
    if(t%3===0)standing(facts,h,lean)
    run.step(h,{want,raise:RAISE,cut:force,lean,start:Math.max(start,cell*cell*1.5)})
    creep(h,wide,deep,soil,fixed)
  }
  run.drain(h)
  run.gather()
  return {...facts,flow:run.area}
}
export function refine(from,left,top,wide,deep,cell,rough){
  const sheet=new Sheet(left,top,wide,deep,cell)
  sheet.each((x,z,i)=>{sheet.h[i]=from.at(x,z)+rough*fbm(x/(cell*7),z/(cell*7),3,61)})
  return sheet
}
export function mountains(log=()=>{}){
  const start=Date.now(),say=t=>log(t+' '+(Date.now()-start)+' ms')
  const wide=new Sheet(-9600,-10800,241,131,80)
  wide.each((x,z,i)=>{wide.h[i]=.5*(outside(x,z)>900?riseFar(x,z):rise(x,z))+4*noise(x/200,z/200,5)})
  wear(wide,{steps:110,cut:1.9,seed:11})
  say('far')
  const m=410,box=(cell,rough,from)=>refine(from,NATURE.left-m,NATURE.top-m,(NATURE.right-NATURE.left+2*m)/cell+1,(NATURE.bottom-NATURE.top+m)/cell+1,cell,rough)
  let sheet=box(20,6,wide)
  wear(sheet,{steps:80,cut:1.7,seed:12})
  say('20 m')
  sheet=box(10,3,sheet)
  wear(sheet,{steps:44,cut:1.6,seed:13})
  say('10 m')
  sheet=box(5,1.6,sheet)
  const facts=wear(sheet,{steps:26,cut:1.5,seed:14})
  say('5 m')
  return {sheet,facts,far:horizon(wide,say)}
}
// What lies behind the grid, eight times as coarse.
export const FAR={left:-9600,top:-10800,wide:481,deep:261,cell:40}
function horizon(wide,say){
  const far=refine(wide,FAR.left,FAR.top,FAR.wide,FAR.deep,FAR.cell,12)
  wear(far,{steps:46,cut:1.8,seed:15,start:5200})
  say('40 m, to the horizon')
  return far
}
// The coarse land runs into the fine one before the fine one ends.
export function join(far,sheet){
  far.each((x,z,i)=>{
    const out=outside(x,z)
    if(z>sheet.top&&Math.abs(x)<-sheet.left)far.h[i]=mix(sheet.at(x,Math.min(z,sheet.top+(sheet.deep-1)*sheet.cell)),far.h[i],smooth((out-170)/230))
  })
}
export {creep,drops,basin,brookAway,lakeAway,TERRACES,DEEP}
