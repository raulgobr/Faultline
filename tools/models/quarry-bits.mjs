import {F,SIDES,TAU} from './docks-parts.mjs'

// Small things on the machines of the quarry in a few triangles each. The ones of the
// kit are made for a look from a hand's breadth away and weigh ten times as much.
export const mirror=(m,x,y,z)=>m.beam(F.BLACK,[x*.9,y,z],[x,y,z-.04],.04).box(F.BLACK,x,y-.1,z-.05,.3,.62,.09,.03).slab(F.REFLECTOR,x,y-.1,z-.002,.25,.54,.008)
export const beacon=(m,x,y,z)=>m.drum(F.BLACK,x,y+.03,z,.09,.06,8).drum(F.AMBER_LENS,x,y+.14,z,.075,.17,8)
export const antenna=(m,x,y,z,h=1.2)=>m.beam(F.BLACK,[x,y,z],[x+.06,y+h,z+.12],.018)
export const bottle=(m,x,y,z)=>m.drum(F.RED,x,y+.27,z,.085,.5,9).drum(F.BLACK,x,y+.56,z,.035,.1,6)
// A cover on a side wall, `s` its way out along x.
export const cover=(m,s,x,y,z,w=.7,h=.5)=>{
  m.box(F.OWN,s*x,y,z,.03,h,w,.012)
  for(const k of SIDES)m.slab(F.DARK_STEEL,s*(x+.02),y+h*.32*k,z-w*.4,.012,.09,.05)
  return m.slab(F.BLACK,s*(x+.022),y,z+w*.36,.014,.13,.06)
}
export function fan(m,x,y,z,r=.6){
  m.spin(F.BLACK,[[r,-.03],[r,.05],[r-.05,.05],[r-.05,-.03]],14,x,y,z).drum(F.DARK_STEEL,x,y+.02,z,.14,.06,8)
  for(let i=0;i<8;i++){const a=i/8*TAU;m.beam(F.DARK_STEEL,[x,y+.03,z],[x+Math.cos(a)*r,y+.03,z+Math.sin(a)*r],.02)}
  return m.drum(F.GAP,x,y-.02,z,r-.05,.02,14)
}
