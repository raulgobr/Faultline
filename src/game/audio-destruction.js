import {limit,random} from './audio-space.js'

// What breaking things sound like. A recipe layers prepared recordings and
// scales them with the size, mass and speed that the simulation reports.
//   gate     seconds before the same kind may repeat, unless it is louder
//   loud     level at one metre, used to choose which events are heard
//   sources  how many layers it may need
//   most     voices of this kind at one time, 3 unless it says otherwise
//   fade     time constant of its decay, used to find the weakest voice
//   deep     carries low layers that stay audible across the city
//   radius   size of the source in metres, 0 for a point
//   exposed  a whole structure sounds, so its own walls do not hide it
//   send     share that excites the street
//   family   events that describe the same contact, of which one is heard
//   grind    kilojoules that feed the collapse when it is not heard itself
//   feed     kilojoules that feed it in any case
//   favour   how far and how long the world steps back for it, see audio-mix.js
//   near     says at which size it counts as a sound beside the ear
//   prompt   whoever sends it has waited until its sound has arrived

// A meteor's crater radius is twice that of a rocket. The pressure pulse of
// a larger charge lasts longer, so it sounds deeper and not only louder.
const ROCKET=9.65
// Kinetic energy at contact, in kilojoules, from tonnes and metres a second.
const energy=o=>.5*(o?.materialMass||o?.mass||0)*(o?.contactSpeed||o?.speed||o?.velocity?.length?.()||0)**2
// The same for a crushed storey, from cubic metres of concrete.
const crushing=o=>.5*2.4*(o?.volume||110)*(o?.speed||8)**2
export const heft=kj=>limit((kj/190000)**.25,0,1.15)
const scale=(size,power)=>limit((size/ROCKET)**power,.62,1.5)

// Concrete on concrete. `mass` runs from 0 to 1.15, see heft().
function crash(s,level,mass){
  const rate=limit(1.24-.022*s.size-.18*mass,.55,1.15)
  s.take('slam',{level,rate})
  s.take('thump',{level:.24+.014*s.size+.65*mass,rate:rate*.86,deep:true})
  if(s.size>9.5||mass>.3)s.take('debris',{level:.24+.5*mass,rate:.92,at:.07})
  if(mass>.4)s.take('roll',{level:.5*mass,rate:.8,deep:true,at:.1})
}

export const destruction={
  blast:{gate:.05,sources:5,most:5,fade:.9,weight:1.4,deep:true,send:.5,radius:size=>size*.4,loud:size=>1.2*scale(size,.5),
    play(s){
      const big=scale(s.size,.5),slow=limit((s.size/ROCKET)**-.42,.66,1.24)
      s.take('thump',{level:1.05*big,rate:slow,deep:true})
      s.take('fireball',{level:1.35*big,rate:slow})
      if(s.distance<240)s.take('crack',{level:1.2,rate:slow*random(.94,1.12)})
      s.take('roll',{level:(.18+.3*s.built)*big,rate:slow,deep:true,at:.05})
      if(s.distance<150)s.take('debris',{level:.42*big,rate:Math.sqrt(slow),at:random(.1,.34)})
    }},
  // The columns let go. The fall and the crash that follow come from the
  // moving mass itself, in audio-collapse.js.
  collapse:{gate:.12,sources:5,fade:1.2,weight:1.7,deep:true,exposed:true,send:.55,radius:size=>size,loud:()=>1.2,
    play(s){
      const mass=s.obj?.materialMass||2000*(s.size/14)**3,big=limit((mass/1800)**.25,.55,1.35)
      s.take('rupture',{level:1.2*big,rate:limit(big**-.8,.72,1.4)})
      s.take('groan',{level:.62*big,rate:.74/big,at:random(0,.12)})
      s.take('thump',{level:.62*big,rate:.8/big,deep:true,at:random(.05,.2)})
      s.take('roll',{level:.3*big,rate:.85/big,deep:true,at:.16})
      s.take('debris',{level:.34*big,rate:.8,at:.3})
    }},
  // Pebbles tick and storeys boom. A scrape reports the size of the scrape
  // and not of the building that is sliding.
  impact:{gate:.075,sources:4,most:6,fade:.42,weight:1.2,deep:true,exposed:true,send:.4,radius:size=>size<9.5?0:size*.8,
    loud:(size,obj)=>size<5.5?.08+.075*size:limit(.42+.03*size,0,1)+(size>9.5?.9*heft(energy(obj)):0),
    grind:size=>(size/.24)**2,
    play(s){
      const {size}=s
      if(size<5.5){
        s.take('knock',{level:.26+.13*size,rate:limit(1.55-.17*size,.68,1.4)})
        if(size>2.4)s.take('slam',{level:.085*size-.12,rate:1.5-.09*size})
        return
      }
      const mass=size>9.5?heft(energy(s.obj)):0
      crash(s,limit(.5+.022*size,0,.95)+1.1*mass,mass)
    }},
  // A free piece reports its exact mass and speed, next to a plain impact.
  chunkHit:{gate:.075,sources:4,most:6,fade:.42,weight:1.2,deep:true,exposed:true,send:.4,family:'impact',
    radius:size=>size<9.5?0:size*.8,loud:(size,obj)=>.2+.02*size+.9*heft(energy(obj)),feed:obj=>.5*energy(obj),
    play(s){
      const mass=heft(energy(s.obj))
      crash(s,.25+.022*s.size+1.1*mass,mass)
    }},
  // One storey after another gives way under the block above. The simulation
  // sets the pace, so a slow start turns into a drum roll near the ground.
  crushFront:{gate:.07,sources:4,most:5,fade:.5,weight:1.25,deep:true,exposed:true,send:.5,radius:size=>size,
    loud:(size,obj)=>.3+.9*heft(crushing(obj)),feed:obj=>.5*crushing(obj),
    play(s){
      const mass=heft(crushing(s.obj)),level=.3+mass,rate=limit(1.18-.34*mass,.72,1.15)
      s.take('slam',{level,rate})
      s.take('thump',{level:.2+.6*mass,rate:rate*.86,deep:true})
      s.take('crumple',{level:.45*level,rate:rate*.7,at:random(.01,.05)})
      s.take('debris',{level:.18+.4*mass,rate:.95,at:.06})
    }},
  // The closing floors drive their air out through the windows. The glass
  // follows as a shatter of its own.
  facadeBurst:{gate:.07,sources:2,most:3,fade:.16,exposed:true,send:.4,radius:size=>size*.5,loud:size=>limit(.16+.016*size,.16,.5),
    play(s){
      const power=limit(.16+.016*s.size,.16,.5)
      s.sweep('air',1500,240,power,.34,0,.014)
      s.take('thump',{level:.7*power,rate:1.7})
    }},
  // Half the mass times the square of the speed, for one slab.
  slabLand:{gate:.085,sources:2,fade:.32,deep:true,exposed:true,send:.35,loud:kj=>.62*limit(Math.cbrt(kj/1750),.17,1.45),
    play(s){
      const weight=limit(Math.cbrt(s.size/1750),.17,1.45)
      s.take(weight<.4?'knock':'slam',{level:.62*weight,rate:1.3-.34*weight})
      if(weight>.7)s.take('thump',{level:.36*weight,rate:1.2-.24*weight,deep:true})
    }},
  // Steel under load, just before or while it gives way.
  creak:{gate:.34,sources:2,fade:.9,exposed:true,deep:true,send:.5,loud:size=>.2+.055*size,
    play(s){
      const size=Math.min(s.size,10)
      s.take('groan',{level:.24+.06*size,rate:1.34-.068*size})
      if(size>5.5)s.take('rupture',{level:.05*size-.14,rate:1.25-.04*size,at:random(.1,.6)})
    }},
  crumple:{gate:.1,sources:3,fade:.3,deep:true,send:.3,loud:size=>limit(.24+.11*size,0,.95),
    play(s){
      const {size}=s,power=limit(.24+.11*size,0,.95)
      s.take('crumple',{level:power,rate:limit(1.3-.085*size,.68,1.25)})
      if(size>1.5)s.take('shards',{level:.3*power,rate:1.1,at:random(.02,.07)})
      if(size>2.6)s.take('thump',{level:.5*power,rate:1.3-.05*size,deep:true})
    }},
  // `obj` holds the share of glass in the panels that broke.
  shatter:{gate:.1,sources:2,fade:.35,send:.22,loud:(size,mix)=>limit(size/10,.35,1.2)*(.2+.36*(mix?.glazing??1)),
    play(s){
      const power=limit(s.size/10,.35,1.2),glass=s.obj?.glazing??1
      s.take('shards',{level:.62*power*glass,rate:limit(1.18-.022*s.size,.82,1.16)})
      if(glass<.6)s.take('debris',{level:.34*power*(1-glass),rate:1.18})
    }},
  // A stay cable parts and whips past.
  snap:{gate:.085,sources:4,fade:.2,send:.45,loud:()=>.5,play(s){
    const bend=random(.85,1.12)
    s.take('crack',{level:.42,rate:1.25})
    s.sweep('air',5200,990,.26,.115)
    s.sweep('triangle',643*bend,98*bend,.143,.33)
    s.sweep('sine',282*bend,133*bend,.09,.7,.014,.006)
  }},
  splash:{gate:.13,sources:5,fade:.4,deep:true,loud:size=>.44*limit(Math.sqrt(size/9),.17,1.3),play(s){
    const weight=limit(Math.sqrt(s.size/9),.17,1.3)
    s.sweep('air',1630,310,.5*weight,.3+.44*weight,0,.011)
    s.sweep('air',4670,797,.42*weight,.54+weight*.97,.047,.124)
    if(s.size<2.2)return
    s.take('thump',{level:.4*weight,rate:1.25-.35*weight,deep:true})
    s.sweep('air',681,2380,.29*weight,.9,.42,.18)
  }},
  // Loose pieces that the renderer bounces along the ground.
  tinkle:{gate:.15,sources:1,most:2,fade:.15,send:.12,loud:size=>.1*limit(size/10,.4,1.55),play(s){
    s.take('shards',{level:.26*limit(s.size/10,.4,1.55),rate:1.3})
  }},
  clack:{gate:.13,sources:1,most:2,fade:.1,send:.12,loud:size=>.16*limit(size/10,.4,1.55),play(s){
    s.take('knock',{level:.5*limit(s.size/10,.4,1.55),rate:random(1.15,1.5)})
  }},
  fire:{gate:.28,sources:2,fade:.7,send:.15,loud:()=>.24,play(s){
    s.sweep('air',920,244,.26,2.24,0,.08)
    s.sweep('bass',0,0,.2,2.05,.11,.08)
  }}
}
