import {Euler} from 'three'
import {ID,MAT as M,clamp,quat,rot,vec} from './common.js'
import {add,arm,correction,glove,stud,tube} from './melee-models.js'

// The charge, and the remote that sets it off. A charge is a wrapped block on
// a steel plate, with a timer that shows its place in the sequence. The plate
// lies at z=0, the pad behind it sinks into whatever it sticks to. Metres.
const wrap=0xc77a2c,fold=0xa9621f,band=0x1b1e20,steel=0x8d969b,dark=0x14171a,shell=0x24292d
const red=0xff3a24,dim=0x4a1512,amber=0xffb347,yellow=0xe3b23a,copper=0xb87440,bright=0xaab3b8
export const WIDE=.24,HIGH=.16,THICK=.082

function block(a){
  add(a,0,0,-.008,WIDE,HIGH-.002,.016,band,'trim',ID,0,M.WIRE)
  add(a,0,0,.006,WIDE+.022,HIGH+.02,.012,steel,'trim',ID,1)
  for(const x of [-1,1])for(const y of [-1,1])stud(a,x*(WIDE/2+.001),y*(HIGH/2-.004),.0125,.0062)
  add(a,0,0,.036,WIDE-.018,HIGH-.02,.05,wrap,'trim',ID,2)
  // Folds of the wrapping at both ends.
  for(const x of [-1,1])for(let i=0;i<3;i++)add(a,x*(WIDE/2-.008-i*.007),0,.036,.0035,HIGH-.03,.0525,fold,'trim',ID,2)
  for(const x of [-.062,.062])add(a,x,0,.036,.019,HIGH-.012,.0545,band,'trim',ID,0,M.WIRE)
  for(const x of [-.062,.062])add(a,x,.052,.0645,.027,.017,.006,bright,'trim',ID,1)
  add(a,0,-.057,.0615,.1,.018,.002,yellow,'box',ID,0,M.STRIPE)
}
function timer(a){
  add(a,0,.008,.069,.092,.072,.024,shell,'trim',ID,2)
  add(a,0,.014,.0815,.06,.04,.002,dark,'box',ID,0,M.WIRE)
  add(a,0,-.0185,.0815,.05,.0055,.002,bright,'trim',ID,1)
  // Leads to the caps at both ends of the block.
  for(const s of [-1,1]){
    const way=[vec(s*.044,-.006,.07),vec(s*.075,-.024,.075),vec(s*.094,-.004,.069),vec(s*.091,.03,.06)]
    for(let i=1;i<way.length;i++)tube(a,way[i-1],way[i],.0055,s>0?red:yellow)
    add(a,s*.091,.034,.061,.015,.02,.015,copper,'barrel',rot(Math.PI/2),1)
  }
  add(a,.034,.05,.069,.017,.013,.017,bright,'barrel',ID,1)
}
// The lamp stands proud of the case, so that it can be seen from the side.
const bulb=(a,lit)=>add(a,.034,.06,.069,.014,.014,.014,lit?red:dim,'ball',ID,lit?0:1,lit?M.GLOW:M.DEVICE)

// Which of the seven bars of a digit burn, from the top clockwise, middle last.
const BARS=['012345','12','01346','01236','1256','02356','023456','012','0123456','012356'].map(s=>[...s].map(Number))
const PLACE=[[0,1],[1,.5],[1,-.5],[0,-1],[-1,-.5],[-1,.5],[0,0]]
function digits(a,number,z){
  const text=String(number),w=.0085,h=.0125
  for(let i=0;i<text.length;i++){
    const middle=(i-(text.length-1)/2)*.026
    for(const k of BARS[+text[i]]){
      const [x,y]=PLACE[k],flat=k%3===0
      add(a,middle+x*w,.014+y*h,z,flat?.0125:.0036,flat?.0036:.0095,.0012,amber,'box',ID,0,M.GLOW)
    }
  }
}
const build=fill=>{const a=[];fill(a);return a}

const placed=new Map()
// Everything that a charge in the world shows. The lists are kept, because the
// packed models hang on them.
export function placedParts(number,lit){
  const key=number*2+(lit?1:0)
  let parts=placed.get(key)
  if(!parts)placed.set(key,parts=build(a=>{block(a);timer(a);bulb(a,lit);digits(a,number,.0832)}))
  return parts
}

// Held upright like the handle of a drill, the button under the thumb. The
// origin is the middle of the fist, +z looks at the player.
function handle(a){
  const lean=rot(-.12)
  add(a,0,-.012,.002,.041,.128,.047,shell,'barrel',lean,0)
  for(let i=0;i<6;i++)add(a,0,-.055+i*.017,.002,.0445,.0055,.0505,band,'barrel',lean,0,M.WIRE)
  add(a,0,-.083,.011,.05,.016,.056,yellow,'barrel',lean,2)
  add(a,0,.066,-.003,.064,.046,.066,shell,'trim',ID,2)
  add(a,0,.066,.0305,.052,.03,.002,yellow,'box',ID,0,M.STRIPE)
  add(a,-.0225,.0915,-.018,.01,.012,.01,dark,'drum')
  tube(a,vec(-.0225,.092,-.018),vec(-.031,.205,-.026),.0048,band)
  add(a,-.031,.207,-.026,.0085,.0085,.0085,band,'ball',ID,0,M.WIRE)
  add(a,.006,.0905,.002,.031,.006,.031,bright,'drum',ID,1)
}
const button=build(a=>{
  add(a,0,.005,0,.0215,.011,.0215,0xc52a1c,'drum',ID,2)
  add(a,0,.011,0,.0165,.002,.0165,0xe5432f,'drum',ID,2)
})
// The guard turns about its hinge behind the button.
const guard=build(a=>{
  for(const s of [-1,1])add(a,s*.0175,.009,.02,.0035,.017,.041,yellow,'trim',ID,2)
  add(a,0,.0185,.02,.0385,.0032,.041,yellow,'trim',ID,2)
  add(a,0,.0205,.02,.017,.0012,.021,0xb8301f,'box',ID,2)
  add(a,0,.002,0,.043,.0065,.0065,bright,'barrel',rot(0,0,Math.PI/2),1)
})
const HINGE=vec(.006,.0925,-.0195),BUTTON=vec(.006,.0925,.002)
const light=(a,color,on)=>add(a,.0225,.0915,-.02,.0085,.0085,.0085,color,'ball',ID,on?0:1,on?M.GLOW:M.DEVICE)
const lights={wait:build(a=>light(a,0x59f08d,true)),fire:build(a=>light(a,red,true)),off:build(a=>light(a,0x26352b,false))}

const ease=(t,from,to)=>{const u=clamp((t-from)/(to-from),0,1);return u*u*(3-2*u)}
const turn=new Euler(),spot=vec(),tilt=quat(),lid=quat()
// Where both hands are at rest: x, y, z, pitch, yaw, roll. The number on the
// block stays above the tool bar.
const LEFT=[-.262,-.186,-.64,.1,.34,.05],RIGHT=[.205,-.206,-.46,.14,-.18,-.06]

export class ChargesModel{
  constructor(){
    this.handle=build(handle)
    this.gloves={1:glove(1),'-1':glove(-1)}
    this.age=9
  }
  draw(batch,origin,q,arena,aspect=16/9){
    const portrait=clamp((1.28-aspect)/.8,0,1),compact=clamp(1.38-aspect,0,1),wide=clamp((aspect-1.42)*2.8,0,1)
    // Device adds sway, walk and the change of weapons. Only its neutral
    // position is taken away.
    const base=vec(-Math.min(.373,aspect*.22+.102)-.009*wide,.343+.009*wide+.091*compact,.629+.024*wide+.11*compact).add(origin)
    const turned=correction.clone().premultiply(q),c=arena.charges,time=arena.time
    this.block(batch,base,turned,c,time,portrait)
    this.remote(batch,base,turned,c,time,portrait)
    return batch
  }
  place([x,y,z,pitch,yaw,roll],base,turned,portrait){
    spot.set(x*(1-.42*portrait),y-.03*portrait,z-.08*portrait).add(base)
    tilt.setFromEuler(turn.set(pitch,yaw,roll)).premultiply(turned)
  }
  // The left hand presses the block on, or tosses it, and fetches the next.
  block(batch,base,turned,c,time,portrait){
    const gave=time-Math.max(c?.placedAt??-9,c?.thrownAt??-9),took=time-(c?.takenAt??-9)
    const threw=c&&c.thrownAt>=c.placedAt,left=!c||c.list.length<c.limit,next=c?Math.min(c.list.length+1,c.limit):1
    const reach=ease(gave,0,.07)*(1-ease(gave,.1,.3)),down=ease(gave,.12,.3)*(1-(left?ease(gave,.36,.62):0))
    const back=1-ease(took,0,.22)
    this.place([LEFT[0]+.05*reach,LEFT[1]+(threw?.1:.045)*reach-.27*down-.05*back,LEFT[2]-(threw?.13:.17)*reach-.12*back,
      LEFT[3]-(threw?.5:.06)*reach-.3*down,LEFT[4]-.2*reach,LEFT[5]],base,turned,portrait)
    const p=spot.clone(),r=tilt.clone()
    if(gave>.1&&(left&&gave>.3||took<gave&&took<9))batch.parts(placedParts(next,time*1.1%1<.16),p,r)
    arm(batch,this.gloves,-1,vec(-.112,-.012,.034),p,r,portrait,rot(.1,-.5,-.1),vec(-.33+.12*portrait,-.55,-.2))
  }
  // The right thumb lifts the guard and presses.
  remote(batch,base,turned,c,time,portrait){
    const since=time-(c?.pressedAt??-9),armed=!!c?.run
    const open=ease(since,0,.06)*(1-(armed?0:ease(since,.6,.85))),press=ease(since,.05,.1)*(1-ease(since,.2,.3))
    const lift=armed?1:1-ease(since,.45,.8)
    this.place([RIGHT[0]-.03*lift*(since<9?1:0),RIGHT[1]+.045*lift*(since<9?1:0),RIGHT[2],RIGHT[3]+.02*press,RIGHT[4],RIGHT[5]],base,turned,portrait)
    const p=spot.clone(),r=tilt.clone(),at=(v,dy=0)=>vec(v.x,v.y+dy,v.z).applyQuaternion(r).add(p)
    batch.parts(this.handle,p,r)
    batch.parts(button,at(BUTTON,-.005*press),r)
    batch.parts(guard,at(HINGE),lid.setFromEuler(turn.set(-1.85*open,0,0)).premultiply(r))
    batch.parts(armed&&time*9%1<.5?lights.fire:c?.list.length?lights.wait:lights.off,p,r)
    arm(batch,this.gloves,1,vec(0,-.012,.004),p,r,portrait,ID,vec(.34-.12*portrait,-.55,-.16))
  }
}
