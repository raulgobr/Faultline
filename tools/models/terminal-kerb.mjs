import {F,SIDES,TAU,bolts,crate,k,model,pipe,rod,slab,steps,stripes} from './terminal-kit.mjs'
import {sort} from './terminal-front.mjs'

// What stands along the kerb and beside the taxiways, each in the frame of its prop,
// see airport-props.js. OWN is the colour of the thing.
const HALF=Math.PI/2

// A bench: slats with round edges on two cast frames, the back towards +z.
export function bench(){
  const m=model()
  for(let i=0;i<5;i++)m.slab(F.OWN,-1.3,1.3,.44,.475,-.25+i*.098,-.25+i*.098+.082,.012)
  for(let i=0;i<3;i++)m.put(F.OWN,slab(-1.3,1.3,-.045,.045,-.017,.017,.012).turned(0,.16).moved(0,.62+i*.108,.232+i*.018))
  for(const s of [-1,0,1]){
    const x=s*1.05,frame=[[-.24,.02],[-.22,.2],[-.23,.425],[.12,.42],[.2,.45],[.245,.62],[.29,.9]]
    m.put(F.DARK_STEEL,k.tubeMesh(k.curve(frame.map(([z,y])=>[x,y,z]),5),.021,{n:10,caps:'round'}),k.tubeMesh(k.curve([[x,.42,.1],[x,.26,.17],[x,.02,.25]],5),.021,{n:10,caps:'round'}))
    for(const z of [-.24,.25]){m.put(F.DARK_STEEL,k.spin([[0,0],[.05,0],[.05,.012],[.03,.03],[0,.03]],14).moved(x,0,z));m.add(bolts([[x+.036,.012,z]],[0,1,0],.007))}
    for(let i=0;i<5;i++)m.add(k.place(k.screw({r:.009}),{out:[0,1,0],at:[x,.4755,-.21+i*.098]}))
    for(let i=0;i<3;i++)m.add(k.place(k.screw({r:.009}),{out:[0,.16,-1],at:[x,.62+i*.108,.214+i*.018]}))
    // Arms with a wooden rest at both ends.
    if(s){m.put(F.DARK_STEEL,k.tubeMesh(k.curve([[x,.42,-.21],[x,.6,-.24],[x,.665,-.12],[x,.67,.24]],5),.016,{n:8}));m.put(F.OWN,k.pod([x,.69,-.02],[.065,.03,.4],.5,14,6))}
  }
  m.put(F.STEEL,slab(-.09,.09,.735,.775,.232,.236,.001).turned(0,0))
  return m
}

// The shelter of the buses: open to -z, glass on three sides.
export function shelter(){
  const m=model()
  for(const s of SIDES)for(const e of SIDES){
    const x=s*3,z=e*.8
    m.slab(F.DARK_STEEL,x-.05,x+.05,.02,2.58,z-.05,z+.05,.012);m.slab(F.STEEL,x-.11,x+.11,0,.02,z-.11,z+.11,.004);m.add(bolts([[-.08,-.08],[.08,-.08],[-.08,.08],[.08,.08]].map(([a,b])=>[x+a,.02,z+b]),[0,1,0],.011))
  }
  // A roof with a gutter, ribs and a soffit with lamps.
  m.slab(F.OWN,-3.3,3.3,2.6,2.72,-.95,1.15,.04);m.slab(F.WHITE,-3.2,3.2,2.575,2.605,-.85,1.05,.006);m.slab(F.ALUMINIUM,-3.32,3.32,2.58,2.75,-.98,-.93,.012)
  for(let i=0;i<9;i++)m.crate(F.OWN,-3.2+i*.8-.02,-3.2+i*.8+.02,2.72,2.745,-.9,1.1,'y-')
  for(let i=0;i<7;i++)m.crate(F.GAP,-2.7+i*.9-.003,-2.7+i*.9+.003,2.573,2.576,-.84,1.04)
  for(const e of SIDES)m.slab(F.ALUMINIUM,-1.7,1.7,2.55,2.58,.1+e*.085-.012,.1+e*.085+.012,.003)
  // Frames and seals of the panes, dots at eye level.
  for(const y of [.33,2.37])m.slab(F.ALUMINIUM,-2.95,2.95,y-.03,y+.03,.81,.87,.008)
  for(const x of [-2.95,-.98,.98,2.95])m.slab(F.ALUMINIUM,x-.025,x+.025,.33,2.37,.81,.87,.008)
  for(const s of SIDES){for(const y of [.33,2.37])m.slab(F.ALUMINIUM,s*3.04-.025,s*3.04+.025,y-.03,y+.03,-.62,.82,.006);for(const z of [-.62,.8])m.slab(F.ALUMINIUM,s*3.04-.025,s*3.04+.025,.33,2.37,z-.025,z+.025,.006)}
  for(let i=0;i<54;i++)m.crate(F.WHITE,-2.88+i*.108,-2.85+i*.108,1.38,1.41,.8155,.8645,'x+x-y+y-')
  // The bench, a case with the times, a bin and a lit poster of nothing but colours.
  for(let i=0;i<4;i++)m.slab(F.WOOD,-2.1,2.1,.46,.495,.3+i*.105,.3+i*.105+.09,.01)
  for(const x of [-1.8,0,1.8]){m.put(F.STEEL,pipe([[x,.0,.5],[x,.44,.5]],.025,10),slab(x-.03,x+.03,.43,.46,.3,.72,.006));m.put(F.STEEL,k.spin([[.07,0],[.07,.01],[.03,.02]],14).moved(x,0,.5))}
  m.slab(F.DARK_STEEL,1.2,1.9,.9,2.0,.74,.8,.012);m.crate(F.WHITE,1.25,1.85,.95,1.95,.735,.741);m.crate(F.BLUE,1.25,1.85,1.8,1.95,.733,.7355)
  for(let i=0;i<14;i++)m.crate(F.GREY,1.29,1.5+.04*((i*5)%7),1.73-i*.054,1.742-i*.054,.733,.7355);for(const x of [1.62,1.72,1.8])m.crate(F.GREY,x-.002,x+.002,.98,1.76,.733,.7355)
  m.slab(F.DARK_STEEL,-3.19,-3.075,.35,2.25,-.55,.72,.02);for(const s of SIDES){m.crate(F.LAMP,-3.132+s*.0585-.001,-3.132+s*.0585+.001,.45,2.15,-.46,.63);m.crate(F.ORANGE,-3.132+s*.0605-.001,-3.132+s*.0605+.001,.45,1.1,-.46,.63);m.crate(F.BLUE,-3.132+s*.0605-.001,-3.132+s*.0605+.001,1.35,1.75,-.46,.63)}
  m.put(F.DARK_STEEL,k.spin([[0,.1],[.17,.1],[.19,.14],[.19,.8],[.17,.86],[.12,.88],[.12,.8]],22).moved(2.6,0,.5));m.put(F.STEEL,k.spin([[.193,.72],[.196,.72],[.196,.76],[.193,.76]],22).moved(2.6,0,.5))
  return m
}

// The sign above the rank of the taxis.
export function taxi(){
  const m=model()
  m.put(F.STEEL,k.spin([[.1,0],[.1,.016],[.055,.03],[.05,.05],[.05,2.9],[.04,2.93],[0,2.94]],20));m.add(bolts([0,1,2,3].map(i=>[Math.sin(i*HALF+.8)*.078,.016,Math.cos(i*HALF+.8)*.078]),[0,1,0],.01))
  m.put(F.OWN,k.plate(k.rect(1.5,.56,.06,4),{z0:-.07,z1:.07,bevel:.014,back:true}).moved(0,2.6,0))
  for(const s of SIDES)m.put(F.BLACK,k.border(k.rect(1.44,.5,.045,4),k.rect(1.41,.47,.04,4),{z0:.07,z1:.073}).turned(1,s>0?0:Math.PI).moved(0,2.6,0))
  for(const y of [2.42,2.78])m.put(F.STEEL,k.spin([[.05,-.025],[.066,-.025],[.066,.025],[.05,.025]],18).moved(0,y,0))
  for(let i=0;i<4;i++)m.put(i%2?F.WHITE:F.BLACK,crate(-.2+i*.1,-.1+i*.1,2.02,2.12,-.012,.012),crate(-.2+i*.1,-.1+i*.1,1.92,2.02,-.0119,.0119));m.slab(F.ALUMINIUM,-.215,.215,1.905,2.135,-.01,.01,.003)
  // A case with the fares and a bell at the height of a hand.
  m.slab(F.DARK_STEEL,-.2,.2,1.1,1.68,-.075,-.05,.008);m.crate(F.WHITE,-.175,.175,1.13,1.65,-.0775,-.074);for(let i=0;i<8;i++)m.crate(F.GREY,-.14,.02+.02*(i%3),1.56-i*.05,1.57-i*.05,-.0785,-.077)
  return m
}

// A gate: the box of the motor, the striped boom, its rest.
export function barrier(){
  const m=model()
  m.slab(F.DARK_STEEL,-.25,.25,0,.06,-.25,.25,.01);m.slab(F.OWN,-.2,.2,.06,1.1,-.2,.2,.025);m.slab(F.DARK_STEEL,-.215,.215,1.08,1.14,-.215,.215,.018)
  m.crate(F.GAP,-.17,.17,.14,.98,-.2015,-.199);m.slab(F.OWN,-.165,.165,.145,.975,-.21,-.2,.006);m.add(k.latch({at:[.12,.56,-.21],out:[0,0,-1],w:.03,h:.09}),k.place(k.louvre({w:.2,h:.1,blades:4}),{out:[0,0,-1],at:[0,.26,-.21]}))
  m.put(F.RED_LENS,k.dome(.05,.05,16,4,.0).turned(0,-HALF).moved(-.1,1.14,0));m.put(F.BLACK,k.spin([[.06,1.13],[.06,1.15],[.05,1.155]],16).moved(-.1,0,0))
  m.put(F.STEEL,k.disc(.075,.2,.27,18));m.add(k.bolt({at:[0,0,.27],r:.03}));
  const b=model();b.put(F.WHITE,k.tubeMesh([[-.32,0,0],[2.9,0,0]],.045,{n:12,caps:'round',flat:1.15}))
  for(let i=0;i<4;i++)b.put(F.RED,k.tubeMesh([[.3+i*.74,0,0],[.62+i*.74,0,0]],.0465,{n:12,flat:1.15}))
  b.slab(F.DARK_STEEL,-.5,-.26,-.09,.09,-.06,.06,.015);b.slab(F.RUBBER,.1,2.85,-.068,-.045,-.014,.014,.004)
  for(const x of [1.0,1.74,2.48])for(const e of SIDES)b.add(k.place([[F.RED_LENS,k.disc(.022,0,.01,12)]],{out:[0,0,e],at:[x,0,e*.044]}))
  m.add(b.at({at:[0,1.0,.3]}));m.slab(F.STEEL,-.08,.2,.94,1.06,.24,.27,.004)
  m.slab(F.DARK_STEEL,2.72,2.8,0,.86,.26,.34,.01);m.put(F.RUBBER,k.plate([[-.09,0],[.09,0],[.09,.13],[.055,.13],[.055,.03],[-.055,.03],[-.055,.13],[-.09,.13]],{z0:-.05,z1:.05,back:true}).turned(1,HALF).moved(2.76,.86,.3))
  return m
}

// The board beside a taxiway: a lit box on legs that break off.
export function board(){
  const m=model()
  for(const s of SIDES){
    const x=s*.9
    m.put(F.GALVANISED,k.spin([[.09,0],[.09,.012],[.04,.02],[.04,.12],[.03,.14],[.04,.16],[.04,.42]],16).moved(x,0,0));m.add(bolts([[.06,0],[-.06,0]].map(([a,b])=>[x+a,.012,b]),[0,1,0],.009))
    for(const e of SIDES){
      m.put(F.BLACK,k.border(k.rect(2.62,.92,.05),k.rect(2.46,.78,.03),{z0:.1,z1:.156,bevel:.012}).turned(1,e>0?0:Math.PI).moved(0,.85,0));m.put(F.CHROME,k.disc(.02,.156,.166,10).turned(1,e>0?0:Math.PI).moved(s*1.27,1.26,0))
    }
  }
  m.slab(F.OWN,-1.29,1.29,.42,1.28,-.145,.145,.03);for(let i=0;i<5;i++)m.slab(F.BLACK,-1.31,1.31,.41+.215*i,.42+.215*i,-.1,.1,.003);m.slab(F.BLACK,-1.32,1.32,1.27,1.31,-.17,.17,.01)
  m.add(k.cable({from:[.6,.42,.02],to:[.75,.02,.1],drop:.1,r:.012}));m.add(k.place(k.louvre({w:.24,h:.1,blades:4}),{out:[1,0,0],at:[1.292,.75,0]}))
  return m
}

// A cone of rubber: a base with feet, two bands that throw light back.
export function cone(){
  const m=model()
  m.put(F.RUBBER,k.plate(k.rect(.42,.42,.05,4),{z0:.012,z1:.045,bevel:.008}).turned(0,-HALF));for(const s of SIDES)for(const e of SIDES)m.slab(F.RUBBER,s*.16-.04,s*.16+.04,0,.014,e*.16-.04,e*.16+.04,.003)
  const at=y=>.148-(y-.045)*.17
  m.put(F.OWN,k.spin([[.17,.045],[at(.05)+.006,.06],[at(.3),.3],[at(.5),.5],[at(.69),.69],[at(.69)-.004,.715],[at(.69)-.016,.72],[at(.69)-.018,.66]],26))
  for(const [a,b] of [[.28,.38],[.47,.56]])m.put(F.WHITE,k.spin([[at(a),a],[at(a)+.0025,a+.002],[at(b)+.0025,b-.002],[at(b),b]],26))
  return m
}
