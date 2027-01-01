import {F,bag,pair,box,face,prism,rod,beam,boarded,ribbed,dice,range,sides,disc,hoop} from './goldfield-tools.mjs'

// The great barns: walls of upright boards on a stone foot, the end under the
// broken roof with its hay door, door leaves with a white cross, roof sheets, the
// ventilator on the ridge.
export const WALL={w:6,h:4.4,t:.16}
// The end of a barn above its walls: half widths and heights of the broken roof.
export const END={w:13,low:3,high:1.9,k:.62,t:.16}
const Z=WALL.t/2
export const slant=x=>{
  const a=Math.abs(x),h=END.w/2,s=h*END.k
  return a>s?END.low*(h-a)/(h-s):END.low+END.high*(1-a/s)
}

function wall(close){
  const {w,h}=WALL,b=bag(),foot=.55
  b.put(F.OWN,box(0,h/2,0,w,h,WALL.t,'nf'))
  boarded(b,close?F.WOOD_TINT:F.OWN,w,foot,Z,()=>h,{close,pitch:close?.28:.56,batten:close?.055:.075})
  b.put(F.WHITE,box(0,h-.13,Z+.025,w,.22,.05,'n'))
  if(!close){
    b.put(F.STONE,box(0,foot/2,Z+.03,w,foot,.08,'nb'))
    return b.put(F.WOOD,box(0,h/2,-Z-.004,w,h,.01,'flrtb'))
  }
  // Field stones, none like its neighbour, with a sill of concrete on them.
  const roll=dice(77)
  b.put(F.STONE,box(0,foot/2,Z+.004,w,foot,.012,'nb'))
  for(const [y,k] of [[.14,.27],[.4,.24]])for(let x=-w/2;x<w/2-.04;){
    const wide=Math.min(w/2-x,.28+roll()*.5),out=.03+roll()*.03
    b.put(F.STONE,prism([[x+.012,y-k/2+.01],[x+wide-.012,y-k/2+.012],[x+wide-.02,y+k/2-.012],[x+.02,y+k/2-.01]],Z,Z+out,'n'))
    x+=wide
  }
  b.put(F.CONCRETE,box(0,foot+.02,Z+.03,w,.07,.1,'n'))
  // The frame that one sees from inside: posts, rails and a brace each way.
  b.put(F.WOOD,box(0,h/2,-Z-.004,w,h,.01,'flrtb'),...range(4,i=>box(-w/2+(i+.5)*w/4,h/2,-Z-.09,.16,h,.16,'f')),
    ...[.3,2.2,h-.14].map(y=>box(0,y,-Z-.06,w,.14,.1,'f')),...sides.map(s=>beam([s*w*.12,.35,-Z-.06],[s*w*.37,2.1,-Z-.06],.1,.1)))
  return b
}

// The gable over a wall of 13 m, with the hay door in the middle.
const HAY={x:0,y:1.55,w:1.7,h:2.1}
function end(close){
  const {w,low,high,k}=END,b=bag(),s=w/2*k
  const outline=[[-w/2,0],[w/2,0],[s,low],[0,low+high],[-s,low]]
  boarded(b,close?F.WOOD_TINT:F.OWN,w,0,Z,slant,{close,pitch:close?.28:.56,batten:close?.055:.075,holes:[HAY]})
  b.put(F.WOOD,prism(outline,-Z,-Z+.01,'fs'))
  // The dark loft behind the open hatch, and the first bale in it.
  b.put(F.GAP,box(HAY.x,HAY.y,Z-.1,HAY.w,HAY.h,.02,'nlrtb'))
  b.put(F.SAND,box(HAY.x-.2,HAY.y-HAY.h/2+.36,Z-.02,1.1,.7,.12,'nb'))
  // White boards along the edges of the roof, and around the hatch.
  const rim=(a,c,d=.24)=>{
    const dx=c[0]-a[0],dy=c[1]-a[1],l=Math.hypot(dx,dy),n=[-dy/l,dx/l],o=n[1]>0?-1:1
    b.put(F.WHITE,prism([a,c,[c[0]+n[0]*o*d,c[1]+n[1]*o*d],[a[0]+n[0]*o*d,a[1]+n[1]*o*d]],Z,Z+.05,'n'))
  }
  rim([w/2,0],[s,low]);rim([s,low],[0,low+high]);rim([-s,low],[-w/2,0]);rim([0,low+high],[-s,low])
  const {x,y}=HAY,hw=HAY.w/2,hh=HAY.h/2
  b.put(F.WHITE,...sides.map(k=>box(x+k*(hw+.07),y,Z+.03,.14,HAY.h+.28,.07,'n')),...sides.map(k=>box(x,y+k*(hh+.07),Z+.032,HAY.w+.28,.14,.07,'n')))
  // The hatch stands open to both sides, white crosses on red.
  for(const k of sides){
    const cx=x+k*(hw*1.5+.17),t=close?.05:.04
    b.put(close?F.WOOD_TINT:F.OWN,box(cx,y,Z+.05,hw-.02,HAY.h,t,'n'))
    b.put(F.WHITE,box(cx,y+hh-.07,Z+.08,hw-.02,.12,.03,'n'),box(cx,y-hh+.07,Z+.08,hw-.02,.12,.03,'n'))
    if(close)b.put(F.WHITE,...sides.map(q=>beam([cx-hw*.42,y-q*(hh-.14),Z+.08],[cx+hw*.42,y+q*(hh-.14),Z+.08],.09,.03)))
      .put(F.DARK_STEEL,...[-.7,.7].map(v=>box(x+k*(hw+.24),y+v,Z+.1,.44,.05,.012,'n')))
  }
  // The beam with its hook and rope, over the hatch.
  b.put(F.WOOD,box(0,low+.62,Z+.65,.18,.2,1.5),beam([0,low+.05,Z+.02],[0,low+.55,Z+.7],.12,.12))
  if(close){
    b.put(F.DARK_STEEL,hoop(0,low+.38,Z+1.2,.09,.018,12,5)).put(F.ROPE,rod([.08,low+.36,Z+1.2],[.08,.2,Z+1.2],.014,5),rod([-.08,low+.36,Z+1.2],[-.08,1.4,Z+1.2],.014,5))
    // Slats in the tip let the hay breathe.
    b.put(F.GAP,box(0,low+high-.95,Z+.01,.9,.5,.02,'n')).put(F.WHITE,...range(5,i=>face([-.45,low+high-1.17+i*.1,Z+.055],[.45,low+high-1.17+i*.1,Z+.055],[.45,low+high-1.09+i*.1,Z+.02],[-.45,low+high-1.09+i*.1,Z+.02])),
      ...sides.map(k=>box(k*.49,low+high-.95,Z+.03,.08,.58,.06,'n')))
  }
  return b
}

// One leaf of the great doors, hinged at x=-w/2. Both faces are seen.
export const LEAF={w:2.3,h:3.6,d:.12}
function leaf(close){
  const {w,h}=LEAF,b=bag(),fin=close?F.WOOD_TINT:F.OWN
  b.put(fin,box(0,h/2,0,w,h,.05))
  if(close)for(let i=1;i<8;i++)b.put(F.GAP,...sides.map(s=>box(-w/2+i*w/8,h/2,s*.0265,.009,h,.002,'lrtb'+(s>0?'n':'f'))))
  for(const s of sides){
    const z=s*.045,skip=s>0?'n':'f'
    b.put(F.WHITE,box(0,h-.09,z,w,.18,.04,skip),box(0,.09,z,w,.18,.04,skip),box(0,h*.52,z,w,.16,.04,skip),...sides.map(k=>box(k*(w/2-.08),h/2,z,.16,h,.04,skip)),
      beam([-w/2+.14,.16,z],[w/2-.14,h*.52-.06,z],.14,.036),beam([-w/2+.14,h*.52+.06,z],[w/2-.14,h-.16,z],.14,.036))
  }
  if(close)b.put(F.DARK_STEEL,...[.45,h-.45].map(y=>box(-w/2+.42,y,.07,.84,.07,.014,'n')),...[.45,h-.45].map(y=>rod([-w/2-.02,y-.09,.05],[-w/2-.02,y+.09,.05],.03,7,true)),
    box(w/2-.2,1.35,.07,.05,.34,.02),rod([w/2-.2,1.24,.1],[w/2-.2,1.46,.1],.014,6))
  return b
}

// A slope or a wall of sheet steel: x along the eave, y up, z out of it.
export const SHEET={w:6,h:5,t:.1}
function sheet(close){
  const {w,h}=SHEET,b=bag()
  if(!close){
    ribbed(b,F.TINT,w,-h/2,h/2,.045,{pitch:.5,rise:.05,top:.07,side:.05})
    return b.put(F.GALVANISED,box(0,0,.02,w,h,.04,'f'))
  }
  ribbed(b,F.TINT,w,-h/2,h/2,.045)
  b.put(F.GALVANISED,box(0,0,.03,w,h,.02,'f'))
  // Purlins below, laps every two metres with their screws.
  b.put(F.WOOD,...range(5,i=>box(0,-h/2+.3+i*(h-.6)/4,-.06,w-.4,.08,.16,'f')))
  for(const y of [-h/2+.12,-h/6,h/6,h/2-.12])for(let x=-w/2+.06;x<w/2;x+=.5)b.put(F.STEEL,box(x,y,.05,.022,.022,.012,'n'))
  for(const y of [-h/6-.08,h/6-.08])b.put(F.GAP,box(0,y,.0465,w,.008,.002,'nlrtb'))
  // The edge of the sheet as one sees it from below the eave.
  b.put(F.TINT,box(0,-h/2+.006,.03,w,.012,.06,'n'))
  return b
}
// Bent sheet over the ridge, along x, one metre of it.
const CAP={w:3,h:.16,d:.7}
function cap(close){
  const b=bag(),{w,h,d}=CAP
  for(const s of sides){
    const p=[[-w/2,h/2,0],[-w/2,-h/2,s*d/2],[w/2,-h/2,s*d/2],[w/2,h/2,0]]
    b.put(F.TINT,face(...(s>0?p:p.reverse())))
    b.put(F.TINT,box(0,-h/2-.015,s*d/2,w,.04,.012))
  }
  if(close)for(let i=0;i<6;i++)for(const s of sides)b.put(F.STEEL,box(-w/2+.25+i*.5,-h/2+.05,s*(d/2-.09),.03,.02,.03))
  return b
}
// The ventilator that rides on the ridge: louvres, a small roof and a cock that
// tells the wind.
const VENT={w:1.5,h:3.4,d:1.5}
function vent(close){
  const b=bag(),y0=.35,h=1.15
  b.put(F.WHITE,box(0,y0-.25,0,1.36,.7,1.36,'tb'),box(0,y0+h+.12,0,1.5,.12,1.5))
  for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])b.put(F.WHITE,box(x*.55,y0+h/2,z*.55,.16,h,.16))
  b.put(F.GAP,box(0,y0+h/2,0,1,h,1,'tb'))
  if(close)for(let k=0;k<4;k++)b.with(bag().put(F.WHITE,...range(7,i=>face([-.48,y0+.03+i*.16,.6],[.48,y0+.03+i*.16,.6],[.48,y0+.15+i*.16,.51],[-.48,y0+.15+i*.16,.51]))),m=>m.turned(1,k*Math.PI/2))
  else b.put(F.WHITE,box(0,y0+h*.5,0,1.06,.1,1.06),box(0,y0+h*.2,0,1.06,.1,1.06),box(0,y0+h*.8,0,1.06,.1,1.06))
  const top=y0+h+.18,tip=top+.75
  for(let k=0;k<4;k++)b.with(bag().put(F.TINT,face([-.82,top,.82],[.82,top,.82],[0,tip,0])),m=>m.turned(1,k*Math.PI/2))
  b.put(F.TINT,box(0,top,0,1.64,.04,1.64))
  // The cock.
  const y=tip+.7
  b.put(F.DARK_STEEL,rod([0,tip-.06,0],[0,y+.06,0],.018,5),beam([-.42,y-.28,0],[.42,y-.28,0],.02,.02),beam([0,y-.28,-.42],[0,y-.28,.42],.02,.02))
  b.put(F.COPPER,prism([[-.34,y+.1],[-.26,y+.02],[.06,y],[.2,y+.12],[.3,y+.3],[.36,y+.27],[.3,y+.4],[.2,y+.42],[.14,y+.24],[-.04,y+.16],[-.2,y+.36],[-.36,y+.34]].reverse(),-.012,.012))
  return b
}

export function* barns(){
  const {w,h,t}=WALL
  yield* pair('farmWall',[0,h/2,0],[w,h,t],wall,{shade:{reach:.12,strength:.3}})
  yield* pair('farmEnd',[0,(END.low+END.high)/2,0],[END.w,END.low+END.high,t],end,{shade:{reach:.2,strength:.4}})
  yield* pair('farmLeaf',[0,LEAF.h/2,0],[LEAF.w,LEAF.h,LEAF.d],leaf,{shade:{reach:.12,strength:.4}})
  yield* pair('farmSheet',[0,0,.05],[SHEET.w,SHEET.h,SHEET.t],sheet,{shade:false})
  yield* pair('farmCap',[0,0,0],[CAP.w,CAP.h,CAP.d],cap,{shade:false})
  yield* pair('farmVent',[0,VENT.h/2,0],[VENT.w,VENT.h,VENT.d],vent,{shade:{reach:.3,strength:.7}})
}
export {disc}
