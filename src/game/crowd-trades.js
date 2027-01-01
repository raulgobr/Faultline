import {HAUL} from './crowd-haul.js'

// What somebody does in a district on the shores shows in their clothes. A
// trade changes colours that the wardrobe has already drawn and adds what
// belongs to the work. It draws nothing itself, so everybody else stays as they
// are. Everybody is an adult.
const WORK=[0x2f4560,0x4b5560,0x5f553c,0x8a4a2a,0x394a3e],WORK_LEGS=[0x26313f,0x3a3d40,0x4a4436]
const LIGHT=[0xd9d2c0,0x7fa3b8,0xc98a6a,0xe0ddd6,0x8fae8a,0xc9b45c,0xb86a6a],SHORTS=[0x8a7d66,0x54616f,0x6b705c,0x3f4a57]
const OLIVE=0x5d6047,FATIGUES=0x62644a,SPORT=0x8b8f92
const HELMETS=[0xe0b83a,0xd8d6cf,0xd0672c,0x3f6fa0],SAFETY=[0xc6d63a,0xe0772c]
const APRON=[0x1f2a3a,0x27303a,0x2f3336,0x223246]
const BOOT=0x33291f,BAGS=[0x2b3442,0x5a4a3a,0x3d4a40,0x6a3a3a]
// The town of offices in the east.
const SUITS=[0x1f242e,0x2a3345,0x3a3d42,0x4a4038,0x20262a],CITY=[0x23272f,0xa98458,0x39434f,0x6b6f76,0x6f2b2a,0xcfc6b6,0x4b5a48]
const CITY_LEGS=[0x1f2329,0x2d3646,0x3c3a38,0x57524c]
// The mountains: loud jackets on the slopes, wool and loden in the village.
const SKI=[0xd8342b,0x1f6fc2,0xf0b21e,0x2e9a58,0xe4e6ea,0xdc6a26,0x6b3fa0,0x18a0b0,0x1b1e24],SKI_LEGS=[0x15181d,0x2a2f3a,0xc9ccd0,0x20324c]
const SKI_HATS=[0xe8eaec,0x1b1e24,0xc8322a,0x1f6fc2,0xe0b02a],SKI_BOOTS=[0x24272c,0xcfd2d4]
const WARM=[0x5a4636,0xcabfae,0x2f3b4b,0x7d2f34,0x43503f,0x26282c,0x8a6a45],LODEN=[0x4a5a3c,0x6a4a34,0x3c4a5a,0x7a6a54,0x5a2f2a]
// The woods, the farms and the paths between them.
const CHECKS=[0xa8322a,0x8a2a24,0x2f4a34,0xb5502c,0x2f3f5a],LOGGER=[0x3a3f36,0x2f3438,0x4a4436],FELLER=[0xe0601c,0xe0902c]
const CAMP=[0xb5502c,0x3f6a4a,0x2f5a7a,0xc09a3a,0x7a3a3a,0x6b705c],DENIM=[0x2f4560,0x3f5878,0x4a4a3a,0x5f553c]
const FARM=[0x4f6a8a,0x6a7a4a,0x8a4a3a,0xb9a77c,0x3f5a48,0xa8322a],STRAW=[0xcdb478,0x3f5a3a,0x7a5a3a],RUBBER=0x2f3d2c
const TRAIL=[0xd0562a,0x2f7a6a,0xc7a02c,0x7a2f52,0x2f5a8a],TRAIL_LEGS=[0x5a5546,0x3f453c,0x2f3338]
const PACKS=[0x26486a,0x8a2f26,0x3a4a34,0xb06a22,0x2b2d33],CASES=[0x23394d,0x7c2f28,0x2f5c46,0x1d1e20,0x8a6b3f,0x57606a,0xa8562c,0x4a2f52]
// Another whole number from the size that somebody was given.
const nth=(style,list,k=1)=>list[Math.floor(style.size*7919*k*31)%list.length]
// A share from 0 to 1 that belongs to somebody, another one for every k.
const share=(style,k)=>style.width*9973*k%1

// No thin shirt, no shorts and no light shoes.
function warm(style,coats,legs,shoe=BOOT){
  style.suit=style.short=false
  style.coat=nth(style,coats)
  style.pants=nth(style,legs,3)
  style.shoe=shoe
}
const dress={
  worker(style){
    style.suit=style.short=false
    style.bag=0
    style.coat=nth(style,WORK)
    style.pants=nth(style,WORK_LEGS,3)
    style.shoe=BOOT
  },
  // On the way: a rolling case, a trolley full of them, or only a backpack.
  traveller(style){
    const k=share(style,7)
    style.bag||=nth(style,BAGS,5)
    if(k<.5)style.haul=HAUL.CASE
    else if(k<.66)style.haul=HAUL.CART
    style.tint=nth(style,CASES,11)
  },
  // Whoever flies the planes and looks after the passengers.
  aircrew(style){
    style.suit=true
    style.short=false
    style.coat=style.pants=0x1b2a44
    style.shoe=0x1c1d20
    style.bag=0
    style.haul=HAUL.CASE
    style.tint=0x17191d
  },
  visitor(style){
    if(style.suit)style.shoe=0xb6b4ae
    style.suit=false
    style.short=Math.floor(style.size*9973)%10<7
    style.coat=nth(style,LIGHT)
    if(style.short)style.pants=nth(style,SHORTS,3)
    if(Math.floor(style.width*9973)%5>1)style.bag=0
  },
  soldier(style){
    // One in four is out for a run, the others wear fatigues.
    const sport=Math.floor(style.size*9973)%4===0
    style.suit=style.long=false
    style.short=true
    style.bag=0
    style.coat=sport?SPORT:OLIVE
    style.pants=sport?0x2c3138:FATIGUES
    style.shoe=sport?0xb6b4ae:BOOT
  },
  city(style){
    style.short=false
    style.suit=share(style,3)<.46
    style.coat=nth(style,style.suit?SUITS:CITY)
    style.pants=style.suit?style.coat:nth(style,CITY_LEGS,3)
    style.shoe=share(style,5)<.7?0x1f2023:0x4a3123
    if(style.suit){
      style.bag=0
      if(share(style,9)<.55)style.haul=HAUL.BRIEF
      style.tint=share(style,11)<.5?0x3a2a1e:0x17181b
    }else if(!style.bag&&share(style,9)<.3){
      style.haul=HAUL.SHOPPING
      style.tint=nth(style,LIGHT,11)
    }
  },
  shopper(style){
    style.short=false
    if(style.suit||share(style,9)>.55)return
    style.bag=0
    style.haul=HAUL.SHOPPING
    style.tint=nth(style,LIGHT,11)
  },
  skier(style){
    warm(style,SKI,SKI_LEGS,nth(style,SKI_BOOTS,5))
    style.bag=0
    if(share(style,7)<.6)style.haul=HAUL.SKIS
    style.tint=nth(style,SKI,13)
  },
  guest(style){
    warm(style,WARM,CITY_LEGS,0x4a3123)
    if(share(style,7)<.2){
      style.haul=HAUL.CASE
      style.tint=nth(style,CASES,11)
    }
  },
  villager(style){warm(style,LODEN,LOGGER)},
  timber(style){
    warm(style,CHECKS,LOGGER)
    style.bag=0
  },
  camper(style){
    style.suit=false
    style.coat=nth(style,CAMP)
    style.pants=nth(style,style.short?SHORTS:TRAIL_LEGS,3)
    style.shoe=BOOT
    style.bag=share(style,7)<.6?nth(style,PACKS,5):0
  },
  farmer(style){
    style.suit=false
    style.bag=0
    style.coat=nth(style,FARM)
    style.pants=nth(style,DENIM,3)
    style.shoe=share(style,5)<.5?RUBBER:BOOT
  },
  hiker(style){
    warm(style,TRAIL,TRAIL_LEGS,0x4a3423)
    style.bag=nth(style,PACKS,5)
  },
  ranger(style){
    warm(style,[0x6b6a45],[0x3f4230])
    style.bag=0
  }
}
export function dressFor(style){
  dress[style.trade]?.(style)
  return style
}
// The ground crew of the airport, see ramp-crew.js: ear defenders and a vest.
dress.apron=style=>{
  dress.worker(style)
  style.coat=nth(style,APRON)
  style.pants=nth(style,APRON,5)
}
// The two of a repair van, see repairs-crew.js: all in orange, so that they stand out.
dress.works=style=>{
  dress.worker(style)
  style.coat=WORK[0]
  style.pants=WORK_LEGS[0]
}
// What nobody wears at work, for the choice among the bodies of the renderer.
const TOUGH={worker:true,works:true,apron:true,soldier:true,timber:true,farmer:true,ranger:true,hiker:true,skier:true,camper:true}
// Nobody goes bare-legged in the snow.
const COLD={skier:true,guest:true,villager:true},BARE={athlete:true,teacher:true}
export const unfit=(style,clothes,name)=>TOUGH[style.trade]===true&&(clothes==='dress'||clothes==='coat')||COLD[style.trade]===true&&BARE[name]===true

function bare(look){
  look.vest=look.shirt=look.tie=look.skirt=0
  look.drape=look.hat=null
  look.bareShins=false
}
function capped(look,colour){
  look.hat='cap'
  look.hatColor=colour
}
// The rest of the look, see crowd-outfit.js. `roll` is the dice of that person.
export const trades={
  apron(style,look,roll){
    trades.worker(style,look,roll)
    look.hat=roll(7)?'muffs':'cap'
    look.hatColor=roll(2)?0x1b1d20:0xc9541f
    look.gloves='dark'
  },
  works(style,look,roll){
    trades.worker(style,look,roll)
    look.hatColor=HELMETS[1]
    look.vest=SAFETY[1]
    look.gloves='dark'
  },
  worker(style,look,roll){
    look.hat='helmet'
    look.hatColor=HELMETS[roll(HELMETS.length)]
    look.vest=SAFETY[roll(5)<4?0:1]
    look.torso='tee'
    look.drape=null
    look.shirt=look.tie=look.skirt=0
    look.bareShins=look.satchel=false
  },
  traveller(style,look,roll){
    look.satchel=!!style.suit||roll(5)<2
    look.vest=0
    if(look.hat==='helmet')look.hat=null
  },
  aircrew(style,look,roll){
    look.vest=0
    look.drape=look.hat=null
    look.bareShins=false
    look.torso='jacket'
    look.shirt=0xe4e6e8
    look.tie=look.woman?0:0x1b2a44
    if(roll(2))capped(look,0x16223a)
  },
  visitor(style,look,roll){
    if(look.hat==='helmet'){look.hat=null;look.vest=0}
    if(!look.woman&&roll(10)<4||look.woman&&look.hair==='hairTied'&&roll(10)<4)capped(look,nth(style,LIGHT,7))
  },
  soldier(style,look){
    const sport=style.coat===SPORT
    look.torso='tee'
    look.drape=null
    look.skirt=look.vest=look.shirt=look.tie=0
    look.bareShins=sport
    look.camo=!sport
    look.belt=!sport
    look.hat=sport?null:'cap'
    look.hatColor=OLIVE
    if(!look.woman)look.hair='hairCrop'
  },
  city(style,look,roll){
    look.hat=null
    look.vest=0
    if(style.suit)return
    look.torso='jacket'
    look.bareShins=false
    look.drape=roll(5)<3?'coat':null
  },
  shopper(style,look){if(look.hat==='helmet'){look.hat=null;look.vest=0}},
  skier(style,look){
    bare(look)
    look.torso='jacket'
    look.hat='combat'
    look.hatColor=nth(style,SKI_HATS,7)
  },
  guest(style,look,roll){
    bare(look)
    look.torso='jacket'
    look.drape=roll(5)<3?'coat':null
  },
  villager(style,look,roll){
    bare(look)
    look.torso=roll(3)?'jacket':'hoodie'
    if(roll(5)<2)capped(look,0x4a4036)
  },
  timber(style,look,roll){
    bare(look)
    look.torso='tee'
    look.hat='helmet'
    look.hatColor=FELLER[roll(FELLER.length)]
    if(roll(3)===0)look.vest=SAFETY[1]
  },
  camper(style,look,roll){
    const shins=look.bareShins&&!look.drape
    bare(look)
    look.bareShins=shins
    look.torso=roll(2)?'hoodie':'tee'
    if(roll(3)===0)capped(look,nth(style,CAMP,7))
  },
  farmer(style,look,roll){
    const shins=look.bareShins&&!look.drape&&roll(3)===0
    bare(look)
    look.bareShins=shins
    look.torso='tee'
    if(roll(10)<6)capped(look,nth(style,STRAW,7))
  },
  hiker(style,look,roll){
    bare(look)
    look.torso=roll(2)?'jacket':'hoodie'
    look.satchel=false
    if(roll(10)<5)capped(look,nth(style,TRAIL,7))
  },
  ranger(style,look){
    bare(look)
    look.torso='tee'
    look.belt=true
    capped(look,0x4a4a2c)
  }
}
