import {FINISH as F} from '../../src/game/finishes.js'
import {TANK,BANDS,LIVERY,BOARDS,rows,barrel,stripe,skin} from '../../src/game/automotive-tanker.js'
import {Model,cube,can,plate,spin,tube} from './tanker-bits.mjs'
import {write,widthOf,decal,box,wall} from './tanker-letters.mjs'
import {emblem} from './tanker-tank.mjs'

// The same tanker from beyond the close-up distance: the outline, the colours
// and the name, in as few triangles as the eye allows at twenty metres.
const TOP=TANK.y+TANK.b,TO=TANK.z+TANK.half,A=BANDS[0]-.06,B=BANDS[5]+.12,MID=(A+B)/2,LONG=B-A
export const vesselFar=()=>new Model().put(F.ALUMINIUM,barrel(30,rows()))
export function kitFar(){
  const m=new Model(),ends=[BANDS[0]-.12,BANDS[5]+.12],{wide,thin}=LIVERY
  for(const s of [-1,1]){
    m.put(F.OWN,stripe(s,...wide,...ends,.0265,4),stripe(s,...thin,...ends,.0265,1))
    m.put(F.WHITE,stripe(s,wide[1]+.012,wide[1]+.034,...ends,.0267,1),stripe(s,wide[0]-.034,wide[0]-.012,...ends,.0267,1))
    const mid=(wide[0]+wide[1])/2,name=write('TIDEFUEL',.36,{weight:1.35,space:1.8,stretch:1.18}),at=(way,z,lift=.034)=>(u,v)=>skin(s*(way-v),z-s*u,lift)
    m.put(F.WHITE,decal(name,at(mid,MID+s*.2),.4),decal(emblem(14,6),at(mid,MID+s*(.56+widthOf(name)/2)),.4))
    const words=write('FLAMMABLE LIQUID',.11,{weight:1.25}),small=widthOf(write('CAPACITY 24 000 L - 5 COMPARTMENTS',.036,{weight:1.25}))+.08
    m.put(F.WHITE,decal([box(widthOf(words)+.12,.19)],at(2.02,MID-s*1.05),.2),decal([box(small,.21)],at(2.02,MID+s*1.95),.2))
    m.put(F.RED,decal(words,at(2.02,MID-s*1.05,.039),.4))
    m.put(F.WHITE,cube([s*.47,TOP+.02,MID],[.02,.25,LONG]))
    const {p,n}=skin(s*BOARDS.side[0],BOARDS.side[1],.03)
    m.include(board(),mesh=>mesh.map(v=>{v[0]*=.86;v[1]*=.86}).turned(0,-Math.asin(n[1])).turned(1,s*Math.PI/2).moved(...p))
  }
  for(const z of [A,B])m.put(F.ALUMINIUM,cube([0,TOP+.05,z],[.94,.17,.014]))
  m.put(F.GALVANISED,cube([.27,TOP+.05,MID],[.34,.02,LONG-.04],'Y'))
  BANDS.slice(1).forEach((z,i)=>m.put(F.STEEL,spin([[.27,0],[.29,.1],[.24,.12],[0,.155]],12,'y',[-.13,TOP-.035,(z+BANDS[i])/2])))
  for(const y of [TOP+.62,TOP+.41])m.put(F.ALUMINIUM,cube([.455,y,MID+.1],[.03,.03,LONG-.4]))
  for(let i=0;i<7;i++)m.put(F.ALUMINIUM,cube([.455,TOP+.39,A+.8+i*(LONG-.87)/6],[.03,.46,.03],'yY'))
  // Ladder, vapour pipe and boards at the back.
  const z=TO+.075
  for(const x of [-1,-.62])m.put(F.ALUMINIUM,tube([[x,1.18,z],[x,2.75,z],[x*.92,3.42,z-.1],[x*.88,3.88,z-.3],[x*.88,3.88,z-.72]],.0195,{n:4}))
  for(let i=0;i<8;i++)m.put(F.ALUMINIUM,cube([-.81,1.31+i*.25,z],[.38,.024,.04]))
  m.put(F.STEEL,tube([[-.4,TOP+.1,B],[-.42,TOP-.28,TO-.02],[-.42,1.45,TO+.08]],.036,{n:5}))
  const [x,y]=BOARDS.back,[u,v]=BOARDS.plate
  m.include(board(),mesh=>mesh.moved(x,y,TO+.022))
  m.put(F.ORANGE,plate([[-.215,-.125],[.215,-.125],[.215,.125],[-.215,.125]],.012,{back:true}).moved(u,v,TO+.022))
  m.put(F.BLACK,decal(write('4711',.1,{stretch:1.15,weight:1.4}),wall('z',[u,v,TO+.034]),1))
  m.put(F.AMBER_LENS,can([.62,TOP-.05,TO-.42],'y',.065,.24,8))
  return m
}
function board(){
  const d=.32,m=new Model()
  m.put(F.ORANGE,plate([[0,-d],[d,0],[0,d],[-d,0]],.016,{back:true}))
  m.put(F.BLACK,plate([[.08,-.05],[.03,.16],[-.02,.06],[-.08,.1],[-.07,-.05]],.019))
  return m
}
export function sidesFar(){
  const m=new Model()
  for(const s of [-1,1]){
    m.put(F.ALUMINIUM,cube([s*1.15,1.46,1.26],[.11,.15,6.7]),cube([s*1.02,1.512,1.26],[.27,.014,6.6]))
    const k=6.6/12
    for(let i=0;i<12;i++)m.put(i%2?F.WHITE:F.RED,cube([s*1.2065,1.46,-2.04+(i+.5)*k],[.003,.056,k],'yYzZ'+(s>0?'X':'x')))
    m.put(F.WHITE,spin([[0,-1.36],[.096,-1.36],[.096,4.32],[0,4.32]],10,'z',[s*1.055,1.27,0]))
    m.put(F.RED,cube([s*1.07,1.12,-1.78],[.25,.25,.6]),can([s*1.055,1.27,4.3],'z',.108,.04,10))
  }
  // The open cabinet: a hollow with five coloured rings and a red reel.
  m.put(F.WHITE,cube([-.88,.42,.95],[.56,.03,2.14]),cube([-.88,1.1,.95],[.56,.08,2.14]),cube([-.6,.775,.95],[.016,.71,2.14]),...[-.12,1.27,2.02].map(z=>cube([-.88,.775,z],[.56,.71,.03])))
  ;[F.GREEN,F.YELLOW,F.RED,F.BLUE,F.WHITE].forEach((c,i)=>m.put(c,can([-.7,.685,.03+i*.255],'X',.079,.3,10)).put(F.PLASTIC,can([-1.0,.685,.03+i*.255],'X',.07,.07,10)))
  m.put(F.RED,can([-.9,.775,1.41],'z',.285,.42,14,{foot:true}));m.put(F.RUBBER,spin([[.24,-.18],[.24,.18]],12,'z',[-.9,.775,1.62]))
  return m
}
