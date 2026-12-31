// What somebody does in a district on the shores shows in their clothes. A
// trade changes colours that the wardrobe has already drawn and adds what
// belongs to the work. It draws nothing itself, so everybody else stays as they
// are. Everybody is an adult.
const WORK=[0x2f4560,0x4b5560,0x5f553c,0x8a4a2a,0x394a3e],WORK_LEGS=[0x26313f,0x3a3d40,0x4a4436]
const LIGHT=[0xd9d2c0,0x7fa3b8,0xc98a6a,0xe0ddd6,0x8fae8a,0xc9b45c,0xb86a6a],SHORTS=[0x8a7d66,0x54616f,0x6b705c,0x3f4a57]
const OLIVE=0x5d6047,FATIGUES=0x62644a,SPORT=0x8b8f92
const HELMETS=[0xe0b83a,0xd8d6cf,0xd0672c,0x3f6fa0],SAFETY=[0xc6d63a,0xe0772c]
const BOOT=0x33291f,BAGS=[0x2b3442,0x5a4a3a,0x3d4a40,0x6a3a3a]
// Another whole number from the size that somebody was given.
const nth=(style,list,k=1)=>list[Math.floor(style.size*7919*k*31)%list.length]

const dress={
  worker(style){
    style.suit=style.short=false
    style.bag=0
    style.coat=nth(style,WORK)
    style.pants=nth(style,WORK_LEGS,3)
    style.shoe=BOOT
  },
  traveller(style){
    style.bag||=nth(style,BAGS,5)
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
  }
}
export function dressFor(style){
  dress[style.trade]?.(style)
  return style
}
// What nobody wears at work, for the choice among the bodies of the renderer.
export const unfit=(style,clothes)=>(style.trade==='worker'||style.trade==='soldier')&&(clothes==='dress'||clothes==='coat')

// The rest of the look, see crowd-outfit.js. `roll` is the dice of that person.
export const trades={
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
  visitor(style,look,roll){
    if(look.hat==='helmet'){look.hat=null;look.vest=0}
    if(!look.woman&&roll(10)<4||look.woman&&look.hair==='hairTied'&&roll(10)<4){
      look.hat='cap'
      look.hatColor=nth(style,LIGHT,7)
    }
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
  }
}
