import {Mesh} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {BACK,BAND,DOOR,FLOOR} from '../../src/game/ambulance.js'
import {at,bend,cells,flush,gather,grow,lettering,outline,paddle,pane,place,rivets,sash,tread,tubeMesh} from './ambulance-parts.mjs'
import {bar,border,box,grabHandle,plate,rect,rivet,screw} from './kit.mjs'

// The two rear doors, modelled closed. Outside they carry the chequer, inside
// a trimmed panel with pockets, a rail and the rods of the latch.
const {low:LOW,high:HIGH,z:Z}=DOOR,T=.025,MID=(LOW+HIGH)/2
const WINDOW=[.22,.78,1.63,2.13]

export function rearDoor(s){
  const x=(a,b)=>s>0?[a,b]:[-b,-a],area=[...x(.007,.993),LOW+.005,HIGH-.005],window=[...x(WINDOW[0],WINDOW[1]),WINDOW[2],WINDOW[3]]
  const out={at:[0,0,Z+T]},back={at:[0,0,Z-T],out:[0,0,-1]},parts=[],hole=outline(window,.05,5)
  const skin=plate(outline(area,.014),{z0:-.05,z1:0,bevel:.006,holes:[hole],back:true})
  const add=(list,where=out)=>parts.push(...place(list,where))
  add([[F.OWN,skin]])
  add(sash(window,{slide:false}))
  // Paddle and lock at the free edge, strap hinges at the other one.
  add(at(paddle({w:.15,h:.1}),s*.13,1.4))
  for(const y of [1.02,1.64,2.28]){
    add([[F.STEEL,plate([[s*.99,y-.05],[s*.74,y-.022],[s*.72,y],[s*.74,y+.022],[s*.99,y+.05]],{z1:.006,bevel:.002})],
      [F.STEEL,bar([s*.998,y-.055,.008],[s*.998,y+.055,.008],.011,8)],...[.79,.86,.94].flatMap(p=>rivet({r:.009,at:[s*p,y,.006]}))])
  }
  // Rubber lip where the doors meet, on the right one only as in real life.
  if(s>0)add([[F.RUBBER,box(.03,HIGH-LOW-.03,.01,[.004,MID,.004],.004)]])
  add([...rivets(...x(.05,.95),LOW+.03,.1,F.WHITE),...rivets(...x(.05,.95),HIGH-.03,.1,F.WHITE)])
  add([[F.RED_LENS,plate(rect(.16,.045,.008),{z1:.008,bevel:.003}).moved(s*.8,LOW+.07,0)]])
  add(at(grabHandle({w:.4,r:.011,stand:.05}),s*.13,1.87,0,{roll:Math.PI/2}))
  inside(s,add,back,window)
  return {parts:gather(parts),glass:place([[0,pane(window)]],out)[0][1],
    colours:cells([skin],BAND,z=>s*z,.012,.985).map(m=>place([[0,m]],out)[0][1]),
    text:place([[0,lettering(s<0?'CITY':'EMS',s*.56,1.4,.13)]],out)[0][1]}
}
// Seen from the room, where x runs the other way.
function inside(s,add,back,[w0,w1,w2,w3]){
  const m=-s,area=[Math.min(-w0,-w1),Math.max(-w0,-w1),w2,w3],on=list=>add(list,back)
  on([[F.PLASTIC,border(outline(grow(area,.04),.07,5),outline(grow(area,-.012),.04,5),{z1:.014,bevel:.006})]])
  // Seal around the edge, quilted liner, and a net pocket below.
  on([[F.RUBBER,border(rect(.985,HIGH-LOW-.012,.02,3,m*.5,MID),rect(.945,HIGH-LOW-.052,.014,3,m*.5,MID),{z1:.016,bevel:.007})]])
  on([[F.GREY,plate(rect(.82,.66,.03,3,m*.5,1.2),{z1:.01,bevel:.005})]])
  on([[F.PLASTIC,border(rect(.6,.24,.03,3,m*.55,1.06),rect(.56,.2,.02,3,m*.55,1.06),{z0:.008,z1:.05,bevel:.01})],[F.GAP,plate(rect(.56,.2,.02,3,m*.55,1.06),{z0:.009,z1:.012})]])
  const net=new Mesh()
  for(let i=1;i<9;i++)net.add(bar([m*.55-.28+i*.062,.96,.046],[m*.55-.28+i*.062,1.16,.046],.0022,4,false))
  for(let i=1;i<4;i++)net.add(bar([m*.55-.28,.96+i*.05,.047],[m*.55+.28,.96+i*.05,.047],.0022,4,false))
  on([[F.BLACK,net]])
  on(at(grabHandle({w:.62,r:.013,stand:.06,finish:F.YELLOW}),m*.5,1.45,.01))
  // Rods from the paddle to the top and to the sill.
  for(const [y0,y1] of [[LOW+.04,1.32],[1.48,HIGH-.04]])on([[F.STEEL,bar([m*.13,y0,.022],[m*.13,y1,.022],.007,8)]])
  for(const y of [LOW+.06,1.14,1.62,1.95,HIGH-.06])on([[F.PLASTIC,box(.05,.035,.03,[m*.13,y,.015],.006)]])
  on([[F.PLASTIC,box(.1,.16,.034,[m*.13,1.4,.017],.01)],[F.RED,box(.024,.09,.022,[m*.13,1.4,.044],.006)]])
  // Triangle and strips that warn when the door stands open.
  for(const x of [.3,.5,.7])on([[F.RED_LENS,plate([[m*x-.07,LOW+.05],[m*x+.02,LOW+.05],[m*x+.07,LOW+.115],[m*x-.02,LOW+.115]],{z0:.001,z1:.004})]])
}

// ---- The frame that the doors close on
export function jamb(){
  const parts=[],z=BACK-.05,w=2*DOOR.x
  parts.push([F.RUBBER,border(rect(w+.02,HIGH-LOW+.02,.03,3,0,MID),rect(w-.05,HIGH-LOW-.05,.02,3,0,MID),{z0:z-.05,z1:z-.022,bevel:.01})])
  // Sill with tread, and the two channels that guide a stretcher.
  parts.push([F.ALUMINIUM,box(w-.04,.012,.13,[0,LOW+.018,BACK-.075],.004)],...place(tread(w-.1,.1),{at:[0,LOW+.024,BACK-.075],out:[0,1,0]}))
  parts.push([F.YELLOW,box(w-.04,.026,.006,[0,LOW+.012,BACK-.008],.002)])
  for(const s of [-1,1])for(const y of [LOW+.2,MID,HIGH-.2])parts.push([F.STEEL,box(.012,.09,.03,[s*(DOOR.x-.004),y,BACK-.05],.003)],...screw({r:.005,at:[s*(DOOR.x-.012),y+.03,BACK-.05],out:[-s,0,0]}))
  parts.push([F.STEEL,tubeMesh(bend([[-.05,HIGH-.02,z],[-.05,HIGH-.05,z],[.05,HIGH-.05,z],[.05,HIGH-.02,z]],.012,3),.006,{n:6})],[F.STEEL,box(.16,.012,.05,[0,FLOOR+.012,BACK-.12],.004)])
  return gather(parts)
}
