import {vec,rot,part,placed,ID,MAT as M} from '../common.js'
import {paint,QUARTER,box,can,tube,bar,pipe,lying,shaped,fine,thin,lamp,fence,ladder,words,hull,member} from './refinery-parts.js'

// How the oil comes and goes: racks for lorries and rail wagons, the jetties with
// their loading arms, and a coaster that is being loaded. Then the small things
// that lie around in any works, as loose props.
const spin=a=>rot(0,a)

// A roof over two lanes with a gangway in the middle and an arm for each lane.
export function lorryRack({bays=3,pitch=8,fuel=0}={}){
  const members=[],posts=[]
  for(let i=0;i<=bays;i++){
    const x=(i-bays*.5)*pitch
    posts.push('post'+i)
    members.push(member('post'+i,[],[box(x,3.3,0,.4,6.6,.4,paint.teal),box(x,.5,0,1,1,1,paint.concrete,M.CONCRETE),box(x,6.5,0,.3,.4,11,paint.teal),
      bar([x,4.6,0],[x,6.3,4],.16,paint.teal),bar([x,4.6,0],[x,6.3,-4],.16,paint.teal)],{mass:1.4,hp:50,hulls:[hull(x,3.3,0,.5,6.6,.5),hull(x,6.5,0,.4,.5,11)]}))
  }
  for(let i=0;i<bays;i++){
    const x=(i+.5-bays*.5)*pitch,roof=[box(x,6.85,0,pitch,.22,12.4,paint.dull),box(x,6.7,6.2,pitch,.7,.14,paint.teal),box(x,6.7,-6.2,pitch,.7,.14,paint.teal)]
    for(const s of [-1,1])roof.push(thin(part(x,6.66,s*3.2,2.6,.08,.5,0xfff0d2,M.GLOW)))
    if(i===(bays>>1))for(const s of [0,1])roof.push(words('TIDEFUEL',x,6.72,(s?-1:1)*6.29,4.4,.5,0xf4f2e6,spin(s*Math.PI)))
    members.push(member('roof'+i,['post'+i,'post'+(i+1)],roof,{needs:2,mass:1.8,hp:40,hulls:[hull(x,6.85,0,pitch,.4,12.4)]}))
    const walk=[box(x,3.4,0,pitch-.5,.12,1.6,paint.iron),fence(x,3.46,.8,pitch-1),fence(x,3.46,-.8,pitch-1)]
    for(const s of [-1,1])walk.push(...pipe([[x-1,3.4,s*.5],[x-1,5.1,s*.5],[x-1,5.1,s*2.6],[x-1,4,s*2.8]],.2,s>0?paint.red:paint.blue))
    walk.push(can(x+1.4,.8,.9,.5,1.6,paint.yellow,M.METAL,'drum'),box(x+1.4,1.2,-.9,.7,2,.5,paint.white))
    members.push(member('gangway'+i,['post'+i,'post'+(i+1)],walk,{mass:1,hp:35,hulls:[hull(x,3.4,0,pitch-.5,.3,1.6),hull(x+1.4,1,0,.8,2,2)]}))
  }
  if(fuel)members.push(member('pump',[],[lying(0,1,0,1.1,3,paint.blue),box(0,.2,0,3.6,.4,1.6,paint.concrete,M.CONCRETE)],{mass:3,hp:40,fuel,hulls:[hull(0,.8,0,3.4,1.6,1.4)]}))
  return members
}

// A tank wagon on its two bogies. The rails belong to the ground.
export function wagon(i,x,z,fuel=13){
  const color=[paint.soot,0x6b6f71,paint.cream][i%3],parts=[lying(x,2.65,z,2.8,10.4,color),box(x,1.18,z,12.2,.36,2.3,paint.rust),
    can(x,4.25,z,1.1,.7,paint.dull,M.METAL,'drum'),fine(box(x,4.12,z,5,.08,.9,paint.iron)),fence(x,4.16,z-.5,3),ladder(x+1.9,1.2,z+1.35,2.9)]
  for(const s of [-1,1]){
    parts.push(part(x+s*5.2,2.65,z,1.5,2.8,2.8,color,M.METAL,ID,'orb'),box(x+s*4,.62,z,2.9,.4,1.8,paint.dark),box(x+s*6.3,1.1,z,.5,.4,.4,paint.iron),
      thin(lying(x+s*3.4,2.65,z,2.84,.35,s>0?paint.amber:color)))
    for(const k of [-1,1])for(const t of [-1,1])parts.push(lying(x+s*4+k*.95,.52,z+t*.75,.92,.14,paint.iron,'z',M.METAL,'drum'))
  }
  parts.push(thin(words('TIDEFUEL',x,2.7,z+1.42,4.2,.62,paint.amber)),thin(words('TIDEFUEL',x,2.7,z-1.42,4.2,.62,paint.amber,spin(Math.PI))))
  return member('wagon'+i,[],parts,{mass:24,hp:70,fuel,vessel:{kind:'wagon',d:6,h:4.2,x,z},hulls:[hull(x,2.65,z,11,2.5,2.5),hull(x,.8,z,11,1.2,2)]})
}
export function rails(x0,x1,z){
  const list=[part((x0+x1)*.5,.235,z,x1-x0,.05,3.1,0x7d766c,M.ROOF)]
  for(const s of [-1,1])list.push(part((x0+x1)*.5,.36,z+s*.72,x1-x0,.13,.08,0x8c8f90,M.METAL))
  for(let x=x0+.4;x<x1;x+=.85)list.push(part(x,.275,z,.26,.08,2.5,0x5b4a39,M.WOOD))
  return list
}

// A jetty that runs out along +X from the quay at x=0 to a platform with arms.
export const JETTY={out:26,head:42}
export function jetty({arms=3,name='JETTY 1'}={}){
  const members=[],slab=(id,x,z,w,d,extra=[])=>{
    const parts=[box(x,-.3,z,w,.7,d,paint.concrete,M.CONCRETE)],hulls=[hull(x,-.3,z,w,.7,d)]
    for(const s of [-1,1])for(const t of [-1,1]){
      const px=x+s*(w*.5-1),pz=z+t*(d*.5-1)
      parts.push(can(px,-3.8,pz,.8,6.4,0x6f695f,M.CONCRETE,'drum'))
      hulls.push(hull(px,-3.8,pz,.7,6.4,.7))
    }
    members.push(member(id,[],parts.concat(extra),{mass:w*d*.8,hp:130,hulls}))
  }
  const {out,head}=JETTY,step=out/3
  for(let i=0;i<3;i++){
    const x=step*(i+.5),more=[]
    for(const s of [-1,1])more.push(fence(x-step*.25,.05,s*3.3,step*.5),fence(x+step*.25,.05,s*3.3,step*.5))
    for(const [z,d,color] of [[1.4,.5,paint.silver],[2,.36,paint.rust],[2.55,.4,paint.white]])more.push(lying(x,.5,z,d,step+.02,color,'x',M.METAL,'drum'))
    more.push(can(x,2.4,-3.1,.14,4.8,paint.iron,M.METAL,'rod'),lamp(x,4.8,-2.9,.5))
    slab('way'+i,x,0,step,7,more)
  }
  for(let i=-1;i<=1;i++){
    const z=i*head/3,x=out+5.5,more=[box(x+5.7,-.5,z,.7,2.4,head/3-3,paint.soot,M.PLAIN)]
    for(const t of [-1,1])more.push(can(x+4.4,.35,z+t*4.6,.55,.7,paint.yellow,M.METAL,'drum'))
    more.push(fence(x-5.3,.05,z+3.5,head/3-7.4,QUARTER),fence(x-5.3,.05,z-3.5,head/3-7.4,QUARTER))
    if(i)more.push(box(x-3,1.6,z+i*4,3.4,3.1,3.2,paint.white,M.PLAIN),box(x-1.28,1.9,z+i*4,.06,1.1,2.4,0x9ec4d2,M.GLOW),box(x-3,3.2,z+i*4,3.7,.16,3.5,paint.iron),
      can(x+3.6,4,z+i*6,.18,8,paint.iron,M.METAL,'rod'),lamp(x+3.4,8,z+i*6,.8))
    slab('head'+(i+1),x,z,11,head/3-.1,more)
  }
  // The arms: a riser, a boom up and back over the ship, and its counterweight.
  for(let i=0;i<arms;i++){
    const x=out+8.4,z=(i-(arms-1)*.5)*5.2,color=[paint.red,paint.teal,paint.amber][i%3]
    members.push(member('arm'+i,['head1'],[can(x,3.4,z,.7,6.8,paint.white,M.METAL,'drum'),can(x,.4,z,1.5,.8,paint.iron,M.METAL,'drum'),tube([x-2.2,5.4,z],[x+4.6,13.4,z],.44,color),
      tube([x+4.6,13.4,z],[x+9.4,5.2,z],.38,color),part(x+4.6,13.4,z,1.1,1.1,1.1,paint.iron,M.METAL,ID,'ball'),box(x-2.6,4.9,z,1.6,1.3,1,paint.dull),part(x,6.8,z,1.1,1.1,1.1,paint.iron,M.METAL,ID,'ball')],
    {mass:4.5,hp:45,fuel:i===1?10:0,burst:'gas',vessel:{kind:'arm',d:3,h:9,x,z},hulls:[hull(x,3.4,z,.9,6.8,.9),hull(x+1.2,9.2,z,.6,11.4,.6,rot(0,0,-.7)),hull(x+7,9.2,z,.5,9.4,.5,rot(0,0,.53))]}))
  }
  members[1].parts.push(box(step*1.5,3.4,-3.2,3.6,.8,.1,paint.teal),words(name,step*1.5,3.4,-3.13,3.2,.5,0xf4f2e6),words(name,step*1.5,3.4,-3.27,3.2,.5,0xf4f2e6,spin(Math.PI)))
  return members
}

// The coaster beside the jetty, bow toward -Z. Her hull is one piece as long as
// it swims: the oil in the holds breaks her in two.
export function coaster({length=74,beam=12.4,fuel=26}={}){
  const q=rot(0,QUARTER),low=-3.6,rise=(shape,y,h,color)=>part(0,low+y,0,length,h,beam,color,M.METAL,q,shape)
  const deckAt=low+4.1,along=(z,y,x,w,h,d,color,mat)=>box(x,deckAt+y,z,w,h,d,color,mat)
  const hullParts=[rise('shipKeel',-1.4,3.6,0x7a2f24),rise('shipSide',2.6,4.6,0x24303a),rise('shipDeck',2.6,4.6,0x8a4a38)]
  for(let i=0;i<4;i++){
    const z=-22+i*11
    hullParts.push(along(z,.35,0,beam*.86,.5,10.4,0x7d4436),fine(can(2.4,deckAt+.95,z,1,.7,paint.dull,M.METAL,'drum')),fine(can(-2.4,deckAt+.95,z,1,.7,paint.dull,M.METAL,'drum')))
  }
  for(const [x,d,color] of [[0,.5,paint.silver],[.8,.34,paint.rust],[-.8,.34,paint.zinc]])hullParts.push(lying(x,deckAt+1.2,-4,d,42,color,'z',M.METAL,'drum'))
  hullParts.push(along(-4,1.2,0,beam*.8,.4,.5,paint.dull),along(-4,2.9,0,.4,4.4,.4,paint.amber),bar([0,deckAt+4.8,-4],[5,deckAt+6.4,-9],.35,paint.amber))
  const house=[]
  for(const [y,w,d] of [[1.5,beam*.86,9],[4.2,beam*.8,8.4],[6.9,beam*.74,7.4]])house.push(along(27,y,0,w,2.6,d,paint.white),along(27,y+1.36,0,w+.8,.14,d+.8,paint.dull),
    along(27-d*.5-.02,y+.35,0,w*.8,.8,.05,0x253038,M.GLASS))
  house.push(along(26,9.4,0,beam*1.04,2.3,4.4,paint.white),along(23.78,9.8,0,beam*.98,1,.05,0x253038,M.GLASS),along(26,10.7,0,beam*1.1,.16,5,paint.dull),
    can(0,deckAt+10,30.6,2.6,4.4,paint.teal),can(0,deckAt+11.4,30.6,2.65,.8,paint.amber),can(0,deckAt+14,26,.24,5,paint.white,M.METAL,'rod'),lamp(0,deckAt+16.6,26,.5))
  for(const s of [-1,1])house.push(lamp(s*beam*.4,deckAt+8.4,22.6,.5),box(s*beam*.44,deckAt+5.6,30,1.4,1.4,4.6,0xd97a35))
  return [member('hull',[],hullParts,{mass:900,hp:260,fuel,vessel:{kind:'ship',d:22,h:6,y:-1,z:-4},hulls:[hull(0,low+1,5,beam*.94,6.2,length*.84),hull(0,low+1.4,-31,beam*.5,6.4,length*.14)]}),
    member('house',['hull'],house,{mass:90,hp:120,hulls:[hull(0,deckAt+4,27,beam*.84,8.2,8.6),hull(0,deckAt+9.4,26,beam*1.04,2.4,4.6)]})]
}

// Loose things.
export function barrels(kit,x,z,n){
  const colors=[paint.blue,paint.rust,paint.teal,paint.red,paint.amber]
  for(let i=0;i<n;i++){
    const color=colors[Math.floor(kit.rng()*colors.length)]
    kit.prop('drum',x+(i%3)*.66+kit.rng()*.08,z+Math.floor(i/3)*.66,vec(.58,.88,.58),[can(0,.44,0,.58,.88,color,M.METAL,'drum'),can(0,.3,0,.6,.04,paint.dull,M.METAL,'drum'),can(0,.6,0,.6,.04,paint.dull,M.METAL,'drum')]).mass=.09
  }
}
export function pipeStack(kit,x,z,turn=0){
  const parts=[box(-2,.1,0,.2,.2,2.4,0x6b5136,M.WOOD),box(2,.1,0,.2,.2,2.4,0x6b5136,M.WOOD)]
  for(let k=0;k<3;k++)for(let i=0;i<4-k;i++)parts.push(lying(0,.42+k*.4,(i-(3-k)*.5)*.47,.46,6,k%2?paint.rust:paint.dull,'x',M.METAL,'drum'))
  kit.prop('pipes',x,z,vec(6,1.6,2),parts,rot(0,turn)).mass=2.4
}
export function crate(kit,x,z,s=1.5){
  kit.prop('crate',x,z,vec(s,s*.8,s),[box(0,s*.4,0,s,s*.76,s,0x8d6a44,M.WOOD),box(0,s*.06,0,s*1.02,.1,s*1.02,0x5b4a39,M.WOOD)]).mass=.3*s
}
export function container(kit,x,z,turn,color){
  const parts=[box(0,1.3,0,6.06,2.6,2.44,color,M.LOUVER)]
  for(const s of [-1,1])parts.push(box(s*3,1.3,0,.12,2.62,2.48,color),box(0,1.3+s*1.27,0,6.1,.1,2.48,color))
  kit.prop('container',x,z,vec(6.06,2.6,2.44),parts,rot(0,turn)).mass=4.2
}
export function hydrant(kit,x,z){
  kit.prop('hydrant',x,z,vec(.4,1.1,.4),[can(0,.5,0,.3,1,paint.red,M.METAL,'drum'),can(0,1,0,.4,.2,paint.red,M.METAL,'drum'),lying(0,.7,0,.18,.62,paint.dull,'x',M.METAL,'drum')]).mass=.12
}
// A monitor of the works' fire brigade: water cannon on a stand.
export function monitor(kit,x,z,turn){
  kit.prop('monitor',x,z,vec(.9,1.9,.9),[can(0,.7,0,.34,1.4,paint.red,M.METAL,'drum'),box(0,.06,0,.9,.12,.9,paint.concrete,M.CONCRETE),tube([0,1.45,0],[0,1.9,.9],.2,paint.red),can(0,1.4,0,.5,.3,paint.dull,M.METAL,'drum')],rot(0,turn)).mass=.2
}
// Warning boards on two posts.
export function board(kit,x,z,text,turn=0,color=paint.yellow,ink=0x17191a){
  const w=Math.max(1.5,text.length*.24),parts=[box(-w*.4,.9,0,.08,1.8,.08,paint.iron),box(w*.4,.9,0,.08,1.8,.08,paint.iron),box(0,1.65,0,w,.72,.06,color,M.PLAIN)]
  for(const s of [0,1])parts.push(words(text,0,1.65,(s?-1:1)*.045,w*.88,.4,ink,spin(s*Math.PI)))
  kit.prop('sign',x,z,vec(w,2,.12),parts,rot(0,turn)).mass=.06
}
// Mast with floodlights.
export function floodlight(kit,x,z,turn=0,h=15){
  const parts=[can(0,h*.5,0,.34,h,paint.zinc,M.METAL,'drum'),box(0,h,0,2.6,.14,.3,paint.iron),box(0,.25,0,.9,.5,.9,paint.concrete,M.CONCRETE)]
  for(const x of [-1,-.33,.33,1])parts.push(box(x,h+.1,.24,.5,.42,.24,paint.iron),thin(part(x,h+.06,.37,.42,.34,.04,0xfff2d8,M.GLOW)))
  kit.prop('mast',x,z,vec(.5,h,.5),parts,rot(0,turn)).mass=.7
}
// Chain-link fencing with posts, in lengths that a car can take down one by one.
export function netting(kit,x,z,length,turn){
  const parts=[box(0,1.05,0,length,1.9,.03,0x7f888a,M.LOUVER),box(0,2.04,0,length,.05,.05,paint.zinc)]
  for(const s of [-1,0,1])parts.push(box(s*length*.495,1.1,0,.07,2.2,.07,paint.zinc))
  kit.prop('fence',x,z,vec(length,2.1,.1),parts,rot(0,turn)).mass=.12
}
