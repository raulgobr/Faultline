import {S,seeded,TAU,Mesh,unit,add,any,dice,leaf,blade,stem,core,mix} from './green-parts.mjs'

// Clipped hedges and ground cover. One section is a metre long and stands on
// the ground; its ends are nearly bare because the next section begins there.
// From afar a few large leaves on the same body do.
const wave=(a,b,p)=>.5+.25*Math.sin(a*7.3+p)+.25*Math.sin(b*9.1-a*3.7+p*2.1)

// Points on the faces of a box that is open below, evenly spread by area.
function faces([w,h,d],{ends=.5}={}){
  const list=[{area:w*d,at:(u,v)=>[(u-.5)*w,h,(v-.5)*d],n:[0,1,0]}]
  for(const s of [-1,1]){
    list.push({area:w*h,at:(u,v)=>[(u-.5)*w,v*h,s*d/2],n:[0,0,s]})
    list.push({area:d*h*ends,at:(u,v)=>[s*w/2,v*h,(u-.5)*d],n:[s,0,0]})
  }
  const sum=list.reduce((t,f)=>t+f.area,0)
  return rng=>{
    let k=rng()*sum,i=0
    while(i<list.length-1&&k>list[i].area)k-=list[i++].area
    return {p:list[i].at(rng(),rng()),n:list[i].n,top:i===0}
  }
}
function clipped(size,{seed,count,long,wide,inset=.07,foot=.14,shoots=0,twigs=0,uneven=.03,body=S.DEEP+.3,shut=.14}){
  const rng=seeded(seed),mesh=new Mesh(),pick=faces(size),[w,h,d]=size
  mesh.add(core([0,(h-inset+foot)/2,0],[w,h-inset-foot,d-inset*2],body,shut))
  for(let i=0;i<count;i++){
    const {p,n,top}=pick(rng),low=Math.min(1,p[1]/(foot*2.2))
    // Near the ground a hedge is thin: twigs show and light comes through.
    if(!top&&rng()>.18+.82*low)continue
    const deep=rng()<.36?rng():rng()*.25,bump=(wave(p[0]*3,p[1]*3+p[2]*3,seed)-.5)*2*uneven
    const at=add(p,n,bump-deep*inset),face=unit(...add(n,any(rng),.75)),dir=unit(...add(any(rng,top?.1:.25),n,.5))
    const open=mix(1,.25,deep)*(top?1:mix(.5,.92,Math.min(1,p[1]/h)))
    const young=rng()<(top?.22:.09),color=(young&&deep<.2?S.YOUNG:deep>.55?S.DEEP:S.LEAF)+dice(rng)
    const k=.75+.5*rng()
    leaf(mesh,at,dir,face,long*k,wide*k,color,open,{out:n,own:.42,fold:.05+.1*rng(),droop:.05+.2*rng()})
  }
  // New shoots that the shears have not met yet.
  for(let i=0;i<shoots;i++){
    const p=[(rng()-.5)*w*.94,h-.02,(rng()-.5)*d*.9],tall=.05+.09*rng(),lean=any(rng),end=add(add(p,[0,1,0],tall),lean,tall*.35)
    stem(mesh,p,end,.0022,.0012,S.STEM+dice(rng),.8)
    for(let k=0;k<5;k++){
      const t=.25+.75*k/4,a=k*2.4+i
      leaf(mesh,add(p,[end[0]-p[0],end[1]-p[1],end[2]-p[2]],t),unit(Math.sin(a),.75,Math.cos(a)),[Math.sin(a)*-.4,1,Math.cos(a)*-.4],long*.72,wide*.62,S.YOUNG+dice(rng),1,{out:[0,1,0]})
    }
  }
  for(let i=0;i<twigs;i++){
    const x=((i+.5)/twigs-.5)*w*.96+(rng()-.5)*.05,z=(rng()-.5)*d*.62,top=foot+.10+.12*rng()
    const bend=[x+(rng()-.5)*.1,top,z+(rng()-.5)*.16]
    stem(mesh,[x,-.02,z],bend,.009+.005*rng(),.005,S.TWIG+dice(rng),.42,.2)
    for(let k=0;k<2;k++)stem(mesh,add([x,0,z],[bend[0]-x,bend[1],bend[2]-z],.35+.3*rng()),add(bend,[(rng()-.5)*.22,.02,(rng()-.5)*.26]),.004,.002,S.TWIG+dice(rng),.4,.25)
  }
  // Last year's leaves lie at the foot.
  for(let i=0;i<twigs*3;i++){
    const a=rng()*TAU
    leaf(mesh,[(rng()-.5)*w,.004+.01*rng(),(rng()-.5)*(d+.16)],[Math.sin(a),.05,Math.cos(a)],[0,1,0],.045,.026,(rng()<.7?S.LITTER:S.DRY)+dice(rng),.6,{fold:.12*rng()})
  }
  return mesh
}

export function* hedges(){
  const hedge={p:[0,.5,0],s:[1,1,.7]},cover={p:[0,.2,0],s:[1.2,.4,1.2]}
  yield {name:'hedgerow',box:hedge,open:true,shade:false,parts:[[0,clipped([1,1,.7],{seed:311,count:150,long:.13,wide:.085,inset:.035,foot:.05,uneven:.02,body:S.BLADE+.5,shut:.6})]]}
  yield {name:'hedgerow+',box:hedge,open:true,shade:false,parts:[[0,clipped([1,1,.7],{seed:877,count:3300,long:.062,wide:.038,shoots:10,twigs:9})]]}
  yield {name:'cover',box:cover,open:true,shade:false,parts:[[0,clipped([1.2,.4,1.2],{seed:419,count:110,long:.13,wide:.085,inset:.035,foot:.02,uneven:.015,body:S.BLADE+.5,shut:.7})]]}
  yield {name:'cover+',box:cover,open:true,shade:false,parts:[[0,clipped([1.2,.4,1.2],{seed:523,count:2500,long:.058,wide:.034,inset:.055,foot:.03,shoots:16,uneven:.022})]]}
}
void blade
