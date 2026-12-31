import {ID,MAT as M,TAU,part,placed,rot,vec} from '../common.js'
import {model} from './east-models.js'
import {bare,cornice,doors,trimming,windows} from './oldtown-houses.js'

// The two halls of the quarter that people come for: the theatre with its
// marquee and the courthouse with its columns.
const quarter=TAU/4,dark=0x2a1a1c,stone=0xcfc4ae,warm=0xffd08a

// ---- theatre, front on side 0 ----
const bills=[null,'TONIGHT','PALACE','LATE SHOW',null]
function marquee(kit,out,i){
  const red=0x8c1f2b
  out.push(part(0,3.62,1.75,5.2,.86,3.3,red,M.METAL),trimming(part(0,4.12,1.75,5.22,.14,3.44,0xd2a13c,M.METAL)),
    trimming(part(0,3.62,3.425,5,.7,.05,0xffefcf,M.GLOW)),trimming(part(0,3.16,1.75,4.9,.05,3,0x6b4a2a)))
  if(bills[i])out.push(kit.sign(bills[i],0,3.62,3.47,Math.min(4.3,.5*bills[i].length),.46,0x3a0f14))
  for(let k=0;k<6;k++)for(const z of [.9,2,3.1])out.push(trimming(part((k-2.5)*.84,3.1,z,.13,.09,.13,warm,M.GLOW,ID,'ball')))
}
// The upright sign of the house, one length per storey.
function blade(kit,out,f,levels){
  const red=0x8c1f2b
  out.push(part(0,2,1.35,.42,4,1.9,red,M.METAL))
  for(const s of [-1,1]){
    for(const z of [.48,2.22])out.push(trimming(part(s*.225,2,z,.04,4,.09,warm,M.GLOW)))
    if(f===levels-1)out.push(kit.sign('PALACE',s*.23,2,1.35,3.3,.86,0xffefcf,rot(0,s*quarter).multiply(rot(0,0,quarter))))
    else out.push(trimming(part(s*.17,2,1.35,1.1,.14,1.1,0xd2a13c,M.GLOW,rot(0,0,quarter),'drum')))
  }
}
export function dressTheatre(kit,b,party=[]){
  const color=0xd8a08c,trim=0xf0e2cc
  for(const {f,side,i,across,mount} of bare(b,{name:'PALACE',use:'theatre',color,trim,fronts:[0,2],party})){
    if(party.includes(side))continue
    const out=[],house={color,trim,door:0x6a1c22},front=side===0
    if(front&&f===0){
      if(i&&i<across-1)marquee(kit,out,i)
      out.push(trimming(part(0,.3,.24,5.2,.6,.16,dark)))
    }else if(f)windows(out,house,f,i)
    if(front&&f&&i===across-1)blade(kit,out,f,b.levels)
    if(front&&f&&i<across-1&&i)out.push(part(-2.6,2,.38,.62,4,.5,trim),trimming(part(-2.6,f===b.levels-1?3.6:.2,.44,.86,.3,.7,0xe0cfb2)))
    if(f===0&&(front||side===2)&&i===Math.min(2,across-1))doors(out,house)
    if(f===b.levels-1)cornice(out,trim)
    mount(out)
  }
  const top=[],w=b.w,d=b.d
  for(const s of [-1,1])top.push(part(0,.55,s*(d/2-.17),w,1.1,.34,color),part(s*(w/2-.17),.55,0,.34,1.1,d,color))
  // The stage tower at the back and a stepped front with two lamps.
  top.push(part(0,2.4,-d*.24,w*.7,4.8,d*.42,0x8a4a3e,M.BRICK),part(0,4.9,-d*.24,w*.72,.24,d*.44,0x55504a,M.CONCRETE))
  for(let k=0;k<3;k++)top.push(part(0,1.1+(k+.5)*.8,d/2-.2,w*(.62-k*.18),.82,.44,color),trimming(part(0,1.92+k*.8,d/2-.2,w*(.62-k*.18)+.2,.12,.62,trim)))
  for(const s of [-1,1])top.push(part(s*(w/2-.7),1.5,d/2-.6,.5,1,.5,trim),trimming(part(s*(w/2-.7),2.4,d/2-.6,.8,.8,.8,warm,M.GLOW,ID,'ball')))
  b.crown=placed(top,vec(b.x,b.top,b.z))
}

// ---- courthouse, front on side 2 ----
const pitch=.27
export function dressCourthouse(kit,b){
  const color=0xd9cfba,trim=0xe9e1cf
  for(const {f,side,i,across,mount} of bare(b,{name:'COURTHOUSE',use:'civic',color,trim,fronts:[0,2],brick:false})){
    const out=[],house={color,trim,door:0x5a3a24},front=side===2,k=i-across/2+.5,porch=front&&Math.abs(k)<2
    if(f)windows(out,house,f,i)
    else out.push(trimming(part(0,.45,.26,5.2,.9,.2,stone,M.CONCRETE)))
    if(porch&&f<2){
      // Two columns per bay. A column is part of the bay behind it.
      for(const s of [-1,1]){
        const shaft=part(s*1.3,2,3.6,.82-f*.06,4,.82-f*.06,trim,M.CONCRETE,ID,'flutedShaft')
        shaft.pillar=true
        out.push(shaft)
        if(!f)out.push(model('columnFoot',stone,M.CONCRETE,{at:vec(s*1.3,0,3.6)}))
        else out.push(trimming(model('columnHead',stone,M.CONCRETE,{at:vec(s*1.3,3.5,3.6)})))
      }
      if(f===1)out.push(part(0,3.86,2.1,5.22,.5,4.3,stone,M.CONCRETE))
    }
    if(porch&&f===2){
      // The pediment rises over four bays, a slab and a piece of its field each.
      const far=Math.abs(k),mid=(2-far)*5.2*Math.tan(pitch),to=Math.sign(k)*-1
      out.push(part(0,mid/2+.1,2.5,5.2,mid+.2,3,color),part(0,mid+.36,2.3,5.42,.34,4.7,stone,M.CONCRETE,rot(0,0,to*pitch*-1)))
      if(far<1)out.push(kit.sign(k<0?'HOUSE':'COURT',0,.82,4.03,3.3,.62,0x4a4238))
    }
    if(f===0&&(front||side===0)&&i===Math.min(2,across-1))doors(out,house)
    if(f===b.levels-1&&!porch)cornice(out,trim)
    mount(out)
  }
  const top=[],w=b.w,d=b.d
  for(const s of [-1,1])top.push(part(0,.45,s*(d/2-.2),w,.9,.4,trim),part(s*(w/2-.2),.45,0,.4,.9,d,trim))
  top.push(part(0,1.4,0,9,2.8,9,color),part(0,2.95,0,9.6,.34,9.6,stone,M.CONCRETE),part(0,4.7,0,7.2,3.2,7.2,trim,M.PLAIN,ID,'barrel'),
    part(0,6.45,0,7.9,.34,7.9,stone,M.CONCRETE,ID,'barrel'),part(0,6.5,0,7.1,6.6,7.1,0x5f8a78,M.METAL,ID,'ball'),
    part(0,10.3,0,1.5,1.6,1.5,warm,M.GLOW,ID,'drum'),part(0,11.6,0,1.9,1.2,1.9,0x4d7363,M.METAL,ID,'cone'))
  for(let k=0;k<8;k++){
    const a=k*TAU/8
    top.push(trimming(part(Math.sin(a)*3.62,4.7,Math.cos(a)*3.62,.9,2.1,.1,0x24343d,M.GLASS,rot(0,a))))
  }
  b.crown=placed(top,vec(b.x,b.top,b.z))
}
// Letters along the top of the brewery, one plate per bay.
export function roofLetters(kit,b,words,side,color){
  const q=rot(0,side*quarter),deep=(side%2?b.w:b.d)/2,across=side%2?b.nz:b.nx
  for(const [n,word] of words.entries()){
    const x=(Math.floor((across-words.length)/2)+n+.5-across/2)*5.2
    b.crown.push(...placed([part(x,1.35,deep-.5,5,1.7,.2,0x2c3236,M.METAL),...[-1.9,1.9].map(e=>part(x+e,.7,deep-.9,.12,1.6,.12,0x2c3236,M.METAL)),
      kit.sign(word,x,1.38,deep-.385,Math.min(4.4,.95*word.length),1.05,color)],vec(b.x,b.top,b.z),q))
  }
}
