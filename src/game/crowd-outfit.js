import {trades} from './crowd-trades.js'

// What a person wears and how they are built, beyond the colours drawn by the
// simulation. Everything here follows from the numbers already in the style,
// so the same person looks the same behind a window, in a car and on foot.
const SHIRTS=[0xd9dadb,0xc3cedb,0xb9bcc0,0x2b2d33,0xd8cfc0,0x8f9fb2]
const TIES=[0x5a2a30,0x27364f,0x3d4540,0x1f2126]
const SKIRTS=[0x2e3440,0x574238,0x3c4a44,0x7b6a58,0x5e3038,0x26262b]
const HIVIS=0xc6d63a, HAT=[0xd9b43a,0xd8d6cf,0xc8642c]

function dice(style){
  let h=Math.imul(style.size*0x7fffff|0,0x2545f491)^Math.imul(style.width*0x7fffff|0,0x1b873593)
  return n=>{
    h=Math.imul(h^h>>>15,0x2c1b3c6d)
    h=Math.imul(h^h>>>13,0x297a2d39)
    h^=h>>>16
    return (h>>>0)%n
  }
}
function hairstyle(woman,roll){
  const k=roll(100)
  if(woman)return k<34?'hairLong':k<60?'hairBob':k<86?'hairTied':'hairCurls'
  return k<48?'hairCrop':k<78?'hairParted':k<89?'hairCurls':null
}
function civilian(style,look,roll){
  const woman=look.woman=!!style.long||roll(100)<26
  look.hair=hairstyle(woman,roll)
  look.waist=(woman?.93:1)+(roll(7)-2)*.018
  look.limbs=(woman?.9:.98)+roll(5)*.015
  const k=roll(100)
  look.torso=style.suit?'jacket':style.short?woman?'blouse':'tee':
    woman?k<48?'blouse':k<64?'hoodie':'jacket':k<34?'tee':k<64?'hoodie':'jacket'
  const legs=roll(100)
  if(style.short&&legs<34)look.bareShins=true
  else if(woman&&!style.suit&&legs<38){
    look.bareShins=true
    look.drape=legs<15&&look.torso==='blouse'?'coat':'skirt'
    look.skirt=SKIRTS[roll(SKIRTS.length)]
  }else if(look.torso==='jacket'&&!style.suit&&legs<74)look.drape='coat'
  if(look.torso==='jacket'){
    look.shirt=SHIRTS[roll(SHIRTS.length)]
    if(style.suit&&!woman&&roll(3))look.tie=TIES[roll(TIES.length)]
  }
  look.satchel=!!style.bag&&roll(5)<2
  const hat=roll(100)
  if(hat<9&&!woman&&!style.suit){look.hat='cap';look.hatColor=roll(2)?0x2b3442:0x6b655a}
  else if(hat>93&&!style.suit&&!look.drape){
    look.hat='helmet'
    look.hatColor=HAT[roll(HAT.length)]
    look.vest=HIVIS
    look.torso='tee'
    look.bareShins=false
    look.shirt=look.tie=0
  }
}
// What a smooth body wears over its clothes, as bits for the shader. See
// src/render/materials/people-gear.js.
export const KIT={BELT:1,TAPE:2,GLOVES:4,BLUE:8,CAMO:16,WAISTCOAT:32,HAT:64}
const kitOf=({civilian,vest,belt,stripes,gloves,camo})=>(civilian&&vest?KIT.WAISTCOAT:0)|
  (belt?KIT.BELT:0)|(stripes?KIT.TAPE:0)|(gloves?KIT.GLOVES:0)|(gloves==='blue'?KIT.BLUE:0)|(camo?KIT.CAMO:0)
// `tool` is what they hold, see crowd-weapons.js, and `grip` its colour.
const uniforms={
  patrol:{tool:'pistol',grip:0x1c1e21,torso:'tee',vest:0x1b2028,hat:'cap',hatColor:0x182230,badge:0xccaf6c,belt:true,holster:true},
  apc:{tool:'rifle',grip:0x1d1f21,torso:'tee',vest:0x4d5136,hat:'combat',hatColor:0x565b3f,badge:0xb9c08a,belt:true,pouches:true,pack:0x4a4d35,gloves:'dark',camo:true},
  engine:{tool:'branch',torso:'jacket',hat:'helmet',hatColor:0xd8a92c,stripes:0xdee998,belt:true,tank:0xa9afb4,gloves:'dark'},
  truck:{tool:'rifle',grip:0x5a5138,torso:'tee',vest:0x55583c,hat:'combat',hatColor:0x5c6043,belt:true,pouches:true,pack:0x4c4e36,gloves:'dark',camo:true},
  ambulance:{torso:'jacket',stripes:0xe6ecd2,belt:true,gloves:'blue'}
}
export function outfit(style,role){
  return style.outfit??=choose(style,role)
}
function choose(style,role){
  // One shape for every look keeps the drawing code on its fast path.
  const look={civilian:role==='civilian',woman:false,torso:'tee',hair:'hairCrop',waist:1,limbs:1,bareShins:false,drape:null,skirt:0,
    shirt:0,tie:0,satchel:false,hat:null,hatColor:0,vest:0,badge:0,belt:false,pouches:false,pack:0,stripes:0,tank:0,holster:false,gloves:null,camo:false,kit:0,tool:null,grip:0,turn:0,seed:0,
    // The smooth body that the renderer's library gave to this person, and the
    // tone of skin that goes with that face.
    library:null,body:0,complexion:style.skin}
  const roll=dice(style)
  if(look.civilian){
    civilian(style,look,roll)
    trades[style.trade]?.(style,look,roll)
  }else Object.assign(look,uniforms[role])
  look.kit=kitOf(look)
  look.farHair=look.hair?look.hair==='hairLong'||look.hair==='hairBob'?'midHairLong':'midHair':null
  look.turn=(roll(200)-100)/100
  look.seed=roll(628)/100
  if(look.tool==='pistol'&&!roll(3))look.tool='shotgun'
  return look
}
