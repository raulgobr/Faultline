// Air conditioners: two that sit in a window, one that hangs on brackets.
// A window unit is measured from the middle of its body, like the plain box it
// stands in for: the sash is behind it, the street towards +z.
import {F,face,model,rod} from './escapes-kit.mjs'
import * as kit from './kit.mjs'

const W=.68,H=.42,FACE=.27
// Fins of the condenser behind a guard, in the opening w x h around (x,y).
function fins(k,x,y,w,h,z,{pitch=.013,wires=9,upright=8}={}){
  k.crate(F.GAP,x,y,z-.03,w,h,.004,'lrbtk')
  const n=Math.round(w/pitch)
  for(let i=0;i<=n;i++)k.crate(F.ALUMINIUM,x-w/2+w*i/n,y,z-.016,.0022,h,.02,'btk')
  // Copper runs through the fins and comes round at the ends.
  for(let i=0;i<4;i++)k.crate(F.COPPER,x,y-h*.36+h*.24*i,z-.017,w,.009,.006,'lrk')
  for(let i=0;i<wires;i++)k.crate(F.TINT,x,y-h/2+h*(i+.5)/wires,z+.004,w,.005,.005,'lrk')
  for(let i=0;i<upright;i++)k.crate(F.TINT,x-w/2+w*(i+.5)/upright,y,z+.009,.006,h,.005,'btk')
}
function sides(k,rows,colour){
  // Slits in both flanks and in the lid.
  for(const s of [-1,1])for(let c=0;c<2;c++)for(let i=0;i<rows;i++){
    const z=-.02+c*.14,y=.13-i*.032
    k.crate(F.GAP,s*(W/2+.0015),y,z,.003,.013,.11,s>0?'l':'r')
    k.put(colour,face([[s*(W/2+.001),y+.008,z-.055],[s*(W/2+.001),y+.008,z+.055],[s*(W/2+.011),y-.005,z+.055],[s*(W/2+.011),y-.005,z-.055]],[s*.8,.6,0]))
  }
  for(let i=0;i<9;i++)k.crate(F.GAP,-.24+i*.06,H/2+.001,.1,.034,.002,.012,'b')
}
// What closes the gap beside the unit: folded curtains in a frame, or a board
// and a towel, and the foam strip above the lid.
function gapFill(k,folded=true){
  for(const s of [-1,1]){
    const a=W/2,b=.655,mid=(a+b)/2,wide=b-a
    if(folded){
      const m=[],n=9
      for(let i=0;i<=n;i++)m.push([s*(a+wide*i/n),i%2?-.155:-.185])
      for(let i=0;i<n;i++){
        const [p,q]=[m[i],m[i+1]],dx=q[0]-p[0],dz=q[1]-p[1],l=Math.hypot(dx,dz)
        const nx=-dz/l*Math.sign(dx),nz=Math.abs(dx)/l
        k.put(F.CREAM,face([[p[0],-H/2,p[1]],[q[0],-H/2,q[1]],[q[0],H/2-.01,q[1]],[p[0],H/2-.01,p[1]]],[nx,0,nz]))
      }
      for(const y of [-H/2,H/2-.01])k.box(F.TINT,s*mid,y,-.165,wide,.022,.05,.004)
      k.box(F.TINT,s*(b-.012),0,-.165,.024,H,.05,.004)
    }else{
      k.box(F.WOOD,s*mid,0,-.17,wide,H,.018,.004)
      k.bolts(F.STEEL,[[s*(b-.03),.15,-.161],[s*(b-.03),-.15,-.161]],[0,0,1],.008)
    }
  }
  k.box(F.GREY,0,H/2+.012,-.17,1.31,.03,.05,.01)
}
// Its place in the wall: how far behind the middle of the unit the bricks are.
const BRICKS=-.08
// A pair of angles under the unit with stays to the wall, and what runs out of it.
function shelf(k){
  const low=-H/2-.58
  for(const s of [-1,1]){
    k.crate(F.GALVANISED,s*.24,-H/2-.012,.1,.035,.006,.34)
    k.crate(F.GALVANISED,s*.24+s*.016,-H/2-.028,.1,.005,.036,.34)
    k.beam(F.GALVANISED,[s*.24,-H/2-.03,.25],[s*.24,low,BRICKS+.01],.03,.005)
    k.crate(F.RUSTY,s*.24,low-.02,BRICKS+.004,.06,.1,.008)
    k.bolts(F.RUSTY,[[s*.24,low,BRICKS+.008],[s*.24,low-.05,BRICKS+.008]],[0,0,1],.012)
  }
  // The drain with a drop at its end, and the lead.
  k.tube(F.CLEAR,[[-.2,-H/2+.02,.22],[-.2,-H/2-.06,.24],[-.23,-H/2-.2,.25],[-.21,-H/2-.36,.2]],.008,{n:7,turn:.05})
  k.tube(F.BLACK,[[.31,-.1,-.13],[.4,-.12,-.05],[.44,-.19,-.05],[.5,-.17,-.15]],.0065,{n:6,turn:.05})
}
// Streaks below the drip, in the colours of rust and lime.
function streaks(k){
  const z=BRICKS+.003,top=-H/2-.44
  const lines=[[-.21,.62,.03],[-.17,.36,.016],[-.25,.44,.014],[.23,.3,.013],[-.235,.7,.01]]
  lines.forEach(([x,l,w],i)=>k.put(i%2?F.GREY:F.RUSTY,face([[x-w/2,top,z],[x+w/2,top,z],[x+w*.12,top-l,z],[x-w*.12,top-l,z]],[0,0,1])))
}

// An old one: beige steel with ribs, three bays of louvres around the coil.
function veteran(k){
  k.box(F.TINT,0,0,.01,W,H,.5,.014)
  k.box(F.TINT,0,H/2-.004,.245,W+.012,.03,.05,.006)
  k.box(F.TINT,0,-H/2+.01,.245,W+.012,.034,.05,.006)
  for(const s of [-1,1])k.box(F.TINT,s*(W/2-.008),0,.245,.03,H,.05,.006)
  fins(k,0,.005,.35,.3,FACE)
  for(const s of [-1,1]){
    k.crate(F.GAP,s*.247,.005,FACE-.03,.11,.3,.004,'lrbtk')
    for(let i=0;i<9;i++)k.beam(F.TINT,[s*.192,-.125+i*.033,FACE-.006],[s*.302,-.125+i*.033,FACE-.006],.004,.034,[0,.62,.78])
    k.box(F.TINT,s*.184,.005,FACE,.014,.31,.02,.003)
  }
  sides(k,8,F.TINT)
  k.box(F.DARK_STEEL,.235,-.168,FACE+.004,.12,.03,.004,.001)
  k.bolts(F.RUSTY,[-1,1].flatMap(s=>[-1,0,1].map(t=>[s*(W/2-.012),t*.17,FACE])),[0,0,1],.008)
  gapFill(k,true)
  shelf(k)
  streaks(k)
  // Rust along the foot, where the water never dries.
  for(const [x,w] of [[-.2,.16],[.05,.09],[.27,.07]])k.crate(F.RUSTY,x,-H/2+.008,FACE+.001,w,.018,.003,'k')
}
// A newer one: white, round corners, a deep grille of one piece.
function newcomer(k){
  const shell=kit.plate(kit.rect(W,H,.045,5),{z0:-.24,z1:.262,bevel:.012,holes:[kit.rect(W-.09,H-.1,.03,4)]})
  k.put(F.TINT,shell)
  k.crate(F.TINT,0,0,-.236,W-.02,H-.02,.006)
  k.put(F.GAP,kit.well(kit.rect(W-.09,H-.1,.03,4),{z:.255,depth:.045}))
  fins(k,0,0,W-.12,H-.13,FACE-.03,{pitch:.0115,wires:0,upright:0})
  // The grille: waves of plastic across, held by five ribs.
  for(let i=0;i<13;i++)k.beam(F.TINT,[-(W-.09)/2,-.146+i*.0243,.252],[(W-.09)/2,-.146+i*.0243,.252],.004,.02,[0,.45,.89])
  for(let i=0;i<5;i++)k.crate(F.TINT,-.24+i*.12,0,.25,.007,H-.1,.018,'btk')
  k.ring(F.TINT,[.05,0,.258],[0,0,1],.115,.005,26,4)
  k.ring(F.TINT,[.05,0,.258],[0,0,1],.045,.005,16,4)
  sides(k,6,F.TINT)
  gapFill(k,true)
  shelf(k)
  k.box(F.BLUE,-.2,.165,.2635,.09,.018,.002,.0005)
}
// The outdoor half of a split unit, back at z=.18, centred on its middle.
function split(k){
  const w=.86,h=.62,z0=.3,z1=.62,zm=(z0+z1)/2,R=.245,x=-.13
  const shell=kit.plate(kit.rect(w,h,.03,4),{z0:z0+.01,z1:z1,bevel:.012,holes:[kit.circle(R+.012,36,x,0)]})
  k.put(F.TINT,shell)
  k.crate(F.TINT,0,0,z0+.012,w-.02,h-.02,.006)
  k.put(F.GAP,kit.well(kit.circle(R+.012,36,x,0),{z:z1-.006,depth:.12}))
  k.add(kit.fan({r:R,blades:5,guard:'rings',d:.05,at:[x,0,z1-.002]}))
  // Service panel with its grip, the plate, screws, and slits beside them.
  k.box(F.TINT,w/2-.085,0,z1+.003,.13,h-.05,.01,.004)
  k.put(F.GAP,kit.well(kit.rect(.07,.05,.012,3,w/2-.085,.02),{z:z1+.0095,depth:.006}))
  k.box(F.WHITE,w/2-.085,-.2,z1+.0085,.08,.06,.002,.0005)
  for(let i=0;i<5;i++)k.crate(F.GREY,w/2-.085,-.183-i*.008,z1+.0098,.06,.0025,.001,'k')
  k.bolts(F.STEEL,[[-.03,.28],[-.14,.28],[-.03,-.28],[-.14,-.28]].map(([a,b])=>[w/2+a,b,z1+.006]),[0,0,1],.008)
  k.box(F.TINT,0,h/2+.008,zm,w+.02,.022,z1-z0+.03,.008)
  for(let i=0;i<14;i++)k.crate(F.GAP,-w/2-.001,.23-i*.034,zm,.004,.014,.2,'r')
  // Two valves with nuts, insulated pipes in tape, and the grey lead.
  k.box(F.DARK_STEEL,w/2+.012,-.16,zm,.03,.16,.1,.006)
  for(const [y,r] of [[-.12,.022],[-.2,.017]]){
    k.put(F.BRASS,rod([w/2+.02,y,zm],[w/2+.09,y,zm],r,6,true))
    k.put(F.BRASS,rod([w/2+.055,y,zm],[w/2+.055,y+.045,zm],r*.8,6,true))
    k.tube(F.CREAM,[[w/2+.085,y,zm],[w/2+.17+r,y,zm],[w/2+.17+r,y+.5,WALL_OUT],[w/2+.17+r,.62,WALL_OUT]],r,{n:9,turn:.07})
  }
  for(const y of [.1,.32,.54])k.box(F.WHITE,w/2+.19,y,WALL_OUT,.09,.02,.05,.004)
  k.box(F.CREAM,w/2+.19,.66,.2,.15,.13,.05,.02)
  // Brackets on rubber feet.
  for(const s of [-1,1]){
    const u=s*.3
    k.crate(F.GALVANISED,u,-h/2-.06,.42,.04,.006,.48)
    for(const e of [-.018,.018])k.crate(F.GALVANISED,u+e,-h/2-.078,.42,.005,.04,.48)
    k.crate(F.GALVANISED,u,-h/2-.02,.192,.05,.36,.01)
    k.beam(F.GALVANISED,[u,-h/2-.08,.6],[u,-h/2-.34,.2],.03,.008)
    k.crate(F.GALVANISED,u,-h/2-.27,.19,.05,.2,.008)
    for(const z of [.35,.57]){k.lathe(F.RUBBER,u,-h/2-.057,z,[[.03,0],[.03,.02],[.02,.03],[.024,.05],[0,.05]],10);k.bolts(F.STEEL,[[u,-h/2+.001,z]],[0,1,0],.009)}
    k.bolts(F.STEEL,[[u,-h/2+.1,.197],[u,-h/2-.12,.197],[u,-h/2-.34,.194]],[0,0,1],.014)
  }
}
const WALL_OUT=.215

export function* coolers(){
  const box=[[0,0,0],[.83,.44,.55]]
  yield model('coolerOld',...box,veteran,{reach:.12})
  yield model('coolerNew',...box,newcomer,{reach:.12})
  yield model('coolerSplit',[0,0,.46],[.86,.62,.32],split,{reach:.12})
}
