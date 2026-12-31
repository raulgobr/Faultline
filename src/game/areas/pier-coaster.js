import {vec,quat,part,rot,ID,MAT as M} from '../common.js'
import {Line} from './pier-track.js'
import {TIER,TRACK,piece} from './pier-shapes.js'
import {CORAL,CREAM,SUN,TEAL,WOOD,BULB,cosmetic,hull,stripes} from './pier-kit.js'
import {model,withCloseUp} from './pier-models.js'

// "Wild Heron", the wooden coaster: a closed line of six hundred metres on
// trestles. Each trestle stands on its own, each span of track lies on two of
// them. The rails are at the height given here; the points are world metres.
const POINTS=[
  // The platform, the lift hill and the bend at the top of it.
  [655,1.9,274],[668,1.9,274],[682,1.9,274],[692,3,274],[706,10,274],[721,18.4,274],[732,23.6,274],
  [742,24.7,272.6],[751,24.3,267.4],[757,23.4,259],
  // The first drop, then along the north side in three hills.
  [759.5,19.4,248.5],[760,10,236],[760,3.8,224],[760,6.4,212.5],[758.6,12.4,202],[752,15.1,193],[741,14.4,189.4],[729,8.3,189],[717,4.4,189],
  [705,9.4,189],[694,11.8,189],[683,8,189],[672,4.8,189],[660,7.2,190.6],[651,8.4,196.5],[647.5,7.2,206],[647.6,4.4,217],[651.4,3.8,228.4],
  // Back and forth inside of it, in small hops, and into the brakes.
  [660,5.6,235.6],[672,7.9,237],[685,4.5,237],[697,3.8,237],[709,6.6,237],[721,4.1,237],[733,3.9,238.4],[741.6,5.1,243],[743.8,5.7,249.5],[740.6,5.2,255.4],
  [731,3.7,258],[718,3.5,258],[705,5.3,258],[692,3.4,258],[679,3.1,258],[666,3.5,258],[654,3.2,258.8],[647,2.7,262.4],[645.2,2.3,267.4],[648,2,272.2]
]
const SPAN=11                     // metres of track from one trestle to the next
const DEPTH=.5                    // metres from the rails down to the trestle
const SECTIONS=4                  // structures that the whole is divided into
const TIMBER=0xe9e1cd,RAIL=0xcf6450

// The metre of the line that is nearest to a point.
function near(line,[x,y,z]){
  let best=0,least=Infinity
  const p=vec(),q=vec(x,y,z)
  for(let s=0;s<line.length;s+=.5){
    const d=line.place(s,p).distanceToSquared(q)
    if(d<least){least=d;best=s}
  }
  return best
}

// Which of the baked frames fits a height with the least stretching.
const FRAMES=[1,2,3,5]
const frameFor=h=>FRAMES.reduce((a,b)=>Math.abs(Math.log(h/(b*TIER)))<Math.abs(Math.log(h/(a*TIER)))?b:a)

function trestle(line,s,ox,oz){
  const p=line.place(s,vec()),d=line.data,i=line.index(s)*9,yaw=Math.atan2(-d[i+3],-d[i+5]),h=p.y-DEPTH,q=rot(0,yaw)
  const tiers=frameFor(h),at=vec(p.x-ox,0,p.z-oz),wide=1.5+h*.16
  const post=(x0,x1,w)=>{
    const lean=Math.atan2(x0-x1,h),mid=vec((x0+x1)*.5,h*.5,0).applyQuaternion(q).add(at)
    return {p:mid,s:vec(w,Math.hypot(x0-x1,h),.4),q:q.clone().multiply(rot(0,0,lean))}
  }
  return {parts:[piece('trestle'+tiers,TIMBER,M.WOOD,{at,q,sy:h/(tiers*TIER),sx:wide/(1.5+tiers*TIER*.16)})],
    hulls:[post(-wide,-1.5,.5),post(wide,1.5,.5),{p:vec(0,h*.5,0).applyQuaternion(q).add(at),s:vec(1.9,h,.3),q}],mass:1.1+h*.2}
}
function track(line,from,to,ox,oz){
  const parts=[],hulls=[],n=Math.round((to-from)/TRACK),p=vec(),q=quat(),scale=(to-from)/n/TRACK
  for(let k=0;k<n;k++){
    line.place(from+(k+.5)*(to-from)/n,p,q)
    const at=vec(p.x-ox,p.y,p.z-oz)
    parts.push(piece('coasterTrack',k%4===0?RAIL:TIMBER,M.WOOD,{at,q:q.clone(),sz:scale*1.012}))
    hulls.push({p:vec(.2,-.26,0).applyQuaternion(q).add(at),s:vec(2.9,.44,TRACK*scale),q:q.clone()})
  }
  return {parts,hulls,mass:1.5}
}

export function coaster(kit){
  const line=new Line(POINTS),n=Math.round(line.length/SPAN),gap=line.length/n,spans=[]
  for(let part=0;part<SECTIONS;part++){
    const first=Math.round(part*n/SECTIONS),last=Math.round((part+1)*n/SECTIONS)
    const middle=line.place((first+last)*.5*gap,vec()),ox=Math.round(middle.x),oz=Math.round(middle.z),members=[]
    const def=kit.structure({name:'Wild Heron',category:'structure',x:ox,z:oz,yaw:0,members})
    for(let i=first;i<last;i++)members.push({id:'bent'+i,...trestle(line,i*gap,ox,oz),on:[]})
    for(let i=first;i<last;i++){
      // The last span of a section ends on the first trestle of the next one,
      // which is another structure and does not count.
      const on=i+1<last?['bent'+i,'bent'+(i+1)]:['bent'+i]
      members.push({id:'span'+i,...track(line,i*gap,(i+1)*gap,ox,oz),on,needs:on.length})
      spans.push({to:(i+1)*gap,def,id:'span'+i})
    }
  }
  station(kit)
  return {line,spans,station:near(line,[677,1.9,274]),lift:near(line,[735,24.2,273.8]),brakes:near(line,[688,3.3,258])}
}

// Platforms on both sides of the train under a striped roof.
function station(kit){
  const deck=[],roof=[],posts=[]
  for(const s of [-1,1]){
    deck.push(part(0,.72,s*2.7,25,1.44,3.2,CREAM,M.WOOD),part(0,1.48,s*2.7,25.2,.1,3.4,WOOD,M.WOOD))
    for(let i=0;i<5;i++)posts.push(part((i-2)*5.7,3.1,s*3.9,.2,3.3,.2,CORAL,M.WOOD))
    roof.push(...stripes(26,4.7,5.35,s*2.25,CORAL,CREAM,s*.27,18,.12))
    for(let i=0;i<=20;i++)roof.push(cosmetic(part((i/20-.5)*25.6,4.62,s*4.55,.14,.14,.14,BULB,M.GLOW,ID,'ball')))
    roof.push(part(0,6.55,s*.42,15,1.5,.14,SUN,M.PLAIN),kit.sign('WILD HERON',0,6.55,s*.5,12.4,1.05,0x7c2f25,rot(0,s>0?0:Math.PI)))
  }
  for(let i=0;i<5;i++)deck.push(part(-13.1-i*.32,1.2-i*.26,2.7,.34,.26,2.6,WOOD,M.WOOD))
  withCloseUp(deck,[model('coasterPlatform',TEAL)])
  withCloseUp(posts,[model('coasterPosts',CORAL)])
  withCloseUp(roof,[model('coasterCanopy',CORAL),...roof.filter(a=>a.mat===M.SIGN)])
  kit.structure({name:'Coaster station',category:'structure',x:668,z:274,yaw:0,members:[
    {id:'deck',parts:deck,mass:9,on:[],hulls:[-1,1].map(s=>hull(0,.76,s*2.7,25,1.52,3.3))},
    {id:'posts',parts:posts,mass:1.4,on:['deck'],hulls:[-1,1].flatMap(s=>[-2,-1,0,1,2].map(i=>hull(i*5.7,3.1,s*3.9,.22,3.3,.22)))},
    {id:'roof',parts:roof,mass:2.4,on:['posts'],hulls:[-1,1].map(s=>({p:vec(0,5.35,s*2.25),s:vec(26,.14,4.7),q:rot(s*.27)}))}]})
}
