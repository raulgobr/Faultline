import {Sculpt,egg,bone,slab,mirror,blend,swell} from './sculpt.js'

// Bodies and clothes, sculpted in metres for a person of average build. Limbs
// are centred between their joints and end in round caps around each joint, so
// a bent knee or a raised arm stays one unbroken shape. Every garment is the
// same body with a different thickness, cut and set of folds.
const {sin,abs,max,min,sqrt,exp,PI}=Math

// Origin at the hip joints. Shoulders sit .447 higher, the neck starts at .53.
const trunk=blend(.075,
  egg(0,.29,.006,.148,.2,.1),egg(0,.42,-.014,.12,.085,.06),egg(0,.165,.004,.14,.19,.096),egg(0,-.01,-.004,.172,.125,.116),
  bone(-.148,.44,-.008,.148,.44,-.008,.05,.05,.95),mirror(bone,0,.545,-.026,.128,.468,-.014,.04,.03),
  egg(0,-.05,-.045,.13,.075,.078))
const slim=blend(.065,
  egg(0,.29,.0,.127,.195,.087),egg(0,.42,-.014,.108,.08,.056),egg(0,.165,.002,.116,.19,.084),egg(0,-.012,-.004,.174,.13,.115),
  bone(-.138,.442,-.01,.138,.442,-.01,.045,.045,.95),mirror(bone,0,.545,-.026,.12,.466,-.016,.035,.027),
  mirror(egg,.058,.318,.06,.048,.055,.043),egg(0,-.05,-.048,.135,.078,.08))
const wrinkle=(x,y,z,k)=>k*(sin(31*y+9*x+4*sin(11*x))*exp(-((y-.12)**2)*46)+.6*sin(23*(abs(x)-y)+7*z)*exp(-((y-.34)**2)*60))
const flare=(y,k)=>max(0,.04-y)*k
// Cloth hangs straight down from the hips instead of following the crotch.
const hang=body=>blend(.03,body,egg(0,-.095,.016,.168,.17,.135))
const tee=swell(hang(trunk),(x,y,z)=>.006+wrinkle(x,y,z,.004)+flare(y,.05))
const blouse=swell(hang(slim),(x,y,z)=>.004+wrinkle(x,y,z,.0025)+flare(y,.04))
const hooded=blend(.03,swell(hang(trunk),(x,y,z)=>.017+wrinkle(x,y,z,.006)+flare(y,.03)-exp(-((y+.1)**2)*1100)*.012),
  egg(0,.52,-.09,.098,.06,.05),mirror(bone,.08,.545,-.035,.03,.485,.082,.026,.02),slab(0,.03,.118,.094,.05,.018,.016))
const tailored=blend(.02,swell(hang(trunk),(x,y,z)=>.014+wrinkle(x,y,z,.002)+flare(y,.05)),
  mirror(bone,.074,.545,-.03,.03,.45,.085,.02,.01),mirror(egg,.155,.462,-.006,.048,.028,.046))

const around=[0,13,28,44,58,70,80,90,101,114,130,150,180]
const ring=[...around,...around.slice(1,-1).reverse().map(a=>360-a)]
const torsoRows=hem=>[[hem],[hem+.045],[.02],[.09],[.16],[.23],[.3],[.36],[.405],[.436],[.446,9],[.452,20],[.458,33],[.466,48],[.478,64]]
const torso=(field,hem,extra)=>new Sculpt().wrap(field,torsoRows(hem),ring,{bottom:'flat',top:'flat',...extra}).finish([0,.21,0,.4,.6,.25])

// Limbs taper the same way whether they are arms or legs: one mesh for the
// thigh and upper arm, one for the shin and forearm, one for bare skin.
const thigh=swell(blend(.05,bone(0,.2185,-.012,0,-.2185,.002,.066,.058),egg(0,.085,-.008,.078,.15,.076)),
  (x,y)=>.002+.0022*sin(38*y+5*x)*exp(-((abs(y)-.13)**2)*300))
const shin=swell(blend(.04,bone(0,.2185,.002,0,-.2,0,.058,.045),egg(0,.07,-.012,.05,.12,.05)),
  (x,y,z)=>.002+.0024*sin(44*y+8*z)*exp(-((y-.1)**2)*200)+.008*exp(-((y+.2)**2)*900))
const calf=blend(.035,bone(0,.2185,0,0,-.2185,0,.0525,.034),egg(0,.105,-.015,.041,.105,.043))
const twelve=Array.from({length:12},(_,i)=>i*30)
const caps=[[-.2185,-70],[-.2185,-36],[-.2185],[-.15],[-.03],[.09],[.17],[.2185,20],[.2185,64]]

const shoe=(x,y,z)=>max(shoeUpper(x,y,z),-.088-y)
const shoeUpper=blend(.03,bone(0,-.05,-.03,.004,-.063,.1,.039,.036),egg(.004,-.066,.135,.043,.028,.058),
  egg(0,-.052,-.036,.035,.042,.036),bone(0,-.04,-.004,0,-.018,-.006,.04,.04))

// The palm faces the thigh, the thumb points ahead and fingers hang half
// curled. Three fingers share one volume, the index and thumb stand apart.
function hand(side){
  const s=side
  const palm=blend(.018,slab(0,-.048,0,.013,.044,.037,.012),bone(0,.02,0,0,-.03,0,.026,.024,1.1),
    bone(-.004*s,-.082,-.012,-.018*s,-.128,-.012,.0135,.0115,2.0),bone(-.018*s,-.128,-.012,-.042*s,-.152,-.012,.0115,.009,2.0),
    egg(-.008*s,-.045,.024,.015,.026,.016))
  const index=blend(.008,bone(-.002*s,-.078,.026,-.012*s,-.122,.03,.0098,.0088),bone(-.012*s,-.122,.03,-.032*s,-.15,.029,.0088,.0074))
  const thumb=blend(.008,bone(0,-.02,.022,-.006*s,-.056,.048,.0135,.0108),bone(-.006*s,-.056,.048,-.018*s,-.09,.056,.0105,.0082))
  const out=new Sculpt()
  out.wrap(palm,[[-.149,-78,-.038*s,-.012],[-.146,-40,-.034*s,-.012],[-.132,-14,-.022*s,-.012],[-.114,0,-.014*s,-.012],[-.092,0,-.006*s],[-.07],[-.045],[-.02],[.012]],
    [0,40,75,105,140,180,220,255,285,320],{reach:.1,bottom:'flat'})
  out.wrap(index,[[-.149,-70,-.031*s,.029],[-.138,-20,-.022*s,.0295],[-.12,0,-.012*s,.03],[-.098,0,-.007*s,.028],[-.078,30,-.002*s,.026]],6,{reach:.04,bottom:'flat'})
  out.wrap(thumb,[[-.09,-70,-.018*s,.056],[-.083,-20,-.015*s,.0545],[-.066,0,-.009*s,.05],[-.046,0,-.004*s,.041],[-.024,24,-.001*s,.025]],6,{reach:.04,bottom:'flat'})
  return out.finish([0,-.07,0,.07,.18,.1])
}

// A cone of cloth from the waist. Skirts and coat tails draw one per leg.
const drape=swell(bone(0,.03,0,0,-.45,0,.182,.2,.79),(x,y)=>
  max(0,-.04-y)*.026*sin(Math.atan2(x,1e-6+sqrt(max(0,.05-x*x)))*9+y*3)-max(0,y-.0)*.55)
const pack=blend(.02,slab(0,.27,-.182,.132,.185,.066,.05),slab(0,.2,-.25,.1,.088,.028,.026),slab(0,.44,-.165,.1,.03,.05,.03))
const satchel=blend(.012,slab(.205,-.03,-.02,.04,.1,.135,.026),slab(.238,.0,-.02,.012,.062,.125,.011))
const strap=(x0,y0,x1,y1,w)=>(u,v)=>[x0+(x1-x0)*v+(u-.5)*w,y0+(y1-y0)*v]
// The straps of a backpack run down the chest and back under the arms.
const harness=s=>(u,v)=>[s*(.138-.056*sin(min(1,v*1.7)*PI/2))+(u-.5)*.034,.14+.36*v]

export function bodyShapes(){
  const quarter={turn:.25}
  const limb=(field,rows,box)=>new Sculpt().wrap(field,rows,twelve,{reach:.2,turn:.25}).finish(box,[-.2185,.2185])
  // Bags without their straps, which smooth bodies wear as a part of the coat.
  const rucksackBox=[0,.27,-.18,.29,.4,.17],pouchBox=[.21,-.03,-.02,.1,.22,.28]
  const rucksack=new Sculpt().wrap(pack,[[.27,-74,0,-.19],[.16,-34,0,-.19],[.13,0,0,-.19],[.2,0,0,-.19],[.28,0,0,-.19],[.36,0,0,-.19],[.42,16,0,-.18],[.42,48,0,-.18],[.42,78,0,-.18]],
    [0,24,50,72,90,112,140,160,180,200,220,248,270,288,310,336],{reach:.24,top:'flat',bottom:'flat'})
  const pouch=new Sculpt().wrap(satchel,[[-.06,-70,.21,-.02],[-.09,-30,.21,-.02],[-.06,0,.21,-.02],[0,0,.21,-.02],[.03,28,.21,-.02],[.03,72,.21,-.02]],
    [0,20,60,90,120,160,180,200,240,270,300,340],{reach:.2,top:'flat',bottom:'flat'})
  const packBare=rucksack.finish(rucksackBox),satchelBare=pouch.finish(pouchBox)
  return {
    tee:torso(tee,-.082,quarter),blouse:torso(blouse,-.08,quarter),hoodie:torso(hooded,-.09),jacket:torso(tailored,-.175),
    thigh:limb(thigh,caps,[0,0,0,.17,.557,.17]),
    shin:limb(shin,[[-.232,-6],[-.212],[-.17],[-.07],[.05],[.15],[.2185],[.2185,36],[.2185,70]],[0,0,0,.12,.537,.12]),
    calf:limb(calf,[[-.232],[-.17],[-.07],[.02],[.1],[.16],[.2185],[.2185,36],[.2185,70]],[0,0,0,.11,.537,.11]),
    boot:new Sculpt().wrap(shoe,[[-.062,-62,0,-.045],[-.062,-25,0,-.04],[-.045,0,0,-.034],[-.02,0,0,-.03],[.012,0,0,-.03],[.04,0,0,-.044],
      [.08,0,.002,-.058],[.12,0,.004,-.062],[.15,0,.004,-.066],[.17,24,.004,-.068],[.172,66,.004,-.069]],
      [0,28,50,75,105,140,180,220,255,285,310,332],{along:'z',reach:.16,top:'flat',bottom:'flat'}).finish([0,-.028,.054,.1,.12,.27]),
    handRight:hand(1),handLeft:hand(-1),
    drape:new Sculpt().wrap(drape,[[-.46],[-.35],[-.22],[-.1],[.02],[.1]],18,{bottom:'flat',top:'flat'}).finish([0,-.2,0,.42,.6,.32]),
    packBare,satchelBare,
    pack:rucksack.sheet(tailored,harness(1),2,12,.012).sheet(tailored,harness(-1),2,12,.012).finish(rucksackBox),
    satchel:pouch.sheet(tailored,strap(.16,.02,-.1,.49,.034),1,12,.009).sheet(tailored,strap(.16,.02,-.1,.49,.034),1,12,.009,{back:true}).finish(pouchBox),
    // The shirt and tie show in the opening of a jacket.
    shirt:new Sculpt().sheet(tailored,(u,v)=>[(u-.5)*(.008+.088*v),.29+.225*v],4,8,.009).finish([0,.41,.1,.1,.22,.05]),
    tie:new Sculpt().sheet(tailored,(u,v)=>[(u-.5)*(.034-.014*v),.31+.2*v],2,8,.0135).finish([0,.41,.1,.036,.2,.05])
  }
}

// From 12 m a person needs an outline, a gait and colours. The same fields
// are sampled with a tenth of the triangles, so nothing changes shape.
export function distantBodies(){
  const eight=[0,38,72,90,112,150,180,210,248,270,288,322]
  const low=(field,rows,columns,box,extra)=>new Sculpt().wrap(field,rows,columns,{reach:.3,...extra}).finish(box,extra?.joints)
  const stub=[[-.2185,-62],[-.2],[0],[.2],[.2185,58]]
  return {
    midTorso:low(swell(trunk,.012),[[-.12],[.02],[.15],[.32],[.43],[.452,28],[.47,66]],eight,[0,.21,0,.4,.6,.25],{bottom:'flat'}),
    midLimb:low(blend(.04,bone(0,.2185,0,0,-.2185,0,.079,.057),egg(0,.1,-.01,.07,.12,.07)),stub,6,[0,0,0,.17,.557,.17],{joints:[-.2185,.2185]}),
    midShoe:low(shoe,[[-.055,-40,0,-.04],[-.02,0,0,-.036],[.08,0,.002,-.06],[.15,30,.004,-.068]],[0,60,120,180,240,300],[0,-.028,.054,.1,.12,.27],{along:'z',reach:.16,top:'flat'}),
    midHand:low(blend(.02,slab(0,-.05,0,.014,.05,.038,.012),bone(-.004,-.08,0,-.02,-.14,.004,.014,.012,2),egg(0,-.05,.04,.014,.03,.016)),
      [[-.135,-40,-.018],[-.1,0,-.01],[-.05],[.01]],5,[0,-.07,0,.07,.18,.1]),
    // Beyond 40 m a walker carries the arms on the coat.
    farTorso:low(blend(.05,swell(trunk,.012),mirror(bone,.2,.43,0,.235,.08,.03,.052,.04)),[[-.11],[.1],[.36],[.45,30],[.47,66]],[0,60,95,140,220,265,300],[0,.21,0,.4,.6,.25]),
    farLimb:low(bone(0,.2185,0,0,-.2185,0,.075,.055),[[-.25],[.2185,30]],4,[0,0,0,.17,.557,.17])
  }
}
