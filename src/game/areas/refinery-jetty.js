import {rot,part,ID,MAT as M} from '../common.js'
import {paint,QUARTER,box,can,tube,bar,lying,fine,lamp,fence,words,hull,member} from './refinery-parts.js'

// The jetties with their loading arms, and a coaster that is being loaded.
const spin=a=>rot(0,a)

// A jetty that runs out along +X from the quay at x=0 to a platform with arms.
// `out` is the way to the platform. Without a ship the arms are stowed.
const HEAD=42
export function jetty({arms=3,name='JETTY 1',out=26,stowed=false}={}){
  const members=[],slab=(id,x,z,w,d,extra=[])=>{
    const parts=[box(x,-.3,z,w,.7,d,paint.concrete,M.CONCRETE)],hulls=[hull(x,-.3,z,w,.7,d)]
    for(const s of [-1,1])for(const t of [-1,1]){
      const px=x+s*(w*.5-1),pz=z+t*(d*.5-1)
      parts.push(can(px,-3.8,pz,.8,6.4,0x6f695f,M.CONCRETE,'drum'))
      hulls.push(hull(px,-3.8,pz,.7,6.4,.7))
    }
    members.push(member(id,[],parts.concat(extra),{mass:w*d*.8,hp:130,hulls}))
  }
  const head=HEAD,step=out/3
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
    const x=out+8.4,z=(i-(arms-1)*.5)*5.2,color=[paint.red,paint.teal,paint.amber][i%3],far=stowed?1.2:4.6,end=stowed?2.4:9.4,low=stowed?6:5.2
    members.push(member('arm'+i,['head1'],[can(x,3.4,z,.7,6.8,paint.white,M.METAL,'drum'),can(x,.4,z,1.5,.8,paint.iron,M.METAL,'drum'),tube([x-2.2,5.4,z],[x+far,13.4,z],.44,color),
      tube([x+far,13.4,z],[x+end,low,z],.38,color),part(x+far,13.4,z,1.1,1.1,1.1,paint.iron,M.METAL,ID,'ball'),box(x-2.6,4.9,z,1.6,1.3,1,paint.dull),part(x,6.8,z,1.1,1.1,1.1,paint.iron,M.METAL,ID,'ball')],
    {mass:4.5,hp:45,fuel:i===1?10:0,burst:'gas',vessel:{kind:'arm',d:3,h:9,x,z},hulls:[hull(x,3.4,z,.9,6.8,.9),hull(x+(far-2.2)*.5,9.4,z,far+2.2,8,.6),hull(x+(far+end)*.5,9.3,z,end-far+.4,8,.5)]}))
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
