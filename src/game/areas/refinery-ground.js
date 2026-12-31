import {rot,part,ID,MAT as M} from '../common.js'
import {paint,QUARTER,box,can} from './refinery-parts.js'
import {rails} from './refinery-yard.js'

// The floor of the works: lanes, gravel, bunds around the tanks and the lines on
// the asphalt. Nothing here moves. LAND's yard lies at .235 m, so everything
// starts a little above it.
const ASPHALT=0x55575b,GRAVEL=0x928d82,OILY=0x5d564c,SLAB=0x9b968b,LINE=0xd8b04a,CHALK=0xd8d5cd
const flat=(kit,x0,x1,z0,z1,y,color,mat)=>kit.fixed(part((x0+x1)*.5,y,(z0+z1)*.5,x1-x0,.03,z1-z0,color,mat))
export const asphalt=(kit,x0,x1,z0,z1,y=.245)=>flat(kit,x0,x1,z0,z1,y,ASPHALT,M.ROAD)
export const gravel=(kit,x0,x1,z0,z1,y=.243)=>flat(kit,x0,x1,z0,z1,y,GRAVEL,M.ROOF)
export const slab=(kit,x0,x1,z0,z1,y=.247)=>flat(kit,x0,x1,z0,z1,y,SLAB,M.CONCRETE)
const line=(kit,x0,x1,z0,z1,color=LINE)=>kit.fixed(part((x0+x1)*.5,.268,(z0+z1)*.5,x1-x0,.012,z1-z0,color,M.MARK))
const hatch=(kit,x0,x1,z0,z1)=>{
  for(let x=x0;x<x1;x+=1.1)kit.fixed(part(x+.3,.268,(z0+z1)*.5,.32,.012,(z1-z0)*1.25,LINE,M.MARK,rot(0,.62)))
}

export function pavings(kit){
  // Gate and offices.
  gravel(kit,-771.9,-684.1,180.1,323.9)
  asphalt(kit,-737,-679.6,208.5,240);asphalt(kit,-740,-679.6,278,304);asphalt(kit,-747,-736,206,323.9);asphalt(kit,-700,-684.1,304,323.9)
  for(let x=-731.2;x<-695;x+=3.2)line(kit,x-.06,x+.06,222.4,229.2,CHALK)
  for(const s of [-1,1])for(const x of [-725,-713,-701])line(kit,x-5.4,x+5.4,291+s*5.4-.07,291+s*5.4+.07)
  hatch(kit,-739,-732,281,301)
  // Process units: concrete under everything that drips, gravel between.
  gravel(kit,-659.9,-516.1,180.1,323.9)
  asphalt(kit,-664.4,-511.6,258.5,264.5);asphalt(kit,-664.4,-511.6,214,218.5);asphalt(kit,-573.4,-569,186,323.9)
  slab(kit,-655,-573.5,221,237);slab(kit,-655,-598,194,210.5);slab(kit,-575,-540,274,306);slab(kit,-662,-611,299,314);slab(kit,-532,-520,276,316)
  for(const x of [-660,-576,-516])line(kit,x-.07,x+.07,258.7,264.3)
  line(kit,-659,-517,258.9,259.05);line(kit,-659,-517,263.95,264.1)
  // Gas works.
  gravel(kit,-771.9,-684.1,348.1,491.9)
  slab(kit,-767,-688,360,384);asphalt(kit,-771,-679.6,387,394.5);asphalt(kit,-722,-712.6,394.5,470);asphalt(kit,-722,-679.6,425.5,440)
  kit.fixed(...rails(-771,-685,475.8),...rails(-771,-685,482.2))
  for(const x of [-770.6,-685.4])for(const z of [475.8,482.2])kit.fixed(box(x,.9,z,.7,1.3,2.6,paint.red,M.CONCRETE))
  // Tank farm: lanes around the bunds.
  asphalt(kit,-659.9,-516.1,348.1,491.9,.241)
  asphalt(kit,-664.4,-659.9,391,394,.246);asphalt(kit,-516.1,-511.6,441,449,.246)
  // The quay in front of the jetties.
  for(const z of [252,445]){
    asphalt(kit,-496.4,-463.4,z-8,z+8)
    hatch(kit,-470,-464.5,z-7,z-4.4);hatch(kit,-470,-464.5,z+4.4,z+7)
  }
}

// A wall around one or more tanks holds back what they lose, and a ring of
// concrete carries each of them. Steps lead over the wall.
const HIGH=1.3,THICK=1.1
export function bund(kit,[x0,x1],[z0,z1],tanks){
  const x=(x0+x1)*.5,z=(z0+z1)*.5,y=.22+HIGH*.5,wall=(cx,cz,w,d)=>{
    const a=part(cx,y,cz,w,HIGH,d,paint.stone,M.CONCRETE)
    kit.solid?.(a)
    kit.fixed(a,part(cx,.22+HIGH+.03,cz,w+.12,.08,d+.12,paint.concrete,M.CONCRETE))
  }
  for(const s of [-1,1]){
    wall(x,s<0?z0+THICK*.5:z1-THICK*.5,x1-x0,THICK)
    wall(s<0?x0+THICK*.5:x1-THICK*.5,z,THICK,z1-z0-THICK*2)
    // Yellow edge, readable from the lanes and at night.
    kit.fixed(part(x,.22+HIGH-.1,s<0?z0-.01:z1+.01,x1-x0,.16,.02,paint.yellow,M.MARK))
    steps(kit,s<0?x0+THICK*.5:x1-THICK*.5,z+(x1-x0)*.36,ID,s)
    steps(kit,x+(z1-z0)*.36,s<0?z0+THICK*.5:z1-THICK*.5,rot(0,QUARTER),s)
  }
  kit.fixed(part(x,.262,z,x1-x0-THICK*2,.03,z1-z0-THICK*2,OILY,M.ROOF))
  for(const [cx,cz,d] of tanks)kit.fixed(can(cx,.3,cz,d+2.2,.12,paint.concrete,M.CONCRETE),can(cx,.33,cz,d+.8,.1,paint.stone,M.CONCRETE))
}
function steps(kit,x,z,q){
  const cross=Math.abs(q.y)>.1
  for(const s of [-1,1]){
    const place=(o,h,deep)=>{
      const a=part(cross?x:x+s*o,.22+h*.5,cross?z+s*o:z,cross?1.6:deep,h,cross?deep:1.6,paint.concrete,M.CONCRETE)
      kit.solid?.(a)
      kit.fixed(a)
    }
    place(.55+.5,.86,1);place(.55+1.4,.43,.9)
  }
}
