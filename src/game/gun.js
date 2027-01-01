import {vec,quat,rot,part,ID,MAT as M,TAU,damp,clamp} from './common.js'

const iron=0x363c42, black=0x191d22, titanium=0x899296, satin=0x64696a
const tan=0x978264, olive=0x64634e, brass=0xb48b51, soot=0x101419
const axial=rot(Math.PI/2),wide=rot(0,0,Math.PI/2)

// Steel that gets hot: dark, straw-coloured, red, orange. Parts with the finish 3 glow in it,
// see materials/device.js.
export function hotSteel(heat){
  const t=clamp((heat-.12)*1.2,0,1)
  return ((48+204*t)<<16)|((49+20*t)<<8)|(51-34*t)
}

// Distinct rotary model. The shroud, feed block and sight stay in the
// operator's hands while the inner cage and the barrels spool up independently.
export class RotaryGun {
  constructor(){
    const body=this.body=[],rotor=this.rotor=[],belt=this.belt=[],heat=this.heat=[]
    const piece=(arr,x,y,z,w,h,d,c,mat=M.DEVICE,q=ID,shape='trim')=>{
      const turned=shape==='barrel'||shape==='rod'||shape==='drum'
      const finish=arr===heat?3:c===tan||c===olive?2:c===titanium||c===satin||c===brass?1:0
      arr.push(part(x,y,z,w,h,d,c,mat,q,shape,finish+(turned?8:0)))
    }
    const shell=(z,r,length,color,arr=body,mat=M.DEVICE)=>piece(arr,0,0,z,r*2,length,r*2,color,mat,axial,'barrel')
    const box=(...args)=>piece(body,...args)
    const bolt=(x,y,z,q=ID,arr=body)=>{
      const n=vec(0,1,0).applyQuaternion(q)
      piece(arr,x,y,z,.017,.0028,.017,soot,M.WIRE,q,'drum')
      piece(arr,x+n.x*.001,y+n.y*.001,z+n.z*.001,.013,.004,.013,titanium,M.DEVICE,q,'drum')
      piece(arr,x+n.x*.003,y+n.y*.003,z+n.z*.003,.0078,.001,.0078,soot,M.WIRE,q,'rod')
    }
    shell(.048,.151,.51,black)
    shell(-.082,.154,.162,olive)
    for(const z of [-.205,-.181,-.012,.045,.144,.217])shell(z,.164,.015,satin)
    for(const z of [-.226,-.169,.057,.206])shell(z,.157,.005,brass)
    shell(-.553,.042,.75,iron,rotor)
    for(let i=0;i<6;i++){
      const a=i/6*TAU,x=Math.cos(a)*.078,y=Math.sin(a)*.078
      for(const [z,r,length,color] of [[-.533,.033,.718,satin],[-.42,.037,.308,iron],[-.829,.035,.126,black],[-.916,.039,.08,iron],[-.943,.04,.008,titanium]]){
        piece(rotor,x,y,z,r*2,length,r*2,color,M.DEVICE,axial,'barrel')
      }
      piece(heat,x,y,-.691,.069,.212,.069,iron,M.DEVICE,axial,'barrel')
      for(let j=0;j<4;j++)piece(rotor,x,y,-.343-j*.027,.078,.013,.078,black,M.WIRE,axial,'drum')
      const q=rot(0,0,a)
      piece(rotor,x*1.52,y*1.52,-.533,.017,.041,.37,iron,M.DEVICE,q)
      piece(rotor,x*1.62,y*1.62,-.646,.006,.032,.11,tan,M.DEVICE,q)
      bolt(Math.cos(a)*.137,Math.sin(a)*.137,-.309,rot(0,0,a-Math.PI/2),rotor)
    }
    for(const z of [-.754,-.719,-.351,-.309,-.257]){
      shell(z,.137,.025,z===-.309?tan:iron,rotor)
      shell(z+.013,.139,.004,titanium,rotor)
    }
    box(.012,.061,.17,.305,.22,.346,tan)
    box(.012,.168,.143,.274,.012,.337,soot,M.WIRE)
    box(.012,.172,.143,.264,.04,.33,iron)
    box(.012,.189,.126,.184,.013,.295,black)
    box(.012,.203,.127,.144,.016,.312,titanium)
    for(let i=0;i<13;i++)box(.012,.215,-.015+i*.023,.165,.016,.012,black,M.WIRE)
    for(const side of [-1,1]){
      const x=.012+.112*side
      for(const z of [.026,.145,.263])bolt(x,.192,z)
      box(.158*side,.091,.157,.026,.153,.288,olive)
      box(.173*side,.113,.148,.013,.059,.216,black)
      for(let i=0;i<9;i++)box(.181*side,.115,.058+i*.022,.006,.061,.009,satin,M.DEVICE,rot(.37))
      box(.154*side,-.013,.16,.073,.043,.423,black)
      for(const z of [-.08,-.033,.011]){
        piece(body,.145*side,.02,z,.045,.045,.06,titanium,M.DEVICE,wide,'drum')
      }
    }
    box(-.176,.021,.012,.22,.164,.21,iron)
    box(-.218,.101,.012,.143,.008,.209,soot,M.WIRE)
    box(-.218,.108,.012,.134,.021,.204,tan)
    box(-.218,.12,-.03,.099,.009,.063,black)
    box(-.218,.125,-.03,.084,.004,.046,0xbc8a44,M.STRIPE)
    for(const x of [-.268,-.174])for(const z of [-.066,.084])bolt(x,.1185,z)
    box(-.249,.055,.093,.11,.08,.019,black)
    // Open feed chute with linked brass cartridges and capped casings.
    for(let i=0;i<10;i++){
      const u=i*.17,x=-.28-.197*Math.sin(u),y=.04-.23*(1-Math.cos(u))
      for(const [z,r,len,c] of [[.013,.017,.145,brass],[.09,.018,.006,tan],[.093,.008,.009,black],[-.072,.013,.033,0x985139],[.034,.018,.018,iron]]){
        piece(belt,x,y,z,r*2,len,r*2,c,M.DEVICE,axial,'drum')
      }
    }
    // Rear sight guards and front post.
    for(const side of [-1,1]) {
      box(side*.052,.193,-.146,.014,.097,.022,iron)
      box(side*.052,.237,-.146,.018,.015,.029,titanium)
      bolt(side*.052,.18,-.135,axial)
      box(side*.052,.234,-.131,.007,.006,.003,0xc3cf8f,M.GLOW)
    }
    box(0,.141,-.15,.117,.037,.043,black)
    box(0,.212,-.15,.014,.051,.011,black)
    box(0,.239,-.15,.008,.006,.009,0xff7834,M.GLOW)
    box(0,.053,.331,.257,.152,.036,iron)
    box(0,.103,.353,.145,.02,.018,black)
    for(const x of [-.091,.091])box(x,.128,.281,.036,.13,.166,satin)
    this.speed=this.phase=this.kick=this.feed=0
  }
  fire(){this.kick=1; this.speed=Math.max(this.speed,14); this.feed=1}
  draw(batch,origin,q,dt,arena){
    const firing=arena.time-arena.lastRound<.15
    this.speed=damp(this.speed,firing?21:0,3.8,dt)
    this.phase=(this.phase+this.speed*dt)%TAU
    this.kick=damp(this.kick,0,18,dt)
    this.feed=damp(this.feed,0,27,dt)
    const drive=rot(0,0,this.phase)
    const driveQ=quat().multiplyQuaternions(q,drive)
    const pos=origin.clone().add(vec(.002,-.117,-.131+.029*this.kick))
    const render=(arr,turn,move,color=null)=>{
      const off=move.applyQuaternion(q).add(pos)
      for(const a of arr){
        batch.add(a.shape,a.p.clone().applyQuaternion(turn).add(off),a.s,
          quat().multiplyQuaternions(turn,a.q),color??a.color,a.mat,a.param)
      }
    }
    render(this.body,q,vec())
    render(this.rotor,driveQ,vec(0,0,.056*this.kick))
    render(this.heat,driveQ,vec(0,0,.056*this.kick),hotSteel(arena.heat))
    render(this.belt,q,vec(.022*this.feed,.005*this.feed,0))
  }
}
