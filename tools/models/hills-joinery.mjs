import {FINISH as F} from '../../src/game/finishes.js'
import {Bag,box,soft,face,prism,moulding,rod,pipe,field,disc,ball,turnedOn,dice,range,sides,outward} from './hills-tools.mjs'

// Windows and doors of the timber houses. Each sits on the outside of a wall:
// z=0 is the wall itself, x=0 the middle and y=0 the middle of the opening.
// Shutters and leaves are TINT and take the colour of the part.
export const WINDOW={w:1.05,h:1.35,d:.12},DOOR={w:1,h:2.06,d:.14}
const frame={p:[0,0,WINDOW.d/2],s:[WINDOW.w,WINDOW.h,WINDOW.d]}

// A cloth that hangs in folds, seen through the pane.
function curtain(x0,x1,y0,y1,z,finish,folds=2,gather=0){
  const bag=new Bag(),n=folds*2,at=(i,y)=>{
    const t=i/n,x=x0+(x1-x0)*t,pull=gather*Math.max(0,Math.sin((y1-y)/(y1-y0)*Math.PI))*t
    return [x-(x1-x0)*pull,y,z+(i%2?.006:0)]
  }
  const rows=gather?[y0,y0+(y1-y0)*.45,y1]:[y0,y1]
  for(let i=0;i<n;i++)for(let k=0;k<rows.length-1;k++)
    bag.put(finish,face(at(i,rows[k]),at(i+1,rows[k]),at(i+1,rows[k+1]),at(i,rows[k+1])))
  return bag
}
// Wood around the opening: sides, a head with a cap over it, a sill that slopes.
function casing(bag,w,h,{wide=.11,head=.13,cap=true,apron=true,out=.075}={}){
  const side=w/2+wide/2,top=h/2
  for(const s of sides)bag.put(F.WHITE,box(s*side,(top-h/2-.02)/2+.01,out/2,wide,h+.02,out,'nt'))
  bag.put(F.WHITE,box(0,top+head/2,out/2+.004,w+wide*2,head,out+.008,'n'))
  if(cap)bag.put(F.WHITE,moulding([[0,top+head+.05],[out+.055,top+head+.028],[out+.055,top+head+.012],[out+.02,top+head-.004]],-w/2-wide-.04,w/2+wide+.04,true))
  const y=-h/2
  bag.put(F.WHITE,moulding([[0,y+.012],[out+.075,y-.018],[out+.075,y-.05],[out+.03,y-.056],[0,y-.056]],-w/2-wide-.05,w/2+wide+.05,true))
  if(apron)bag.put(F.WHITE,box(0,y-.105,out*.35,w+wide*1.6,.1,out*.7,'n'))
}
// One sash: stiles, rails and the bars between its panes.
function sash(bag,x0,x1,y0,y1,z,{cols=3,rows=2,bottom=.05,top=.045,side=.045,d=.026,glass=F.WINDOW}={}){
  const w=x1-x0,h=y1-y0,x=(x0+x1)/2,y=(y0+y1)/2
  for(const s of sides)bag.put(F.WHITE,box(x+s*(w/2-side/2),y,z,side,h,d,'nbt'))
  bag.put(F.WHITE,box(x,y0+bottom/2,z,w-side*2,bottom,d,'nlrb'),box(x,y1-top/2,z,w-side*2,top,d,'nlrt'))
  const u=w-side*2,v=h-bottom-top,mid=y0+bottom+v/2
  for(let i=1;i<cols;i++)bag.put(F.WHITE,box(x-u/2+i*u/cols,mid,z,.02,v,d*.7,'nbt'))
  for(let i=1;i<rows;i++)bag.put(F.WHITE,box(x,y0+bottom+i*v/rows,z,u,.02,d*.7-.002,'nlr'))
  bag.put(glass,face([x-u/2,y0+bottom,z-d*.3],[x+u/2,y0+bottom,z-d*.3],[x+u/2,y1-top,z-d*.3],[x-u/2,y1-top,z-d*.3]))
}
// ---- shutters ----
function louvred(bag,x,w,h,z=.03){
  const d=.034
  for(const s of sides)bag.put(F.TINT,box(x+s*(w/2-.026),0,z,.052,h,d,'ntb'))
  for(const [y,k] of [[-h/2+.05,.1],[0,.07],[h/2-.04,.08]])bag.put(F.TINT,box(x,y,z,w-.1,k,d,'nlr'))
  bag.put(F.GAP,box(x,0,z-.012,w-.1,h-.1,.006,'nlrtb'))
  const slats=(from,to)=>{
    const n=Math.round((to-from)/.078),step=(to-from)/n
    for(let i=0;i<n;i++)bag.put(F.TINT,face([x-w/2+.05,from+i*step+.004,z+.012],[x+w/2-.05,from+i*step+.004,z+.012],[x+w/2-.05,from+(i+1)*step+.006,z-.008],[x-w/2+.05,from+(i+1)*step+.006,z-.008]))
  }
  slats(-h/2+.1,-.035);slats(.035,h/2-.08)
  bag.put(F.TINT,box(x+w*.02,-h*.24,z+.018,.014,h*.36,.012,'nlrtb'),box(x+w*.02,h*.24,z+.018,.014,h*.36,.012,'nlrtb'))
}
function boarded(bag,x,w,h,z=.022){
  bag.put(F.TINT,box(x,0,z,w,h,.024,'n')).put(F.GAP,...range(3,i=>box(x+(i-1)*w/4,0,z+.013,.008,h,.002,'nlrtb')))
  for(const s of sides)bag.put(F.TINT,box(x,s*h*.33,z+.02,w-.03,.085,.02,'nlr'))
  bag.put(F.TINT,face([x-w/2+.04,-h*.27,z+.026],[x-w/2+.12,-h*.29,z+.026],[x+w/2-.04,h*.27,z+.026],[x+w/2-.12,h*.29,z+.026]))
}
function panelled(bag,x,w,h,z=.026){
  bag.put(F.TINT,box(x,0,z-.004,w,h,.026,'n'))
  for(const [y,k] of [[-h*.24,h*.44],[h*.25,h*.4]])bag.put(F.GAP,box(x,y,z+.0095,w-.09,k,.002,'nlrtb')).put(F.TINT,field(x,y,z+.010,w-.11,k-.02,.016,.03))
}
const LEAF=.3,BESIDE=.18      // a shutter, and its middle from the edge of the casing
function shutters(bag,kind,w,h,wide){
  for(const s of sides){
    const x=s*(w/2+wide+BESIDE)
    kind(bag,x,LEAF,h+.12)
    // Hinges on the inner edge.
    for(const y of [-h*.36,h*.36])bag.put(F.BLACK,box(x-s*.115,y,.05,.09,.024,.012,'nlrb'))
  }
}
// ---- the four windows ----
function hung({cols=3,rows=2,low=rows,cloth=F.CREAM,kind,wide=.11,...more}){
  const bag=new Bag(),{w,h}=WINDOW
  casing(bag,w,h,{wide,...more})
  // The upper sash runs in front of the lower one.
  sash(bag,-w/2,w/2,-h/2+.005,.02,.026,{cols,rows:low,bottom:.075,top:.036})
  sash(bag,-w/2,w/2,-.016,h/2,.05,{cols,rows,bottom:.036,top:.05})
  for(const s of sides)bag.with(curtain(s*(w/2-.05),s*(w*.16),-h/2+.08,-.02,.0195,cloth,2,.22)).with(curtain(s*(w/2-.05),s*.12,.022,h/2-.05,.0435,cloth,2))
  bag.put(F.BRASS,box(0,.006,.062,.055,.014,.02,'nlrb'))
  if(kind)shutters(bag,kind,w,h,wide)
  return bag
}
// Turned so that it looks at whoever stands before the house.
const outside=mesh=>outward(mesh,[mesh.v[0][0],-9,-9])
// A box with geraniums under the sill, on iron brackets.
function flowers(bag){
  const {w,h}=WINDOW,roll=dice(77),y=-h/2-.2
  bag.put(F.TINT,box(0,y,.2,w+.1,.17,.2,'t'),box(0,y+.09,.305,w+.14,.03,.02,'n')).put(F.SOIL,box(0,y+.07,.2,w+.06,.01,.17,'nlrb'))
  for(const s of sides)bag.put(F.BLACK,box(s*.38,y-.1,.17,.02,.03,.24,'nt'))
  for(let i=0;i<24;i++){
    const x=(roll()-.5)*w,z=.2+(roll()-.5)*.2,r=.045+roll()*.03,up=y+.1+roll()*.12,a=roll()*6.3,c=Math.cos(a)*r,d=Math.sin(a)*r,t=(roll()-.3)*r
    bag.put(F.LEAF,outside(face([x-c,up-t,z-d],[x+d,up-r*.4,z-c],[x+c,up+t,z+d],[x-d,up+r*.7,z+c])))
  }
  for(let i=0;i<14;i++){
    const x=(roll()-.5)*w*.96,up=y+.19+roll()*.1,z=.24+(roll()-.5)*.17,r=.03+roll()*.016,t=roll()*1.5
    bag.put(i%4?F.RED:F.WHITE,face(...range(4,k=>[x+Math.cos(t+k*1.571)*r,up+Math.sin(t+k*1.571)*r,z])),face(...range(4,k=>[x+Math.cos(t+k*1.571)*r,up+.012,z-Math.sin(t+k*1.571)*r])))
  }
}
// Two tall lights that open outward, with bars like a farmhouse kitchen.
function casement(cols){
  const bag=new Bag(),{w,h}=WINDOW,u=w/cols
  casing(bag,w,h,{wide:.08,head:.1,cap:false,out:.07})
  bag.put(F.BRICK,...range(9,i=>box(-.56+i*.14,h/2+.16,.02,.128,.15,.05,'n')))
  for(let i=0;i<cols;i++){
    const x=-w/2+i*u
    sash(bag,x+.008,x+u-.008,-h/2+.008,h/2-.008,.036,{cols:1,rows:1,bottom:.05,top:.05,side:.05,d:.04})
    bag.put(F.BRASS,box(x+(i%2?.045:u-.045),-.05,.064,.016,.1,.02,'n'))
    if(i)bag.put(F.WHITE,box(x,0,.036,.03,h,.05,'nbt'))
  }
  // A blind, half way down.
  const low=.12
  bag.put(F.CREAM,face([-w/2+.06,low,.026],[w/2-.06,low,.026],[w/2-.06,h/2-.05,.026],[-w/2+.06,h/2-.05,.026])).put(F.WHITE,box(0,low,.028,w-.12,.024,.008,'n'))
  for(let y=low+.06;y<h/2-.06;y+=.06)bag.put(F.GREY,box(0,y,.0268,w-.12,.004,.0012,'nlrtb'))
  return bag
}
function plain(bag=new Bag(),shutter=true,out=.07){
  const {w,h}=WINDOW,wide=.11
  bag.put(F.WHITE,box(0,0,out/2,w+wide*2,h+wide*2.2,out,'n'),box(0,-h/2-.03,out*.9,w+.3,.05,.12,'n')).put(F.WINDOW,box(0,0,out+.004,w-.02,h-.02,.006,'nlrtb'))
  bag.put(F.WHITE,box(0,0,out+.011,w,.05,.012,'nlr'),box(0,0,out+.0105,.03,h,.01,'ntb'))
  if(shutter)for(const s of sides)bag.put(F.TINT,box(s*(w/2+wide+BESIDE),0,.024,LEAF,h+.12,.048,'n'))
  return bag
}

// ---- doors ----
const leaf={p:[0,0,DOOR.d/2],s:[DOOR.w,DOOR.h,DOOR.d]}
function lantern(bag,x,y){
  bag.put(F.BLACK,box(x,y,.03,.09,.2,.02,'n'),box(x,y+.09,.09,.02,.02,.12,'n'),prism([[x-.07,y+.05],[x+.07,y+.05],[x+.02,y+.11],[x-.02,y+.11]],.075,.215),box(x,y-.13,.145,.1,.02,.1,'n'))
    .put(F.LAMP,box(x,y-.035,.145,.045,.13,.045,'t')).put(F.CLEAR,box(x,y-.035,.145,.095,.17,.095,'tb'))
  for(const s of sides)for(const t of sides)bag.put(F.BLACK,box(x+s*.048,y-.035,.145+t*.048,.01,.17,.01,'tb'))
}
function doorFrame(bag,w,h,glass=true){
  const out=.115,wide=.13
  for(const s of sides)bag.put(F.WHITE,box(s*(w/2+wide/2),-.01,out/2,wide,h+.04,out,'nt'),box(s*(w/2+wide*.5),-h/2+.12,out/2+.01,wide+.025,.24,out+.01,'nb'),box(s*(w/2+wide*.5),0,out+.004,wide*.5,h*.8,.012,'n'))
  bag.put(F.WHITE,box(0,h/2+.13,out/2+.004,w+wide*2,.24,out+.01,'n'),
    moulding([[0,h/2+.31],[out+.1,h/2+.285],[out+.1,h/2+.26],[out+.05,h/2+.235],[out+.02,h/2+.22]],-w/2-wide-.07,w/2+wide+.07,true))
  // A light over the door.
  if(glass)bag.put(F.WINDOW,box(0,h/2+.125,out+.008,w-.06,.13,.004,'nlrtb')).put(F.WHITE,...range(4,i=>box(-w/2+.03+(i+.5)*(w-.06)/4-(w-.06)/8,h/2+.125,out+.012,.016,.13,.012,'ntb')))
  bag.put(F.ALUMINIUM,box(0,-h/2-.005,.09,w,.03,.17,'nb')).put(F.STONE,box(0,-h/2-.05,.12,w+.3,.07,.26,'nb'))
}
function handle(bag,x,z){
  bag.put(F.BRASS,box(x,-.03,z+.006,.055,.27,.012,'n'),ball(x,.0,z+.055,.03,7,4),rod([x,0,z],[x,0,z+.04],.012,6),box(x,.1,z+.014,.035,.035,.008,'n'))
}
// Six raised fields, two of them glazed, with everything that hangs on a door.
function front(){
  const bag=new Bag(),{w,h}=DOOR,z=.055
  doorFrame(bag,w,h)
  bag.put(F.TINT,box(0,0,z/2,w,h,z,'n')).put(F.GAP,...sides.map(s=>box(s*(w/2-.003),0,z+.001,.006,h,.004,'n')),box(0,h/2-.003,z+.001,w,.006,.004,'n'))
  for(const s of sides)for(const [y,k,light] of [[-.66,.5,0],[.02,.62,0],[.7,.42,1]]){
    const x=s*.215
    bag.put(F.TINT,...sides.map(t=>box(x+t*.165,y,z+.006,.022,k+.022,.014,'ntb')),...sides.map(t=>box(x,y+t*k/2,z+.006,.31,.022,.014,'nlr')))
    if(light)bag.put(F.WINDOW,box(x,y,z+.002,.31,k-.02,.004,'nlrtb'))
    else bag.put(F.TINT,field(x,y,z,.29,k-.03,.016,.045))
  }
  handle(bag,.42,z)
  bag.put(F.BRASS,soft(0,-.34,z+.008,.27,.07,.014,.004)).put(F.GAP,box(0,-.335,z+.0155,.2,.02,.001,'nlrtb'))
  // Knocker, numbers, bell, and a wreath of box.
  bag.put(F.BRASS,box(0,.39,z+.015,.028,.028,.03,'n'),pipe(range(6,i=>[Math.sin(i/5*5.2+.54)*.05,.335+Math.cos(i/5*5.2+.54)*.055,z+.03]),.009,4),
    box(.62,.25,.12,.035,.07,.01,'n')).put(F.WHITE,box(.62,.262,.128,.018,.018,.006,'n'))
  for(let i=0;i<3;i++)bag.put(F.BLACK,box(-.62,.36-i*.12,.122,.05,.085,.008,'n')).put(F.WHITE,box(-.62+(i-1)*.006,.36-i*.12,.127,.02,.055,.002,'n'))
  lantern(bag,-w/2-.32,.74);lantern(bag,w/2+.32,.74)
  mat(bag,h)
  return bag
}
function mat(bag,h){
  bag.put(F.ROPE,box(0,-h/2-.004,.56,.82,.022,.46,'b')).put(F.BLACK,...sides.flatMap(s=>[box(s*.38,-h/2+.0075,.56,.02,.002,.42,'nlrbf'),box(0,-h/2+.0075,.56+s*.2,.76,.002,.02,'nlrbf')]))
}
// A back door with nine panes and a screen of slats below.
function back(){
  const bag=new Bag(),{w,h}=DOOR,z=.055
  doorFrame(bag,w,h,false)
  bag.put(F.TINT,box(0,0,z/2,w,h,z,'n')).put(F.GAP,...sides.map(s=>box(s*(w/2-.003),0,z+.001,.006,h,.004,'n')))
  sash(bag,-.37,.37,-.02,.9,z+.012,{cols:3,rows:3,bottom:.04,top:.04,side:.04,d:.024,glass:F.WINDOW})
  bag.with(curtain(-.33,-.05,.03,.86,z+.0035,F.CREAM,4,.3)).with(curtain(.33,.05,.03,.86,z+.0035,F.CREAM,4,.3))
  for(const s of sides)bag.put(F.TINT,field(s*.19,-.55,z,.32,.72,.014,.045))
  handle(bag,.43,z)
  bag.put(F.ALUMINIUM,box(0,-h/2+.1,z+.004,w-.06,.16,.006,'n'))
  lantern(bag,w/2+.32,.74)
  mat(bag,h)
  return bag
}
function plainDoor(){
  const {w,h}=DOOR
  return new Bag().put(F.WHITE,box(0,.06,.045,w+.26,h+.2,.09,'nb')).put(F.TINT,box(0,0,.05,w,h,.09,'nb')).put(F.WINDOW,box(0,.7,.097,w*.62,.4,.004,'nlrtb'))
    .put(F.BRASS,box(.42,-.03,.11,.05,.12,.03,'n')).put(F.LAMP,box(-w/2-.32,.7,.14,.05,.12,.05,'n')).put(F.BLACK,box(-w/2-.32,.8,.12,.12,.05,.14,'n'))
    .put(F.STONE,box(0,-h/2-.05,.12,w+.3,.07,.26,'nb'))
}

export function* joinery(){
  const shade={reach:.12,strength:.4}
  const list=[['hillSash',()=>hung({kind:louvred})],
    ['hillCottage',()=>{const bag=hung({cols:2,rows:2,kind:boarded,wide:.1});flowers(bag);return bag}],
    ['hillFarm',()=>hung({cols:2,rows:1,kind:panelled,wide:.13,head:.18,cloth:F.WHITE})],
    ['hillCraft',()=>hung({cols:3,rows:1,low:1,wide:.14,head:.17,cloth:F.SAND})],['hillCasement',()=>casement(2)]]
  for(const [name,make] of list){
    yield {name,box:frame,parts:plain(new Bag(),!/Craft|Casement/.test(name)).parts,shade:false}
    yield {name:name+'+',box:frame,parts:make().parts,shade}
  }
  yield {name:'hillDoor',box:leaf,parts:plainDoor().parts,shade:false}
  yield {name:'hillDoor+',box:leaf,parts:front().parts,shade}
  yield {name:'hillBackDoor',box:leaf,parts:plainDoor().parts,shade:false}
  yield {name:'hillBackDoor+',box:leaf,parts:back().parts,shade}
}
export {casing,sash,curtain,lantern,turnedOn,louvred,panelled}
