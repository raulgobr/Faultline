import {vec,rot,quat,part,link,ID,MAT as M,TOOLS, CYAN, TAU, damp, clamp} from './common.js'
import {Batch} from './geometry.js'
import {RotaryGun,hotSteel} from './gun.js'
import {MeleeModels} from './melee-models.js'
import {ShotgunModel} from './shotgun-model.js'
import {SLOT as SHOTGUN} from './shotgun.js'
import {ChargesModel} from './charges-model.js'
import {SLOT as CHARGES} from './charges.js'
import {SLOT as CUTTER} from './cutter.js'

const Z=rot(Math.PI/2)
const rubber=0x161b1f, iron=0x41494e,carbon=0x272e33, steel=0x848d90, silver=0xacaea6, paint=0xad692d
const copper=0xa26948, light=0x00ff00
const ember=0x3d1108        // what is left of a lamp while the cutter has to cool
const lamp=M.PANEL

// A device built from articulated components in camera space. The rails
// retract under recoil. The capacitors and the charge indicator are independent.
function casing() {
  const grip=[],coils=[],rails=[],meter=[]
  function add(to,x,y,z,w,h,d,c,mat=M.DEVICE,q=ID,shape='trim'){
    // Surface variants use the existing material parameter. Turned parts
    // carry an extra bit so the grain follows the shaft instead of the UV seam.
    const turned=shape==='barrel'||shape==='rod'||shape==='drum'
    const finish=c===paint?2:c===steel||c===silver||c===copper?1:0
    const param=mat===lamp?(to===meter?2:to===coils?3:1):finish+(turned?8:0)
    to.push(part(x,y,z,w,h,d,c,mat,q,shape,param))
  }
  function barrel(to,z,r,l,c,mat=M.DEVICE) {
    add(to,0,0,z,r*2,l,r*2,c,mat,Z,'barrel')
  }
  function bolt(to,x,y,z,r=.005,q=ID){
    const n=vec(0,1,0).applyQuaternion(q)
    add(to,x,y,z,r*2.52,.0026,r*2.52,rubber,M.WIRE,q,'drum')
    add(to,x+n.x*.0012,y+n.y*.0012,z,r*2,.003,r*2,steel,M.DEVICE,q,'drum')
    add(to,x+n.x*.0028,y+n.y*.0028,z,r*1.14,.0007,r*1.14,0x101419,M.WIRE,q,'rod')
  }
  barrel(grip,.035,.113,.64,rubber,M.WIRE)
  barrel(grip,-.185,.104,.25,iron)
  barrel(grip,-.325,.109,.04,steel)
  barrel(grip,-.355,.101,.017,rubber)
  barrel(grip,-.388,.085,.081,iron)
  barrel(grip,-.44,.093,.052,rubber)
  barrel(grip,-.468,.095,.006,paint)
  barrel(coils,-.214,.111,.166,light,lamp)
  for(let i=0;i<8;i++){
    const z=-.286+i*.02
    barrel(coils,z,.116,.014,i%3===0?steel:copper)
    barrel(coils,z-.004,.118,.004,carbon)
  }
  for(const z of [-.323,-.096,-.071,.177,.201,.226]){
    barrel(grip,z,.129,.019,z===.201?paint:iron)
    barrel(grip,z-.009,.126,.004,steel)
  }
  for(let i=0;i<6;i++) {
    const a=TAU*(i+.5)/6, x=Math.sin(a),y=Math.cos(a),q=rot(0,0,-a)
    add(rails,x*.107,y*.107,-.39,.068,.057,.27,carbon,M.DEVICE,q)
    add(rails,x*.135,y*.135,-.386,.058,.006,.235,rubber,M.WIRE,q)
    add(rails,x*.137,y*.137,-.386,.051,.012,.226,i%2?steel:silver,M.DEVICE,q)
    add(rails,x*.144,y*.144,-.407,.022,.003,.104,rubber,M.WIRE,q)
    add(rails,x*.1459,y*.1459,-.407,.0068,.0016,.079,light,lamp,q)
    bolt(rails,x*.143,y*.143,-.311,.0046,q)
    add(rails,x*.134,y*.134,-.486,.059,.022,.024,paint,M.DEVICE,q)
    add(rails,x*.096,y*.096,-.247,.024,.027,.207,iron,M.DEVICE,q)
    add(rails,x*.108,y*.108,-.254,.014,.008,.184,steel,M.DEVICE,q)
  }
  // Body shell, shoulder plates and exposed hydraulic return lines.
  add(grip,0,-.045,.075,.25,.26,.38,carbon)
  add(grip,0,.068,.044,.23,.118,.252,iron)
  add(grip,0,.131,.044,.177,.026,.251,rubber,M.WIRE)
  add(grip,0,.153,.045,.147,.035,.209,steel)
  add(grip,0,.161,.042,.127,.032,.189,carbon)
  add(grip,0,.177,.046,.114,.008,.145,rubber,M.WIRE)
  for(let i=0;i<7;i++){
    add(grip,0,.182,.105-i*.02,.093,.005,.014,0x30373b,M.WIRE)
    add(meter,0,.1848,.105-i*.02,.073,.0014,.0086,light,lamp)
  }
  for(const side of [-1,1]){
    const s=side
    add(grip,.117*s,.067,.036,.053,.138,.237,silver,M.DEVICE,rot(0,0,s*.14))
    const slope=rot(0,0,s*.14)
    add(grip,s*.122,.135,.032,.051,.006,.244,rubber,M.WIRE,slope)
    add(grip,s*.122,.141,.032,.046,.012,.241,paint,M.DEVICE,slope)
    const top=slope.clone().multiply(rot(-Math.PI/2)).multiply(rot(0,0,-Math.PI/2))
    grip.push(part(.12*s,.148,.002,.083,.024,.001,0x211d19,M.SIGN,top,'box',12))
    const left=rot(0,-Math.PI/2,0)
    if(s<0)grip.push(part(-.146,.10,.045,.112,.018,.002,0x242628,M.SIGN,left,'box',15))
    for(let i=0;i<5;i++){
      add(grip,s*.122,.148,.064+.008*i,.028,.002,.003,i===0?0xc2b7ac:carbon,M.DEVICE,rot(0,.27,s*.14),'box')
    }
    add(grip,s*.151,.044,.035,.017,.089,.21,carbon)
    for(let i=0;i<6;i++){
      add(grip,s*.162,.045,-.035+i*.027,.012,.074,.013,rubber,M.WIRE,rot(-.32))
    }
    for(const z of [-.064,.126])bolt(grip,.113*s,.1458,z,.0058,slope)
    for(const z of [-.036,.123])bolt(grip,.041*s,.1765,z,.0037)
    add(grip,s*.077,.038,-.185,.037,.036,.235,iron)
    add(grip,s*.145,-.035,.13,.048,.077,.31,rubber,M.WIRE)
    for(const line of [-1,1]){
      const route=[vec(.11*s,.032+line*.014,-.122),vec(.177*s,.028+line*.015,-.052),vec(.182*s,.005+line*.014,.117),vec(.143*s,-.013+line*.013,.195)]
      for(let j=1;j<route.length;j++){
        grip.push(link(route[j-1],route[j],.014,line>0?copper:carbon,M.DEVICE,'drum'))
        add(grip,...route[j].toArray(),.015,.015,.015,copper,M.DEVICE,ID,'ball')
      }
    }
    add(grip,.071*s,.107,.229,.083,.086,.128,iron,M.DEVICE,rot(0,0,-.33*s))
    add(grip,.081*s,.146,.231,.06,.02,.119,paint,M.DEVICE,rot(0,0,-.33*s))
    add(grip,.085*s,.139,.252,.069,.032,.014,rubber,M.WIRE,rot(0,0,-.33*s))
    add(grip,.084*s,.134,.218,.027,.021,.063,rubber,M.DEVICE)
    add(grip,.092*s,.148,.215,.014,.007,.055,light,lamp)
  }
  add(grip,0,.114,.234,.095,.064,.125,carbon)
  add(grip,0,.149,.233,.091,.009,.092,0xc58b3e,M.STRIPE,ID,'box')
  for(let j=0;j<3;j++)add(grip,-.143,.085,-.037+j*.029,.01,.014,.02,light,lamp,rot(0,0,-.18))
  add(grip,-.116,.065,-.124,.016,.036,.035,carbon)
  add(grip,0,.128,-.326,.051,.041,.046,carbon)
  add(grip,0,.153,-.326,.008,.016,.012,light,lamp)
  // The front end, which glows when the cutter gets hot.
  for(const a of [...grip,...rails])if(a.p.z<-.38&&(a.shape==='barrel'||a.color===paint))a.muzzle=true
  return {grip,coils,rails,meter}
}
export class Device {
  constructor() {
    this.batch=new Batch()
    this.gun=new RotaryGun()
    Object.assign(this,casing())
    this.x=this.y=this.z=this.pitch=this.recoil=this.drop=0
    this.flex=this.load=0
    this.shift=0
    this.last=0
  }
  landing(energy,point,player){
    if(player.flying||!player.grounded||!(energy>2))return
    const distance=point.distanceTo(player.eye)
    if(distance>=62)return
    const scale=clamp(Math.sqrt(energy/900),0,1.3)*(1-distance/62)**2
    // At most a few centimetres of grip compliance. Never modify Player.
    this.load=Math.max(this.load,.038*scale)
  }
  fire(kind){
    if(kind==='auto'){
      this.gun.fire()
      this.recoil=.026
      this.pitch=.025
    }else{
      this.recoil=.062
      this.pitch=.079
    }
  }
  update(dt,t,aspect,player,arena) {
    const held=!!arena.held,tool=player.weapon
    const heat=!held&&tool===CUTTER?arena.cutterHeat??0:0,spent=heat>0&&arena.cutterHot
    const lightColor=held?CYAN:spent?ember:TOOLS[tool].color
    if(this.last!==tool)this.drop=.109
    this.last=tool
    const sprint=clamp(player.velocity.length()/48,0,1)
    this.x=damp(this.x,clamp(-player.dx*1.6,-.032,.032),12,dt)
    this.y=damp(this.y,clamp(-player.dy*1.35,-.03,.03),12,dt)
    this.drop=damp(this.drop,0,12,dt)
    this.recoil=damp(this.recoil,0,18,dt)
    this.pitch=damp(this.pitch,0,14,dt)
    this.flex=damp(this.flex,this.load,34,dt)
    this.load=damp(this.load,0,14,dt)
    this.shift=damp(this.shift,held||arena.beam?.x!=null?1:0,12,dt)
    const walk=player.flying?0:sprint
    const sway=Math.cos(t*2.6)*.003
    const compact=clamp(1.38-aspect,0,1)
    const wide=clamp((aspect-1.42)*2.8,0,1)
    const origin=vec(Math.min(.373,aspect*.22+.102)+.009*wide+this.x+Math.sin(t*8)*walk*.048,
      -.343-.009*wide-.091*compact-this.drop+sway+this.y-.047*sprint+Math.sin(t*16)*walk*.024-this.flex,
      -.629-.024*wide+this.recoil-.024*this.shift-.11*compact)
    const q=rot(.084+this.pitch+sway-this.flex*.43,-this.x+.216, .035+this.x*2-sprint*.125)
    const batch=this.batch
    batch.reset()
    batch.pose={p:origin,q}
    if(TOOLS[tool].reach){
      this.handTools??=new MeleeModels()
      const state=arena.melee?.kind===TOOLS[tool].icon?arena.melee:null
      this.handTools.draw(batch,TOOLS[tool].icon,origin,q,dt,t,{...state,aspect})
      return batch
    }
    if(tool===4){
      this.gun.draw(batch,origin,q,dt,arena)
      return batch
    }
    if(tool===SHOTGUN){
      this.shotgun??=new ShotgunModel()
      return this.shotgun.draw(batch,origin,q,dt*(player.rate??1),arena,aspect)
    }
    if(tool===CHARGES&&!held){
      this.charges??=new ChargesModel()
      return this.charges.draw(batch,origin,q,arena,aspect)
    }
    const hot=heat>.05&&hotSteel(heat)
    const draw=(items,shift=0,count=items.length,tint=lightColor)=>{
      const pos=vec(0,0,shift).applyQuaternion(q).add(origin)
      for(let i=0;i<items.length;i++){
        const a=items[i],glows=hot&&a.muzzle
        batch.add(a.shape,a.p.clone().applyQuaternion(q).add(pos),a.s,quat().multiplyQuaternions(q,a.q),
          glows?hot:a.color===light?(i<count?tint:rubber):a.color,i<count?a.mat:M.WIRE,glows?3+(a.param&8):a.param)
      }
    }
    draw(this.grip)
    draw(this.coils,.15*this.recoil)
    draw(this.rails,this.recoil*.62-.055*this.shift)
    // Full means ready. The cutter loses one lamp after the other and gets them back as it cools.
    const ready=heat?1-heat:1-arena.cooldowns[tool]/(TOOLS[tool].cooldown||1)
    draw(this.meter,0,Math.round(ready*this.meter.length),spent?TOOLS[tool].color:lightColor)
    return batch
  }
}

