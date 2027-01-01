import {KINDS,NAMES,BONE,BONES,restJoints} from './wildlife-kinds.js'

// What the animals wear. A coat is a colour, a colour for the tips of the hair, and
// strokes of a brush: [forward, up, sideways, turn, half length, half height, half
// width, softness, colour, strength]. A strength of 2 is a wet nose. All in the
// space of the body at rest, both sides alike. Read by src/render/materials/fur.js.
export const STROKES=18
export const COAT_TEXELS=2+STROKES*3+6
// The tones are those of photographs in the sun. Hair reflects about half of that.
const HAIR_LIGHT=.5
const linear=c=>[c>>16&255,c>>8&255,c&255].map(v=>{v/=255;return HAIR_LIGHT*(v<.04045?v/12.92:((v+.055)/1.055)**2.4)})
const WIDE=9        // sideways through the whole body
// How far the eyes look ahead. A deer watches both sides, a hunter looks at you.
const AHEAD={hare:.15,boar:.4,bear:.6,fox:.62,wolf:.62}
const deerCoat=(s,tone)=>({
  colour:tone.back,tip:tone.tip,ticks:.45,streak:.42,wave:[5/s,.012*s],iris:0x2a160a,pupil:[.62,.34,.86],inner:0xa89584,horn:[0x33271c,9],pale:[0x9a866a,.0],
  strokes:[
    [.06*s,.635*s,0,0,.42*s,.075*s,WIDE,.55,tone.belly,.8],
    [.44*s,.72*s,0,0,.14*s,.16*s,.05*s,.4,tone.belly,.45],
    [-.36*s,.70*s,0,.2,.24*s,.18*s,.085*s,.4,tone.belly,.85],
    [.0,1.13*s,0,0,.8*s,.07*s,.05*s,.6,tone.ridge,.7],
    [.62*s,1.27*s,0,.85,.36*s,.045*s,.03*s,.6,tone.ridge,.55],
    [.56*s,1.02*s,0,.95,.30*s,.075*s,.05*s,.5,tone.throat,.6],
    [0,.25*s,WIDE*0,0,WIDE,.27*s,WIDE,.35,tone.legs,.55],
    ...tone.rump(s),
    ...tone.face(s)
  ]
})
const redFace=t=>s=>[
  [.93*s,1.37*s,0,-.72,.20*s,.10*s,WIDE,.35,t.face,.75],
  [.905*s,1.425*s,.045*s,-.4,.05*s,.038*s,.05*s,.45,t.ring,.6],
  [.985*s,1.212*s,0,-.72,.12*s,.022*s,WIDE,.5,t.chin,.7],
  [.96*s,1.375*s,0,-.7,.15*s,.022*s,.022*s,.5,t.ridge,.55],
  [1.092*s,1.232*s,0,-.7,.03*s,.026*s,.028*s,.18,0x0f0d0c,2]
]
const COATS={
  hind:deerCoat(1,{back:0x745743,tip:0x9a7b5c,belly:0xa8937b,ridge:0x54402f,throat:0x94795f,legs:0x75604e,
    rump:s=>[[-.66*s,.93*s,0,.25,.075*s,.17*s,.11*s,.34,0xcdb48a,.9],[-.60*s,1.075*s,0,-.5,.05*s,.05*s,.14*s,.5,0x4a3222,.5]],face:redFace({face:0x75604f,ring:0x9f8a72,chin:0xb5a896,ridge:0x57453a})}),
  stag:deerCoat(1.17,{back:0x654836,tip:0x8b6a4f,belly:0x87745f,ridge:0x463224,throat:0x4a382b,legs:0x5c4a3c,
    rump:s=>[[-.66*s,.93*s,0,.25,.075*s,.17*s,.11*s,.34,0xc9ac7c,.9],[-.60*s,1.075*s,0,-.5,.05*s,.05*s,.14*s,.5,0x3f2a1c,.6],
      [.55*s,1.02*s,0,.9,.30*s,.15*s,WIDE,.5,0x54402f,.75]],face:redFace({face:0x66503f,ring:0x93806a,chin:0xad9d8a,ridge:0x46362a})}),
  roe:deerCoat(.64,{back:0x786252,tip:0xa28c76,belly:0xab9b88,ridge:0x5c4736,throat:0xa8947c,legs:0x8a6c50,
    rump:s=>[[-.655*s,.95*s,0,.2,.07*s,.15*s,.12*s,.16,0xf0e6d4,1]],face:s=>[
      [.80*s,1.32*s,0,-.66,.15*s,.10*s,WIDE,.35,0x86705c,.7],[.865*s,1.40*s,.04*s,-.4,.045*s,.035*s,.045*s,.45,0xb49f88,.55],
      [.965*s,1.255*s,0,-.7,.05*s,.05*s,.05*s,.25,0xe9e2d6,.9],[1.0*s,1.268*s,0,-.7,.022*s,.05*s,.045*s,.25,0x1c1613,.85],[1.035*s,1.238*s,0,-.7,.032*s,.03*s,.03*s,.18,0x0c0b0a,2]]}),
  boar:{colour:0x3a3029,tip:0x675a4c,ticks:.6,streak:.75,wave:[7,.012],iris:0x25130a,pupil:[.40,.40,.80],inner:0x5a4a40,horn:[0x17130f,9],pale:[0xd8cbb0,0],tusk:.36,
    strokes:[[0,.84,0,-.06,.62,.07,.05,.6,0x241d18,.8],[0,.36,0,0,.60,.10,WIDE,.5,0x3a3029,.6],[0,.12,0,0,WIDE,.16,WIDE,.35,0x1a1512,.92],
      [.82,.50,.06,-.66,.13,.07,.09,.5,0x7a6a58,.6],[.66,.66,.09,-.5,.11,.10,.05,.5,0x6a5b4c,.45],[.98,.43,0,-.66,.10,.09,WIDE,.4,0x3a302a,.7],
      [.59,.88,.12,0,.05,.09,.07,.4,0x201914,.8],[1.052,.37,0,-.1,.022,.06,.05,.16,0x3c2f2a,2]]},
  fox:{colour:0xa95b2d,tip:0xd2935a,ticks:.3,streak:.55,wave:[16,.006],iris:0xb98022,pupil:[.16,.46,.84],inner:0xe6dccb,horn:[0x1a1512,9],pale:[0x6b5a48,0],
    strokes:[[0,.385,0,0,.26,.035,.035,.6,0x8c4420,.6],[.02,.225,0,0,.24,.026,.05,.35,0xd8cbb8,.9],[.235,.31,0,.9,.085,.045,.038,.3,0xf0e9dd,1],
      [.10,.07,0,0,.09,.115,WIDE,.3,0x181210,.96],[-.22,.055,0,0,.075,.085,WIDE,.3,0x1c1512,.94],
      [.405,.372,.02,-.36,.062,.018,.03,.28,0xf3eee4,1],[.36,.395,.045,-.4,.035,.017,.02,.35,0xf0e8da,.85],[.425,.392,.012,-.35,.03,.006,.006,.5,0x4a2f20,.6],
      [.285,.535,.052,0,.05,.055,.03,.3,0x15100e,.92],[-.50,.19,0,.36,.12,.03,.02,.6,0x6b3a22,.5],[-.64,.153,0,.2,.05,.06,.06,.25,0xf4efe6,1],[.478,.3685,0,-.3,.008,.0105,.011,.18,0x0a0909,2]]},
  hare:{colour:0x8a6c4a,tip:0xb89a74,ticks:.7,streak:.4,wave:[22,.004],iris:0xb07a24,pupil:[.42,.46,.88],inner:0xc6b19c,horn:[0x1a1512,9],pale:[0x6b5a48,0],
    strokes:[[0,.245,0,0,.22,.02,.03,.6,0x5c452e,.6],[-.02,.075,0,0,.19,.032,.05,.35,0xefe8dc,.95],[.15,.15,0,.6,.05,.03,.03,.4,0xb48a5c,.7],
      [.11,.03,0,0,.05,.06,WIDE,.4,0xa07a50,.6],[-.17,.02,0,0,.12,.03,WIDE,.4,0xa98c66,.5],[-.24,.15,0,.6,.03,.02,.03,.3,0xf5f1ea,1],[-.235,.175,0,.6,.03,.012,.012,.3,0x1b1512,.9],
      [.24,.234,.026,-.3,.026,.021,.02,.35,0xcbb497,.6],[.28,.185,0,-.4,.03,.012,.02,.35,0xe2d6c4,.7],[.128,.378,.045,0,.02,.026,.02,.25,0x120e0c,.96],[.309,.189,0,0,.006,.007,.008,.2,0x5e4238,2]]},
  bear:{colour:0x4d3420,tip:0x8a6640,ticks:.35,streak:.8,wave:[4,.03],iris:0x3a200e,pupil:[.40,.40,.72],inner:0x5c4632,horn:[0x211a14,9],pale:[0x8a7a62,.9],
    strokes:[[.30,1.05,0,0,.30,.14,WIDE,.6,0x7a5836,.6],[0,.45,0,0,.8,.12,WIDE,.5,0x33220f,.6],[0,.18,0,0,WIDE,.34,WIDE,.4,0x2a1b10,.8],
      [1.0,.765,0,-.62,.12,.085,WIDE,.35,0x8f6e4a,.75],[.84,.90,0,-.4,.12,.10,WIDE,.5,0x634429,.5],[1.105,.722,0,-.4,.03,.035,.036,.18,0x120f0e,2]]},
  wolf:{colour:0x74675a,tip:0xa99b88,ticks:.45,streak:.6,wave:[9,.014],iris:0xc08a28,pupil:[.30,.30,.80],inner:0xb3a18c,horn:[0x1a1512,9],pale:[0x6b5a48,0],
    strokes:[[-.02,.80,0,0,.48,.085,.085,.5,0x2c2723,.8],[.34,.80,0,.55,.20,.06,.06,.5,0x37302a,.6],[0,.47,0,0,.45,.055,WIDE,.45,0xb9ab98,.8],[.42,.60,0,.9,.15,.09,.07,.45,0xb3a48f,.7],
      [0,.18,0,0,WIDE,.24,WIDE,.4,0xa08a70,.8],[-.36,.52,.11,0,.09,.14,.05,.6,0x9a836a,.45],[.76,.715,.03,-.3,.115,.028,.05,.35,0xe0d7c8,.95],[.655,.77,.075,-.3,.055,.035,.04,.45,0xd2c6b3,.8],
      [.78,.755,0,-.3,.10,.016,.016,.5,0x4f4236,.6],[.70,.845,.035,-.3,.022,.016,.018,.4,0xc4b6a0,.7],[.545,.98,.085,0,.05,.055,.035,.4,0x6a5442,.7],[-.585,.24,0,.3,.05,.07,.07,.4,0x1f1a17,.9],
      [.868,.715,0,-.2,.016,.02,.022,.18,0x0b0a0a,2]]}
}
export function coatTable(){
  const out=new Float32Array(NAMES.length*COAT_TEXELS*4)
  NAMES.forEach((name,k)=>{
    const c=COATS[name],put=(i,v)=>out.set(v,(k*COAT_TEXELS+i)*4),n=c.strokes.length
    if(n>STROKES)throw Error(name+' has too many strokes')
    put(0,[...linear(c.colour),c.ticks]);put(1,[...linear(c.tip),c.streak]);put(2,[n,...c.wave,0])
    c.strokes.forEach(([f,y,x,turn,long,high,wide,soft,colour,amount],i)=>{
      put(3+i*3,[x,y,-f,turn]);put(4+i*3,[wide,high,long,soft]);put(5+i*3,[...linear(colour),amount])
    })
    const at=2+STROKES*3
    put(at+1,[...linear(c.iris),1]);put(at+2,[...c.pupil,AHEAD[name]??.26]);put(at+3,[...linear(c.inner),1])
    put(at+4,[...linear(c.horn[0]),name==='stag'?1.62:c.tusk??c.horn[1]]);put(at+5,[...linear(c.pale[0]),c.pale[1]])
  })
  return out
}
// Length of the hair on every bone, in metres, and the way that it lies.
const HAIR={
  hind:{trunk:.017,neck:.02,head:.007,legs:.006,tail:.03},stag:{trunk:.02,neck:.06,head:.009,legs:.007,tail:.03},
  roe:{trunk:.017,neck:.016,head:.006,legs:.005,tail:.012},boar:{trunk:.05,neck:.05,head:.022,legs:.012,tail:.03},
  fox:{trunk:.03,neck:.032,head:.008,legs:.007,tail:.045},hare:{trunk:.016,neck:.014,head:.006,legs:.007,tail:.02},
  bear:{trunk:.06,neck:.06,head:.02,legs:.035,tail:.03},wolf:{trunk:.042,neck:.055,head:.013,legs:.012,tail:.05}
}
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(a=>a/l)}
const child={bladeL:'armL',armL:'foreL',foreL:'cannonL',cannonL:'hoofL',thighL:'shankL',shankL:'metaL',metaL:'footL',
  bladeR:'armR',armR:'foreR',foreR:'cannonR',cannonR:'hoofR',thighR:'shankR',shankR:'metaR',metaR:'footR',tail:'brush'}
export function restTable(){
  const wide=BONES.length*2,out=new Float32Array(NAMES.length*wide*4)
  NAMES.forEach((name,k)=>{
    const joints=restJoints(name),hair=HAIR[name],j=KINDS[name].joints
    const between=(a,b)=>unit([0,j[b][1]-j[a][1],-(j[b][0]-j[a][0])])
    const lay=bone=>{
      if(child[bone])return unit(joints[BONE[child[bone]]].map((v,i)=>v-joints[BONE[bone]][i]))
      if(bone==='head'||bone==='jaw')return between('nose','head')
      if(bone==='nape')return between('head','neck')
      if(bone==='neck')return unit([0,-.75,.65])
      if(bone.startsWith('ear')){const s=bone==='earL'?-1:1,[f,y,x]=j.ear,[g,z,u]=j.earTip;return unit([(u-x)*s,z-y,f-g])}
      if(bone==='brush')return between('brush','tailTip')
      if(bone.startsWith('hoof')||bone.startsWith('foot'))return [0,-1,0]
      return unit([0,-.28,.96])
    }
    BONES.forEach((bone,i)=>{
      const long=i<=BONE.chest?hair.trunk:i<=BONE.nape?hair.neck:bone.startsWith('ear')?hair.head*.45:i<=BONE.jaw?hair.head:bone==='tail'||bone==='brush'?hair.tail:
        /^(blade|arm|thigh)/.test(bone)?hair.trunk*.8:/^(shank)/.test(bone)?(hair.trunk+hair.legs)*.45:hair.legs
      out.set([...joints[i],long],(k*wide+i*2)*4)
      out.set([...lay(bone),0],(k*wide+i*2+1)*4)
    })
  })
  return out
}
