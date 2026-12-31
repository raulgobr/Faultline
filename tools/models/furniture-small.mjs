import {F,TAU,METAL,CLOTH} from './rooms-kit.mjs'
import {Goods,G,vessel,folded} from './furniture-goods.mjs'

// Small pieces that are boxes and drums from afar. The origin is the middle of
// the box of the part.
export function coffeeTable(){
  // The part is the top. Legs, a shelf with magazines, a tray with cups.
  const m=new Goods(),w=1.05,d=.55,y=.0225,floor=-.342
  m.pad(G.PAINT,0,0,0,w,.045,d,.012,2)
  for(const s of [-1,1])for(const q of [-1,1])m.put(s*.45,floor,q*.205,[q*-.09,0,s*.09],()=>m.lathe(G.UPRIGHT,0,0,0,[[0,0],[.011,0],[.012,.004],[.021,.31],[.021,.325],[0,.325]],12).lathe(F.BRASS,0,0,0,[[.0115,0],[.0135,0],[.0155,.045],[.014,.046]],12))
  m.board(G.PAINT,0,floor+.115,0,.82,.016,.36,.004)
  for(let i=0;i<4;i++)m.put(-.18+.012*i,floor+.124+i*.007,.01,.1*i-.12,()=>m.thing(i*7+2,.29,()=>m.put(0,0,.13,[-TAU/4,0,0],()=>m.box(G.SLEEVE,0,.13,.003,.21,.27,.006,'z'))))
  m.pillow(F.CREAM,.24,floor+.165,0,.3,.085,.24,.55,14,6)
  // Tray, two cups with saucers and a small vase with a sprig.
  m.lathe(F.BLACK,.25,y,.02,[[0,.004],[.135,.004],[.146,.018],[.151,.018],[.14,0],[0,0]],30)
  for(const [x,z] of [[.2,.06],[.31,-.02]]){
    m.lathe(F.WHITE,x,y+.005,z,[[0,.002],[.03,.002],[.056,.01],[.057,.007],[.032,0],[0,0]],20)
    m.lathe(F.WHITE,x,y+.01,z,[[0,0],[.02,0],[.036,.03],[.039,.052],[.036,.052],[.03,.022],[0,.012]],18).lathe(F.SOIL,x,y+.047,z,[[.0355,0],[0,.0003]],14)
    m.bar(F.WHITE,.0036,[[x+.034,y+.05,z],[x+.055,y+.049,z],[x+.056,y+.032,z],[x+.031,y+.026,z]],6)
  }
  vessel(m,G.CHINA,3,.23,-.055,.13,[.022,.036,.034,.014,.016],16)
  for(let i=0;i<5;i++)m.bar(F.GREEN,.0016,[[.23,y+.1,-.055],[.23+.02*Math.sin(i*2),y+.2,-.055+.02*Math.cos(i*2)],[.23+.06*Math.sin(i*2),y+.24+.012*i,-.055+.06*Math.cos(i*2)]],4,{ends:false}).pillow(i%2?F.CREAM:F.ORANGE,.23+.06*Math.sin(i*2),y+.245+.012*i,-.055+.06*Math.cos(i*2),.03,.026,.03,.9,8,5)
  return m.parts
}
export function television(){
  // The picture is painted by the material of the part, inside a thin rim.
  const m=new Goods(),w=1.25,h=.72,z=.02
  m.box(F.OWN,0,0,z-.0045,w-.02,h-.026,.001,'zxXyY')
  for(const s of [-1,1])m.board(F.GLOSS_BLACK,s*(w/2-.005),0,.004,.01,h,.032,.003).board(F.GLOSS_BLACK,0,s*(h/2-.005),.004,w,.01,.032,.003)
  m.board(F.GLOSS_BLACK,0,-h/2+.011,.006,w,.018,.03,.003).pad(F.PLASTIC,0,-.02,-.02,w*.93,h*.86,.045,.02,2)
  m.box(F.RED,w*.42,-h/2+.011,.0214,.006,.003,.001).box(F.GREY,0,-h/2+.011,.0214,.055,.007,.0006)
  // Two feet, a bar of loudspeakers and the remote control in front.
  for(const s of [-1,1])m.bar(F.DARK_STEEL,.007,[[s*.42,-h/2,0],[s*.46,-h/2-.081,.1]],8).bar(F.DARK_STEEL,.007,[[s*.42,-h/2,0],[s*.46,-h/2-.081,-.09]],8)
  m.pad(F.BLACK,0,-h/2-.059,.12,.78,.056,.075,.014,2).box(F.GAP,0,-h/2-.059,.1579,.72,.038,.0008,'z')
  for(let i=0;i<24;i++)m.box(F.DARK_STEEL,-.35+i*.0304,-h/2-.059,.1585,.004,.038,.0012,'z')
  m.put(.56,-h/2-.079,.15,.5,()=>{m.pad(F.PLASTIC,0,0,0,.042,.016,.17,.006,1);for(let i=0;i<10;i++)m.drum(i?F.GREY:F.RED,(i%2-.5)*.016,.0075,-.065+(i>>1)*.022,.0045,.0025,8)})
  m.cord(F.RUBBER,.004,[[-.2,-.1,-.05],[-.22,-.3,-.09],[-.2,-h/2-.083,-.1],[-.3,-h/2-.083,-.12]],5,5)
  return m.parts
}
export function picture(){
  // A moulded frame in the colour of the part, a mount cut at a slant, and the
  // sheet that the material of the part paints.
  const m=new Goods(),w=1,h=.7,t=.028
  const cross=[[-.015,0],[.011,0],[.019,.004],[.02,.01],[.013,.015],[.012,.021],[.006,t],[.001,t]]
  for(const s of [-1,1]){
    m.profile(F.TINT,cross.map(([z,i])=>[z,s*(h/2-i)]),-w/2,w/2,{smooth:true})
    m.put(0,0,0,[0,0,TAU/4],()=>m.profile(F.TINT,cross.map(([z,i])=>[z,s*(w/2-i)]),-h/2,h/2,{smooth:true}))
  }
  m.box(F.OWN,0,0,.001,w-t*1.6,h-t*1.6,.001,'zxXyY')
  return m.parts
}
export function mug(){
  // In the box of a drum of one metre: stretched to 8 by 9 centimetres.
  const m=new Goods()
  m.lathe(F.TINT,0,-.5,0,[[0,0],[.42,0],[.46,.03],[.5,.1],[.5,.94],[.485,1],[.465,1],[.45,.94],[.44,.72],[0,.72]],22).lathe(F.SOIL,0,.225,0,[[.44,0],[0,.004]],18)
  m.bar(F.TINT,[.075,.065,.06,.06,.065,.075],[[.47,.26,0],[.66,.31,0],[.82,.17,0],[.82,-.08,0],[.68,-.24,0],[.47,-.27,0]],8,{flat:1.5})
  return m.parts
}
export function bin(){
  // Unit drum again. A bag over the rim and crumpled paper.
  const m=new Goods()
  m.lathe(F.TINT,0,-.5,0,[[0,0],[.4,0],[.415,.02],[.5,.97],[.515,.975],[.515,1],[.485,1],[.48,.96],[.4,.05],[0,.05]],26)
  m.skin(F.WHITE,26,3,(u,v)=>{const a=u*TAU,k=v*3;return [Math.sin(a)*(.482+.042*Math.min(1,k)+.004*Math.sin(a*9)),.5+.015*Math.min(1,k)-.055*Math.max(0,k-1)-.008*Math.sin(a*7)*Math.max(0,k-1),Math.cos(a)*(.482+.042*Math.min(1,k)+.004*Math.sin(a*9))]},{})
  for(let i=0;i<7;i++)m.pillow(i%3?F.WHITE:F.CREAM,.2*Math.sin(i*2.4),.26+.03*i,.2*Math.cos(i*2.4),.3,.2,.28,.8,7,5)
  return m.parts
}
export function stand(){
  // Under the crates of a greengrocer: posts, slats and a shelf of baskets.
  const m=new Goods(),w=1.18,h=.7,d=.9
  for(const s of [-1,1])for(const q of [-1,1])m.board(G.UPRIGHT,s*(w/2-.03),0,q*(d/2-.03),.06,h,.06,.004)
  for(let i=0;i<5;i++){
    const y=-h/2+.1+i*.13
    m.board(G.PAINT,0,y,d/2-.008,w-.004,.095,.018,.003)
    for(const s of [-1,1])m.board(G.PAINT,s*(w/2-.008),y,0,.018,.095,d-.03,.003)
    for(const s of [-1,1])m.put(s*(w/2-.03),y,d/2+.001,[TAU/4,0,0],()=>m.drum(F.STEEL,0,0,0,.005,.002,7))
  }
  for(let i=0;i<8;i++)m.board(G.PAINT,0,h/2-.01,-d/2+.06+i*.111,w,.02,.09,.003)
  m.box(F.GAP,0,-.02,d/2-.03,w-.1,h-.06,.002,'zxXyY')
  // A board with a price.
  m.put(-.28,.1,d/2+.006,[0,0,.03],()=>m.board(F.BLACK,0,0,0,.3,.2,.012,.003).box(F.WHITE,-.04,.045,.0065,.16,.016,.0006,'zxXyY').box(F.WHITE,-.06,.01,.0065,.11,.012,.0006,'zxXyY').box(F.YELLOW,.05,-.045,.0065,.12,.05,.0006,'zxXyY'))
  return m.parts
}
export function clothesPile(){
  // Three jumpers in the colour of the part, the top one with its collar.
  const m=new Goods(),w=.28,h=.12,d=.32
  for(let i=0;i<3;i++)m.put((i-1)*.004,-h/2+i*.0395,.003*(i%2),(i-1)*.03,()=>m.skin(CLOTH,12,10,(u,v)=>{
    const a=2*u-1,t=v*TAU,p=(c,e)=>Math.sign(c)*Math.abs(c)**e,edge=1-.16*Math.max(0,Math.abs(a)-.75)/.25
    return [a*w/2*(1-.02*i),.0195+p(Math.sin(t),.55)*.0195*edge+.002*Math.sin(a*6+i),p(Math.cos(t),.3)*d/2]
  }))
  m.put(0,h/2-.001,-.075,0,()=>m.bar(CLOTH,[.007,.008,.009,.008,.007],[[-.06,0,-.02],[-.045,.002,.028],[0,.002,.045],[.045,.002,.028],[.06,0,-.02]],7,{flat:.7}).box(F.WHITE,0,.002,-.01,.035,.002,.018,'y'))
  for(const s of [-1,1])m.put(s*.085,h/2-.0005,.02,[0,s*.05,0],()=>m.pad(CLOTH,0,0,0,.055,.007,.2,.003,1))
  return m.parts
}
