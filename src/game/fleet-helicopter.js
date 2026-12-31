import {MAT as M,ID,rot,part} from './common.js'
import {HELI,LAMP} from './helicopter-shapes.js'

// The armed helicopter: collision volumes, joints and lamps around the pieces
// that tools/models/heli.mjs has modelled. The colours are those of the city's
// forces; airframe.js replaces them for the machines that wait for the player.
const SHELL=0x505c5c,ARMOR=0x626c66,SHADOW=0x323d40,SAND=0xb9a777
const STEEL=0x9ea5a8,GLASS=0x193043,BLADE=0x1b2024,FACE=0xb98a6c
const FLASH=0xff241d,LIT=0xffefcb,STARBOARD=0x45ec98
const SIDES=[-1,1],HALF_HEIGHT=1.85,ALONG=rot(Math.PI*.5)

export function helicopter(m){
  const {u,box,joint,muzzle,flash}=m
  const piece=(name,color,mat=M.PLAIN)=>{
    const [p,s]=HELI[name]
    return box(...p,...s,color,mat,ID,name)
  }
  // Seen through glass or open doors only, so it leaves early.
  const fine=(...a)=>{const made=piece(...a);made.near=true;return made}
  body(m.hull)
  piece('heliSkin',SHELL)
  piece('heliTrim',ARMOR)
  piece('heliDark',SHADOW)
  piece('heliMarks',SAND)
  piece('heliRoom',SHELL)
  fine('heliDesk',SHADOW)
  u.pilot=[fine('heliCrew',FACE)].map(a=>({a,s:a.s.clone()}))
  // Close by, effects-flight.js draws the panes as clear glass over the crew.
  piece('heliGlass',GLASS,M.GLASS).far=true
  lamps(box,flash)
  u.doors=SIDES.map(side=>{
    const door=joint(side*1.709,2.033,-.097,()=>piece(side<0?'heliDoorGunL':'heliDoorGunR',SHADOW))
    door.side=side
    return door
  })
  u.tailRotor=joint(.413,3.57,8.24,()=>piece('heliFan',BLADE))
  u.blades=[]
  u.rotor=joint(0,4.145,0,()=>{
    piece('heliHead',SHADOW)
    const [,size]=HELI.heliBlade
    for(let n=0;n<4;n++){
      const a=n*Math.PI*.5
      u.blades.push([box(Math.sin(a)*4.09,4.158,Math.cos(a)*4.09,...size,BLADE,M.PLAIN,rot(0,a,.068),'heliBlade')])
    }
  })
  // Independent stabilized chin turret.
  u.recoil=.079
  u.turret=joint(0,1.032,-4.246,()=>{
    piece('heliTurret',SHADOW)
    u.gun=joint(0,.969,-4.246,()=>{
      piece('heliGun',SHADOW)
      muzzle(0,.969,-5.742)
    })
  })
  // Seen against the sky, so its close-up lasts 34 metres instead of 24.
  u.closer=1.42
  // The simple renderer has no baked shapes. The live blades turn there too.
  u.plain=[...plainHelicopter(),...u.blades.flat()]
}

// What other bodies hit: cabin, nose, engines, boom, fin, wings, wheels, gun,
// mast, stabilizer and pods.
function body(hull){
  hull(0,1.93,-.358,2.58,2.217,5.808,49)
  hull(0,1.898,-3.69,2.229,1.821,2.086,17)
  hull(0,3.126,.223,2.437,.841,3.232,18)
  hull(0,2.109,4.76,.927,.951,6.418,8,rot(-.136))
  hull(0,3.347,8.094,.235,2.057,1.027,2,rot(.339))
  hull(0,1.325,-.727,5.502,.385,1.174,4)
  hull(0,.388,-2.61,2.641,.736,.629,2)
  hull(0,1.789,-4.961,1.204,.811,.642,1)
  hull(0,3.951,0,.645,.775,.645,1.2)
  hull(0,2.428,6.312,3.663,.127,.862,.6)
  for(const side of SIDES)hull(side*2.482,.847,-.842,.655,.655,1.95,1.2)
}
function lamps(box,flash){
  const [x,y,z]=LAMP.p,wide=LAMP.r*2
  box(x,y,z,wide,.03,wide,LIT,M.GLOW,ALONG,'drum')
  for(const side of SIDES)box(side*3.2,1.335,-.42,.05,.06,.15,side<0?FLASH:STARBOARD,M.GLOW,ID,'ball')
  flash(0,4.67,8.94,.08,.1,.12,FLASH,2)
  flash(0,3.66,1.55,.13,.1,.13,FLASH,3)
}

// The same in the few boxes and drums of the simple renderer.
function plainHelicopter(){
  const list=[],add=(x,y,z,sx,sy,sz,c,q=ID,shape='box',m=M.PLAIN)=>{list.push(part(x,y-HALF_HEIGHT,z,sx,sy,sz,c,m,q,shape))}
  add(0,1.95,-.3,2.62,2.2,5,SHELL)
  add(0,1.55,-3.7,2.1,1.1,2.4,ARMOR)
  add(0,2.45,-3.4,1.9,.9,1.5,GLASS,rot(-.3),'box',M.GLASS)
  add(0,3.2,.3,2.6,.8,3.3,ARMOR)
  add(0,2.35,5.2,.9,.9,6.4,SHELL,rot(-.09))
  add(0,3.3,8.2,.2,2.7,1,ARMOR,rot(.35))
  add(0,2.43,6.3,3.66,.1,.86,ARMOR)
  add(0,1.42,-.78,6.3,.16,1.2,ARMOR)
  add(0,3.8,0,.4,.8,.4,STEEL,ID,'drum',M.METAL)
  add(0,.97,-4.9,.2,1.6,.2,SHADOW,ALONG,'drum')
  for(const side of SIDES){
    add(side*1.33,1.92,.26,.04,1.7,1.9,0x101419)
    add(side*2.482,.847,-.84,.65,1.95,.65,SHADOW,ALONG,'drum')
    add(side*1.312,.335,-2.552,.67,.25,.67,0x15181c,rot(0,0,Math.PI*.5),'drum')
  }
  for(const turn of [.4,.4+Math.PI*.5])add(.43,3.57,8.24,.06,2.8,.17,BLADE,rot(turn))
  add(0,.3,5.42,.17,1.4,.17,SHADOW,rot(.2))
  return list
}
