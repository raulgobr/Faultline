import {FINISH as F} from '../../src/game/finishes.js'
import {steps,sheet,block} from '../../src/game/automotive-mesh.js'
import {Model,cube,tube,can,spin,plate,soft} from './trucks-bits.mjs'
import {write,decal,wall} from './trucks-letters.mjs'
import {pane} from './trucks-country.mjs'

// A city bus, ten and a half metres long, with its doors on the right. The glass is
// bonded to the outside of the body, dark as on real ones, so the shell needs no
// openings. The wheels stand a hand's breadth out of dark arches.
const BACK=5.2,NOSE=-5.22,SIDE=1.25,AXLES=[-2.95,2.75]
// Half of the cross-section from the sill to the middle of the roof.
const OUTLINE=[[1.19,.34],[1.25,.42],[1.25,1.3],[1.25,2.58],[1.225,2.78],[1.14,2.93],[.98,3.02],[.6,3.075],[0,3.09]]
// Towards both ends it draws in: [z, metres].
const STATIONS=[[NOSE,.17],[-5.18,.08],[-5.08,.022],[-4.9,0],[4.92,0],[5.08,.022],[5.17,.08],[BACK,.16]]
const at=(list,t)=>{
  const i=Math.min(list.length-2,Math.floor(t)),k=t-i
  return list[i].map((v,j)=>v+(list[i+1][j]-v)*k)
}
const drawn=([x,y],d)=>[Math.max(0,x-d),y>2?y-d*.7:y<1?y+d*.35:y]
function shell(){
  const long=STATIONS.length-1,wide=OUTLINE.length-1
  return sheet(steps(0,wide,wide),steps(0,long,long),(u,v)=>{
    const [z,d]=at(STATIONS,Math.max(0,Math.min(long,v)))
    return [...drawn(at(OUTLINE,Math.max(0,Math.min(wide,u))),d),z]
  },{h:.02,k:.02}).both()
}
const end=d=>{
  const half=OUTLINE.map(p=>drawn(p,d))
  return [...half,...half.slice(0,-1).reverse().map(([x,y])=>[-x,y])]
}
// Doors: from z to z, on the right.
const DOORS=[[-4.72,-3.62],[-.28,1.02]],GLASS={low:1.24,high:2.66}
export const WINDOWS={right:[[-3.5,-2.5],[-2.42,-.42],[1.16,2.9],[3.0,4.72]],left:[[-4.7,-3.55],[-3.45,-1.75],[-1.65,.05],[.15,1.85],[1.95,3.3],[3.4,4.72]]}
export function bus(fine){
  const m=new Model()
  m.put(F.OWN,shell(),plate(end(.17),0).turned(1,Math.PI).moved(0,0,NOSE),plate(end(.16),0).moved(0,0,BACK))
  m.put(F.BLACK,cube([0,.4,0],[2.2,.16,10.1]))
  for(const s of [-1,1]){
    const face=s>0?'x':'X',x=s*(SIDE+.002)
    // Dark arches with a rubber lip.
    for(const z of AXLES){
      m.put(F.GAP,spin([[.64,0],[0,0]],fine?24:12,face,[x,.5,z]))
      if(fine)m.put(F.RUBBER,spin([[.67,0],[.67,.014],[.63,.014],[.63,0]],24,face,[x,.5,z]))
    }
    // The stripe of the transit company under the windows.
    m.put(F.WHITE,decal([[[-4.85,.98],[4.85,.98],[4.85,1.13],[-4.85,1.13]]].map(q=>q.map(([a,b])=>[s>0?-a:a,b-1])).map(q=>s>0?q.reverse():q),wall(face,[x,1,0]),.6))
    if(fine)m.put(F.WHITE,decal(write('BREAKWATER TRANSIT',.2,{weight:1.2,space:1.6}),wall(face,[x,.74,s>0?.4:-.2]),.4))
  }
  roofs(m,fine)
  front(m,fine)
  rear(m,fine)
  doors(m,fine)
  if(fine)seams(m)
  return m
}
function roofs(m,fine){
  m.put(F.WHITE,fine?block([0,3.18,1.4],[1.66,.24,2.5],.07):cube([0,3.18,1.4],[1.66,.24,2.5],'Y'))
  m.put(F.WHITE,cube([0,3.12,-2.7],[1.1,.1,1],'Y'))
  if(!fine)return
  for(let i=0;i<9;i++)m.put(F.PLASTIC,cube([0,3.305,.45+i*.24],[1.3,.012,.09],'Y'))
  for(const z of [-1.1,3.7])m.put(F.GREY,block([0,3.11,z],[.8,.07,.8],.03))
  m.put(F.BLACK,tube([[.5,3.08,-4.4],[.5,3.4,-4.52]],.008,{n:5}))
}
function front(m,fine){
  // Above the glass the box for the sign, below it a black panel with the wipers.
  m.put(F.GLOSS_BLACK,pane(2.02,.32,[0,2.79,NOSE-.004],'Z',.08))
  m.put(F.BLACK,cube([0,.45,NOSE+.03],[2.1,.2,.16]))
  m.put(F.PLASTIC,pane(2.1,.34,[0,1.02,NOSE-.003],'Z',.1))
  for(const s of [-1,1]){
    m.put(F.GAP,pane(.5,.24,[s*.79,.83,NOSE-.006],'Z',.09))
    // Mirrors hang down on arms, one more for the kerb.
    m.put(F.BLACK,tube([[s*1.04,2.84,NOSE+.1],[s*1.22,2.86,NOSE-.18],[s*1.27,2.66,NOSE-.2]],.02,{n:fine?7:4,bend:.1}),block([s*1.28,2.42,NOSE-.2],[.22,.44,.1],.04))
    m.put(F.REFLECTOR,pane(.17,.38,[s*1.28,2.42,NOSE-.148],'z',.03))
    m.put(F.AMBER_LENS,cube([s*1.03,.83,NOSE+.03],[.07,.13,.05]))
  }
  if(!fine)return
  for(const s of [-1,1]){
    m.put(F.BLACK,tube([[s*.18,1.12,NOSE-.02],[s*.62,1.3,NOSE-.045],[s*.86,1.98,NOSE-.03]],.011,{n:5}),cube([s*.8,1.8,NOSE-.022],[.014,.7,.02]))
    m.put(F.AMBER_LENS,cube([s*.85,3.03,NOSE+.13],[.12,.05,.06]))
  }
  m.put(F.CHROME,can([0,1.02,NOSE-.008],'Z',.085,.012,20,{bevel:.004}))
  m.put(F.WHITE,decal(write('07',.16,{weight:1.2}),wall('Z',[-.86,1.02,NOSE-.008])))
}
function rear(m,fine){
  m.put(F.BLACK,cube([0,.45,BACK-.02],[2.1,.2,.16]))
  // The engine sits behind a grille on the left, with the exhaust under it.
  m.put(F.PLASTIC,pane(1.9,.72,[0,1.0,BACK+.002],'z',.06))
  if(fine)for(let i=0;i<8;i++)m.put(F.BLACK,cube([-.3,.72+i*.075,BACK+.014],[1.1,.035,.02],'Z'))
  for(const s of [-1,1])for(const [y,finish] of [[1.55,F.RED_LENS],[1.4,F.AMBER_LENS],[.75,F.RED_LENS],[2.92,F.RED_LENS]])
    m.put(finish,cube([s*(y>2?.7:1.03),y,BACK+.01],[.13,.1,.03],'Z'))
  m.put(F.DARK_STEEL,tube([[-.7,.33,4.7],[-.7,.33,BACK+.06]],.045,{n:fine?9:5,caps:false}))
  if(!fine)return
  m.put(F.WHITE,decal(write('PLEASE LET ME OUT',.075),wall('z',[0,1.5,BACK+.002])),decal(write('07',.2,{weight:1.2}),wall('z',[.7,1.05,BACK+.009])))
}
function doors(m,fine){
  const x=SIDE+.004
  for(const [from,to] of DOORS){
    const mid=(from+to)/2,wide=to-from
    m.put(F.BLACK,pane(wide+.1,2.24,[x-.002,1.54,mid],'x',.07))
    // Yellow bars to hold on to shine through the glass.
    if(fine)for(const s of [-1,1]){
      m.put(F.YELLOW,cube([x+.014,1.35,mid+s*.09],[.012,.9,.022],'X'))
      m.put(F.RUBBER,cube([x+.012,1.52,mid+s*.012],[.016,2.05,.02],'X'))
    }
    m.put(F.YELLOW,cube([x+.004,.425,mid],[.02,.035,wide],'X'))
    if(fine)m.put(F.AMBER_LENS,cube([x+.004,2.74,mid],[.03,.05,.12],'X'))
  }
}
function seams(m){
  for(const s of [-1,1])for(const z of [-4,-1.6,-.42,1.16,3.9]){
    if(s>0&&DOORS.some(([a,b])=>z>a-.1&&z<b+.1))continue
    m.put(F.GAP,cube([s*(SIDE+.001),.72,z],[.004,.6,.009]))
  }
  for(const z of [.6,1.55])m.put(F.GAP,plate(soft(.6,.44,.03),.002).turned(1,-Math.PI/2).moved(-SIDE-.001,.7,z+2.9))
}
// All the glass, one plate for every window.
export function panes(fine){
  const m=new Model(),h=GLASS.high-GLASS.low,y=(GLASS.high+GLASS.low)/2,x=SIDE+.006,r=fine?.07:.02
  for(const [from,to] of WINDOWS.right)m.put(F.OWN,pane(to-from,h,[x,y,(from+to)/2],'x',r))
  for(const [from,to] of WINDOWS.left)m.put(F.OWN,pane(to-from,h,[-x,y,(from+to)/2],'X',r))
  for(const [from,to] of DOORS){
    const mid=(from+to)/2,w=(to-from)/2-.05
    for(const s of [-1,1])m.put(F.OWN,pane(w,2.02,[SIDE+.012,1.54,mid+s*(w/2+.02)],'x',.04))
  }
  m.put(F.OWN,pane(2.12,1.4,[0,1.92,NOSE-.008],'Z',.12),pane(1.9,.84,[0,2.24,BACK+.006],'z',.12))
  return m
}
// Where it goes, in amber letters: in front, behind and beside the first door.
export const signs=text=>fine=>{
  const m=new Model(),letters=h=>write(text,h,{weight:1.15,space:1.6})
  m.put(F.GLOW,decal(letters(.17),wall('Z',[0,2.79,NOSE-.011])))
  m.put(F.GLOW,decal(letters(.13),wall('z',[0,2.78,BACK+.004])))
  if(fine)m.put(F.GLOW,decal(letters(.1),wall('x',[SIDE+.013,2.5,-2.05])))
  return m
}
