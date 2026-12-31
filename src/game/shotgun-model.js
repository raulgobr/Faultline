import {Euler} from 'three'
import {vec,quat,rot,ID,TAU,MAT as M,clamp} from './common.js'
import {add,stud,tube,glove,arm,correction} from './melee-models.js'

const blued=0x272c32,worn=0x3b4148,bright=0x9aa3a8,black=0x14181b,polymer=0x20262a
const walnut=0x6a3f24,oiled=0x7d4a2a,red=0x9f211b,brass=0xc9a147
const along=rot(Math.PI/2),side=rot(0,0,Math.PI/2)
// The origin is the wrist of the stock, where the right hand holds. The bore
// runs along -z. Lengths in metres.
const BORE=.067,TUBE=.034,MUZZLE_Z=-.735,BREECH=-.205
const PUMP=-.43,TRAVEL=.098
// Where that wrist is in the view with the gun at rest, and pitch, yaw, roll.
const REST=[.196,-.232,-.52,.108,.1,-.03]

function barrel(a){
  const turned=(z,y,r,length,color,finish=0,arr=a)=>add(arr,0,y,z,r*2,length,r*2,color,'barrel',along,finish)
  turned((BREECH+MUZZLE_Z)/2,BORE,.0112,BREECH-MUZZLE_Z,blued)
  turned(MUZZLE_Z+.009,BORE,.0123,.018,worn,1)
  turned(MUZZLE_Z-.0002,BORE,.0088,.001,black)
  // Raised rib on posts, with the bead at its end.
  for(let i=0;i<9;i++)add(a,0,BORE+.0126,BREECH-.045-i*.052,.0042,.0045,.0095,blued,'box')
  add(a,0,BORE+.0162,(BREECH+MUZZLE_Z)/2-.008,.0078,.0027,.478,worn)
  for(let i=0;i<34;i++)add(a,0,BORE+.0177,BREECH-.05-i*.0135,.0062,.0006,.0042,black,'box')
  add(a,0,BORE+.0195,MUZZLE_Z+.017,.0036,.004,.0036,brass,'rod',ID,1)
  add(a,0,BORE+.0235,MUZZLE_Z+.017,.0066,.0066,.0066,0xf0d9a0,'ball',ID,1)
  // Magazine tube with its knurled cap, and the clamp that ties both together.
  turned(-.43,TUBE,.0131,.45,worn)
  turned(-.668,TUBE,.0158,.036,blued)
  for(let i=0;i<12;i++){
    const q=rot(0,0,i*TAU/12),p=vec(0,.0158,0).applyQuaternion(q)
    add(a,p.x,TUBE+p.y,-.668,.003,.0014,.028,bright,'box',q,1)
  }
  turned(-.6885,TUBE,.0122,.006,bright,1)
  add(a,0,(BORE+TUBE)/2,-.628,.0285,.0615,.017,blued)
  for(const s of [-1,1])stud(a,s*.0143,.05,-.628,.0042,rot(0,0,-s*Math.PI/2))
  tube(a,vec(-.0145,.03,-.628),vec(-.024,.022,-.628),.0036,bright,M.DEVICE)
  tube(a,vec(-.024,.022,-.628),vec(-.024,.004,-.628),.0036,bright,M.DEVICE)
}

function receiver(a){
  add(a,0,.047,-.106,.041,.068,.205,blued)
  add(a,0,BORE+.004,-.106,.0405,.205,.034,blued,'barrel',along)
  add(a,0,.021,-.106,.036,.02,.2,worn)
  add(a,0,BORE,BREECH-.004,.034,.012,.034,worn,'barrel',along)
  // Top flat with a matted line, screw heads and the cross-bolt safety.
  add(a,0,BORE+.0215,-.106,.011,.0016,.19,worn)
  for(let i=0;i<14;i++)add(a,0,BORE+.0226,-.02-i*.0132,.009,.0007,.0052,black,'box')
  for(const s of [-1,1]){
    const q=rot(0,0,-s*Math.PI/2)
    for(const [y,z] of [[.03,-.028],[.026,-.085],[.052,-.19]])stud(a,s*.0207,y,z,.0042,q)
    add(a,s*.0207,.0245,-.056,.0085,.005,.0085,s>0?0x8d2a20:bright,'drum',q,1)
  }
  // Ejection port: a dark opening framed in bright, worn edges.
  add(a,.0204,.0605,-.118,.0016,.026,.083,worn,'trim',ID,1)
  add(a,.0208,.0605,-.118,.0016,.022,.077,black,'box',ID,0,M.WIRE)
  // Loading port, trigger and guard.
  add(a,0,.0108,-.142,.025,.002,.088,black,'box',ID,0,M.WIRE)
  add(a,0,.0103,-.136,.0205,.003,.064,bright,'trim',rot(.05),1)
  const guard=[vec(0,.012,-.088),vec(0,-.019,-.081),vec(0,-.029,-.058),vec(0,-.026,-.03),vec(0,.006,-.004)]
  for(let i=1;i<guard.length;i++)tube(a,guard[i-1],guard[i],.0085,polymer,M.DEVICE)
  for(const p of guard.slice(1,-1))add(a,p.x,p.y,p.z,.0085,.0085,.0085,polymer,'ball')
  tube(a,vec(0,.012,-.05),vec(0,-.008,-.053),.0055,bright,M.DEVICE)
  tube(a,vec(0,-.008,-.053),vec(0,-.02,-.047),.0048,bright,M.DEVICE)
}

// Six spare shells in elastic loops on the side that the player sees.
function saddle(a){
  add(a,-.0225,.049,-.108,.004,.044,.166,polymer,'trim',ID,2)
  for(const z of [-.033,-.183])stud(a,-.0247,.049,z,.0036,side)
  for(let i=0;i<5;i++){
    const z=-.057-i*.0255
    add(a,-.0352,.054,z,.0212,.052,.0212,red,'drum',ID,2)
    add(a,-.0352,.0255,z,.0228,.013,.0228,brass,'drum',ID,2)
    add(a,-.0352,.081,z,.0186,.003,.0186,0x7f1a16,'drum',ID,2)
    add(a,-.0352,.051,z,.0252,.02,.0252,black,'drum',ID,0,M.WIRE)
  }
}

function stock(a){
  const down=rot(.52)
  add(a,0,.02,.036,.042,.128,.046,walnut,'barrel',down.clone().multiply(along),0,M.WOOD)
  add(a,0,-.034,.125,.044,.074,.13,walnut,'trim',rot(.34),0,M.WOOD)
  add(a,0,-.066,.25,.044,.118,.2,oiled,'trim',rot(.12),0,M.WOOD)
  add(a,0,-.079,.356,.046,.13,.022,black,'trim',rot(.12),0,M.WIRE)
  add(a,0,.037,.006,.041,.052,.012,worn,'trim',ID,1)
  // Chequering where the hand holds.
  for(const s of [-1,1])for(let i=0;i<5;i++)
    add(a,s*.0209,.03-i*.0072,.018+i*.0125,.0014,.026,.0016,0x3d2413,'box',down,0,M.WOOD)
}

// The part that travels: ribbed wood around the tube, and two action bars.
function foreEnd(a){
  add(a,0,TUBE-.002,PUMP,.05,.176,.05,walnut,'barrel',along,0,M.WOOD)
  for(let i=0;i<11;i++)add(a,0,TUBE-.002,PUMP-.075+i*.015,.0555,.0082,.0555,oiled,'barrel',along,0,M.WOOD)
  for(const s of [-1,1])add(a,0,TUBE-.002,PUMP+s*.0905,.0475,.007,.0475,worn,'barrel',along,1)
  for(const s of [-1,1])add(a,s*.0152,.04,PUMP+.165,.0036,.009,.17,bright,'trim',ID,1)
}
function bolt(a){
  add(a,.0196,.0615,-.118,.0042,.0205,.076,bright,'trim',ID,1)
  add(a,.022,.0615,-.092,.0016,.006,.014,black,'box')
}
function spent(a){
  add(a,.0188,.0605,-.121,.0185,.05,.0185,red,'drum',along,2)
  add(a,.0188,.0605,-.09,.02,.013,.02,brass,'drum',along,2)
}

const build=fill=>{const a=[];fill(a);return a}
const ease=(t,from,to)=>{const u=clamp((t-from)/(to-from),0,1);return u*u*(3-2*u)}
const thud=(t,at,sharp)=>t<at?0:Math.exp((at-t)*sharp)*Math.sin((t-at)*58)

// Seconds since the shot give the pose of every moving part. Nothing here
// touches the camera.
export function cycle(t){
  const kick=t<0?0:t<.028?t/.028:Math.exp((.028-t)*13.5)
  const back=ease(t,.3,.405),forth=ease(t,.45,.58),slide=back-forth
  // The gun is laid over a little, so that the open breech can be seen.
  const lean=ease(t,.24,.36)-ease(t,.52,.76)
  return {kick,slide,lean,jolt:thud(t,.4,17)-.8*thud(t,.575,15),shell:t>=.3&&t<.372}
}

// Position and rotation of the gun in the view at one moment of its cycle.
const turn=new Euler()
export function hold({kick,lean,jolt},aspect,p,q){
  const portrait=clamp((1.28-aspect)/.8,0,1),[x,y,z,pitch,yaw,roll]=REST
  p.set(x*(1-.5*portrait)-.02*lean,y-.02*portrait+.013*kick+.014*lean+.003*jolt,z-.1*portrait+.062*kick+.02*lean+.007*jolt)
  q.setFromEuler(turn.set(pitch+.125*kick+.035*lean+.012*jolt,yaw+.035*lean,roll+.03*kick+.42*lean))
}
// A point of the gun as the world's lens shows it. The hands are drawn with a
// longer one, so things that leave the gun would start beside it otherwise.
const LENS=Math.tan(57*Math.PI/360)
export function onScreen(at,age,aspect,fov,out){
  hold(cycle(age),aspect,spot,tilt)
  out.copy(at).applyQuaternion(tilt).add(spot)
  const wider=Math.tan(fov*Math.PI/360)/LENS
  return out.set(out.x*wider,out.y*wider,out.z)
}
const spot=vec(),tilt=quat()
export const MUZZLE=vec(0,BORE,MUZZLE_Z-.02),PORT=vec(.03,.0605,-.12)

const support=rot(0,-Math.PI/2,Math.PI/2),firm=rot(-.93,.06)
export class ShotgunModel{
  constructor(){
    this.body=[...build(barrel),...build(receiver),...build(saddle),...build(stock)]
    this.slide=build(foreEnd)
    this.bolt=build(bolt)
    this.spent=build(spent)
    this.gloves={1:glove(1),'-1':glove(-1)}
    this.age=9
  }
  // `dt` is time as the simulation has it, so that slow motion slows the pump.
  draw(batch,origin,q,dt,arena,aspect=16/9){
    const portrait=clamp((1.28-aspect)/.8,0,1),compact=clamp(1.38-aspect,0,1),wide=clamp((aspect-1.42)*2.8,0,1)
    const since=arena.time-(arena.shotgun?.firedAt??-9),step=1/60
    this.age=clamp(this.age+dt,since-step,since+step)
    const pose=cycle(this.age),{slide}=pose,p=vec(),r=quat()
    hold(pose,aspect,p,r)
    // Device adds sway, walk and the change of weapons. Only its neutral
    // position is taken away.
    p.add(origin)
    p.x-=Math.min(.373,aspect*.22+.102)+.009*wide
    p.y+=.343+.009*wide+.091*compact
    p.z+=.629+.024*wide+.11*compact
    r.premultiply(correction).premultiply(q)
    const moved=by=>vec(0,0,by).applyQuaternion(r).add(p)
    batch.parts(this.body,p,r)
    batch.parts(this.slide,moved(TRAVEL*slide),r)
    batch.parts(this.bolt,moved(.071*slide),r)
    if(pose.shell)batch.parts(this.spent,moved(.071*slide),r)
    arm(batch,this.gloves,1,vec(0,.012,.034),p,r,portrait,firm)
    const grip=vec(0,TUBE-.004,PUMP+.012+TRAVEL*slide)
    arm(batch,this.gloves,-1,grip,p,r,portrait,support,vec(-.2+.06*portrait,-.6,-.47+.05*slide),.112)
    return batch
  }
}
