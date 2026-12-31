import {mix} from '../../src/game/automotive-mesh.js'
import {plan,along} from '../../src/game/fighter-mesh.js'
import {Bag,F,TAU,Mesh,sheet,sweep,strip,round,lathe,block,steps,vertex,put,rod,on,bolt,hose,ring,disc,fan,beam} from './jet-kit.mjs'

// The landing gear of the machine that waits for the player. Everything in the
// space of the model: the ground at y=0, the belly at about 1.05, z backwards.
// `fine` is false for the version from ten metres on.
const TURN=TAU/4
// A wheel that stands across, around the point (x,y,z).
const across=(m,x,y,z)=>m.turned(2,TURN).moved(x,y,z)
function wheel(bag,x,y,z,r,w,out,fine){
  const n=fine?22:16,h=w*.5
  // The tyre: a round shoulder and straight grooves, but no blocks.
  const g=[-.24,0,.24].flatMap(t=>[[r,(t-.035)*w],[r-.009,(t-.03)*w],[r-.009,(t+.03)*w],[r,(t+.035)*w]])
  const tread=fine?[[r*.62,-h*.62],[r*.7,-h*.92],[r*.86,-h],[r*.965,-h*.86],[r,-h*.66],...g,[r,h*.66],[r*.965,h*.86],[r*.86,h],[r*.7,h*.92],[r*.62,h*.62]]:
    [[r*.62,-h*.6],[r*.8,-h],[r*.97,-h*.8],[r,-h*.5],[r,h*.5],[r*.97,h*.8],[r*.8,h],[r*.62,h*.6]]
  bag.add(F.TYRE,across(lathe(tread,n),x,y,z))
  // The rim: two halves held by a ring of bolts, with round openings.
  const face=side=>{
    const m=lathe([[r*.64,h*.6],[r*.6,h*.82],[r*.57,h*.8],[r*.52,h*.5],[r*.27,h*.42],[r*.24,h*.75],[r*.2,h*.86],[.0001,h*.86]],fine?16:12)
    return across(side>0?m:m.turned(0,Math.PI),x,y,z)
  }
  bag.add(F.WHITE,face(1),face(-1))
  if(!fine)return
  for(const side of [-1,1])bag.add(F.GAP,fan(9,a=>put(disc(r*.062,8),[x-side*h*.462,y+r*.395*Math.cos(a),z+r*.395*Math.sin(a)],[-side,0,0])))
  bag.add(F.STEEL,...[-1,1].map(side=>fan(8,a=>put(bolt(.0085,.007),[x-side*h*.5,y+r*.485*Math.cos(a+.2),z+r*.485*Math.sin(a+.2)],[-side,0,0]))))
  bag.add(F.DARK_STEEL,...[-1,1].map(side=>put(lathe([[r*.13,0],[r*.12,.012],[.0001,.014]],10),[x-side*h*.86,y,z],[-side,0,0])))
  // Behind the wheel, towards the leg: the pack of brake discs and its pistons.
  if(out){
    bag.add(F.DISC,...[0,1,2].map(i=>across(ring(r*.3,.012,r*.2,14),x-out*(h*.72+i*.018),y,z)))
    bag.add(F.DARK_STEEL,across(lathe([[r*.2,-.02],[r*.5,-.02],[r*.5,-.02],[r*.5,.016],[r*.5,.016],[r*.2,.016]],14),x-out*(h*.72+.066),y,z))
    bag.add(F.STEEL,fan(6,a=>put(lathe([[.017,0],[.017,.022],[.0001,.024]],8),[x-out*(h*.72+.08),y+r*.36*Math.cos(a),z+r*.36*Math.sin(a)],[-out,0,0])))
  }
  bag.add(F.RED,across(ring(r*.655,.02,.003,20),x,y,z).map(v=>{v[0]+=(out||1)*h*.7}))
  bag.add(F.BLACK,put(lathe([[.006,0],[.005,.018],[.0001,.02]],6),[x+(out||1)*h*.62,y+r*.55,z],[(out||1)*.8,.6,0]))
}
// A door that hangs beside a leg: a curved sheet with ribs inside.
function door(bag,[x,y,z],h,d,lean,side,fine){
  const at=(u,v,k)=>[x+side*(k+.035*(1-u*u)*0+.03*(1-v*v))+lean*v,y+v*h*.5,z+u*d*.5]
  const us=steps(-1,1,fine?4:2),vs=steps(-1,1,fine?4:2),face=sheet(us,vs,(u,v)=>at(u,v,.008),{flip:side>0}),inner=sheet(us,vs,(u,v)=>at(u,v,-.008),{flip:side<0})
  bag.add(F.OWN,face)
  bag.add(F.WHITE,inner)
  const rim=[...steps(-1,1,4).map(u=>[u,1]),...steps(1,-1,4).map(v=>[1,v]),...steps(1,-1,4).map(u=>[u,-1]),...steps(-1,1,4).map(v=>[-1,v])]
  bag.add(F.WHITE,sweep(rim.map(([u,v])=>vertex(at(u,v,0),[0,Math.abs(v)>.99?v:0,Math.abs(u)>.99?u:0])),strip(.017,.001)))
  if(!fine)return
  for(const v of [-.6,-.1,.4])bag.add(F.WHITE,sweep(steps(-.86,.86,4).map(u=>vertex(at(u,v,-.008),[-side,0,0])),[[-.018,0,-.9,.3],[-.012,.02,-.3,.95],[.012,.02,.3,.95],[.018,0,.9,.3]]))
  for(const u of [-.55,.0,.55])bag.add(F.WHITE,sweep(steps(-.88,.88,4).map(v=>vertex(at(u,v,-.008),[-side,0,0])),[[-.014,0,-.9,.3],[-.009,.016,-.3,.95],[.009,.016,.3,.95],[.014,0,.9,.3]]))
  bag.add(F.STEEL,...[-.9,-.45,0,.45,.9].flatMap(u=>[-.93,.93].map(v=>put(bolt(.0062,.0025),at(u*.96,v,.008),[side,0,0]))))
  bag.add(F.STEEL,...[-.6,.6].map(u=>{const p=at(u,1,0);return block([p[0],p[1]+.02,p[2]],[.035,.06,.05],.006)}))
}
// The well above a leg: a dark opening with a frame, pipes and boxes. at(u,v,h)
// follows the belly, h below it.
function well(bag,at,fine){
  bag.add(F.GAP,sheet(steps(-1,1,4),steps(-1,1,4),(u,v)=>at(u,v,.003),{up:true}).reversed())
  const rim=[[-1,-1],[1,-1],[1,1],[-1,1]]
  bag.add(F.WHITE,...rim.flatMap((a,i)=>{
    const b=rim[(i+1)%4],half=a.map((x,k)=>(x+b[k])/2)
    return [beam(at(...a,.006),at(...half,.006),.022,.022,.004),beam(at(...half,.006),at(...b,.006),.022,.022,.004)]
  }))
  if(!fine)return
  for(const [u,r,f] of [[-.7,.012,F.STEEL],[-.55,.009,F.COPPER],[-.42,.009,F.STEEL],[.55,.014,F.RUBBER],[.7,.01,F.STEEL]])
    bag.add(f,hose([at(u,-.92,.014),at(u,-.3,.02),at(u+.08,.1,.016),at(u+.05,.92,.014)],r,5,3))
  bag.add(F.WHITE,...[-.55,-.05,.5].map(v=>beam(at(-.96,v,.006),at(.96,v,.006),.03,.012,.003)))
  bag.add(F.GREY,block(at(.15,-.35,.02),[.16,.05,.2],.01),block(at(-.1,.6,.018),[.12,.045,.14],.01))
  bag.add(F.YELLOW,block(at(.15,-.35,.0465),[.06,.004,.05],.001))
}
const {trunk,belly}=plan,S=along
const noseWell=(u,v,h)=>{const s=5.74+v*.46;return [u*.2,belly(s)[2]-h,S(s)]}
const mainWell=(u,v,h)=>on(trunk,10.03+v*.72,2.43-u*.37,false,h).slice(0,3)
// Two arms with a joint that keep the piston from turning.
function scissors(bag,x,y,z,h,reach,dir,fine){
  const a=[x,y+h*.5,z],b=[x,y,z+dir*reach],c=[x,y-h*.5,z]
  bag.add(F.WHITE,beam(a,b,.05,.02,.005,[1,0,0]),beam(b,c,.05,.02,.005,[1,0,0]))
  if(fine)bag.add(F.STEEL,...[a,b,c].map(p=>rod([p[0]-.038,p[1],p[2]],[p[0]+.038,p[1],p[2]],.013,8)))
}
// A block of wood with a triangle for its side.
function wedge(x,z,w,h,d){
  const m=new Mesh(),at=(side,k)=>[x+side*w,k?.002:h,z+k*d]
  for(const k of [-1,1])m.quad(...[[-1,0],[1,0],[1,k],[-1,k]].map(([a,b])=>vertex(at(a,b),[0,d,k*h].map(v=>v/Math.hypot(d,h)))))
  for(const side of [-1,1])m.tri(...[-1,0,1].map(k=>vertex(at(side,k),[side,0,0])))
  return m
}
export const NOSE={x:0,z:-2.15,r:.24,w:.17},MAIN={x:1.17,z:2.55,r:.35,w:.25}
export function noseLeg(fine){
  const bag=new Bag(),{z,r,w}=NOSE,n=fine?16:8
  const foot=[0,r,z],top=[0,.975,z+.15],on=t=>foot.map((v,k)=>mix(v,top[k],t))
  // One fork leg beside the wheel, a bright piston, the painted cylinder above it.
  bag.add(F.WHITE,rod(on(.55),top,.052,n),beam([0,r+.33,z+.05],[0,r+.25,z+.03],.2,.07,.014,[0,0,1]))
  for(const side of [-1,1])bag.add(F.WHITE,beam([side*.108,r-.03,z],[side*.108,r+.3,z+.05],.028,.075,.01,[0,0,1]))
  bag.add(F.CHROME,rod(on(.38),on(.57),.034,n))
  bag.add(F.STEEL,rod([-.135,r,z],[.135,r,z],.022,fine?12:6))
  bag.add(F.WHITE,rod([0,.965,z+.72],on(.74),.027,fine?10:6))
  wheel(bag,0,r,z,r,w,0,fine)
  door(bag,[.235,.79,z+.12],.34,.78,.05,1,fine)
  well(bag,noseWell,fine)
  scissors(bag,0,r+.42,z+.115,.26,.11,1,fine)
  if(!fine)return bag
  // Landing and taxi lamps on their bracket, steering motor, hoses, tow lugs, a tag.
  for(const [x,y,s] of [[-.075,.87,.062],[.075,.87,.062],[0,.735,.05]]){
    const at=[x,y,z-.03],o=[0,-.06,-1]
    bag.add(F.DARK_STEEL,put(lathe([[.012,-.07],[s*.75,-.045],[s*1.06,0],[s*1.06,.006],[s*.95,.006]],14),at,o,[0,1,0]))
    bag.add(F.REFLECTOR,put(lathe([[s*.95,.004],[s*.7,-.02],[s*.2,-.036],[.0001,-.037]],14),at,o,[0,1,0]))
    bag.add(F.CLEAR,put(lathe([[s*.95,.003],[s*.6,.009],[.0001,.011]],14),at,o,[0,1,0]))
    bag.add(F.DARK_STEEL,rod([x,y,z+.03],[0,y+.01,z+.14],.011,6))
  }
  bag.add(F.STEEL,rod([-.1,.80,z+.13],[.1,.80,z+.13],.03,12),rod([-.13,.80,z+.13],[-.1,.80,z+.13],.016,8))
  bag.add(F.STEEL,...[.56,.72,.9].map(t=>put(ring(.0535,.018,.006,12),on(t),top.map((v,k)=>v-foot[k]))))
  bag.add(F.RUBBER,hose([[.05,.96,z+.14],[.085,.86,z+.16],[.07,.66,z+.13],[.09,.52,z+.07],[.1,.36,z+.04]],.0085,6,5),hose([[-.045,.96,z+.13],[-.075,.88,z+.17],[-.06,.7,z+.14],[-.05,.6,z+.09]],.007,6,5))
  bag.add(F.STEEL,...[-1,1].map(side=>put(ring(.018,.01,.007,12),[side*.147,r,z],[1,0,0])))
  bag.add(F.RED,put(block([0,-.12,0],[.045,.2,.003],.001),[.03,.56,z+.17],[0,1,0]),block([.03,.57,z+.17],[.02,.012,.02],.003))
  bag.add(F.WHITE,block([.03,.43,z+.1722],[.03,.06,.001],.0003))
  return bag
}
export function mainLeg(fine){
  const bag=new Bag(),{x,z,r,w}=MAIN,n=fine?14:8
  // From the belly outwards and down, with the wheel outside.
  const top=[.5,1.17,2.32],foot=[x-w*.5-.13,r,z],at=t=>top.map((v,k)=>mix(v,foot[k],t))
  bag.add(F.WHITE,rod(top,at(.56),.062,n,.056))
  bag.add(F.CHROME,rod(at(.54),at(.8),.041,n))
  bag.add(F.WHITE,rod(at(.78),at(1.02),.052,n),rod([x-w*.5-.17,r,z],[x-w*.5-.04,r,z],.05,n))
  bag.add(F.STEEL,rod([x-w*.5-.04,r,z],[x,r,z],.03,fine?12:6))
  // Drag strut forwards, side strut inwards, the jack that pulls it up.
  bag.add(F.WHITE,rod([.44,1.12,1.72],at(.5),.034,fine?12:6),rod([.18,1.11,2.42],at(.4),.03,fine?12:6))
  bag.add(F.DARK_STEEL,rod([.38,1.17,2.9],at(.3),.026,fine?12:6))
  wheel(bag,x,r,z,r,w,1,fine)
  door(bag,[x+.17,.95,z+.08],.42,.86,.09,1,fine)
  well(bag,mainWell,fine)
  if(!fine)return bag
  scissors(bag,at(.72)[0],at(.72)[1],at(.72)[2]+.05,.2,.13,1,true)
  bag.add(F.STEEL,...[.06,.3,.55].map(t=>put(ring(.0625,.02,.007,12),at(t),top.map((v,k)=>v-foot[k]))))
  bag.add(F.CHROME,rod([.41,1.02,2.68],at(.3),.016,8))
  bag.add(F.RUBBER,hose([at(.08),[.63,1.02,2.42],[.76,.82,2.5],[.86,.62,2.53],[.88,.45,2.55]].map((p,i)=>i?p:[p[0],p[1]-.05,p[2]+.05]),.0095,7,5),
    hose([[.56,1.03,2.3],[.66,.93,2.36],[.8,.7,2.44],[.9,.5,2.47]],.0075,6,5))
  bag.add(F.STEEL,...[[.44,1.11,1.72],[.18,1.1,2.42],[.38,1.16,2.9]].map(p=>block(p,[.09,.07,.09],.012)),...[.3,.4,.5].map(t=>put(block([0,0,0],[.15,.05,.09],.012),at(t),top.map((v,k)=>v-foot[k]))))
  bag.add(F.RED,block([at(.45)[0]-.02,at(.45)[1]-.17,at(.45)[2]+.085],[.045,.22,.003],.001))
  bag.add(F.WHITE,block([at(.45)[0]-.02,at(.45)[1]-.19,at(.45)[2]+.0872],[.03,.07,.001],.0003))
  bag.add(F.YELLOW,put(ring(.0565,.05,.002,12),at(.44),top.map((v,k)=>v-foot[k])))
  // Chocks at the wheel, tied together: this machine has been standing for a while.
  for(const s of [-1,1])bag.add(F.YELLOW,wedge(x,z+s*(r*.62+.105),.17,.1,.085))
  bag.add(F.ROPE,hose([[x+.14,.05,z-r*.62-.1],[x+.24,.012,z-.12],[x+.23,.012,z+.14],[x+.14,.05,z+r*.62+.1]],.008,6,6))
  return bag
}
