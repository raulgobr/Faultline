import {seededChoice as pick,rot,TAU} from './common.js'
import {ROOM,STOCK} from './room-kinds.js'
import {plant,loosePlant,shelf,cupboard,papers,mug,bin,picture,kitchenRow} from './furniture-basics.js'

const PILE=[0x3b4650,0x55606a,0x2f3a35,0x7a4a38,0x54504a]

// One place to work. The chair stands at +z, the screen looks at it.
export function workplace(k,rng,style,x,z,turn,{tidy=.5}={}){
  const {ox,oz,turn:base}=k,at=k.place(x,0,z),person=rng()<.45
  k.at(at.x,at.z,base+turn)
  k.model('desk',0,0,0,style.desk,{variant:style.deskKind})
  // One screen, two on an arm, or a portable computer, by the place.
  const set=['workset','worksetTwin','workset','worksetLight'][Math.floor(Math.abs(at.x*5.7+at.z*9.1))%4]
  if(rng()<.93)k.toss(k.model(set,(rng()-.5)*.3,.742,.02,0,{variant:Math.floor(rng()*8)+(rng()<.72?8:0),turn:(rng()-.5)*.24}))
  if(rng()<.55)k.near('pedestal',k.box(ROOM.CABINET,rng()<.5?-.5:.5,.31,-.02,.4,.56,.52,style.metal,33))
  if(rng()>tidy*.7)papers(k,rng,.48,.742,.05,2+Math.floor(rng()*3))
  if(rng()<.5)mug(k,rng,-.5+rng()*.12,.742,.1)
  if(rng()<.16)k.model('tableLamp',-.62,.742,-.22,style.accentColor,{variant:1})
  const away=person?.1:.12+rng()*(1-tidy)*.45,angle=TAU/2+(rng()-.5)*(person?.2:.5+1.8*(1-tidy))
  k.at(...frontOf(k,(rng()-.5)*.2,.5+away),k.turn+angle)
  k.free(.6,1.1,.6,()=>k.model('officeChair',0,0,0,style.chair))
  if(person)k.person(0,.04)
  k.at(ox,oz,base)
}
const frontOf=(k,x,z)=>{const p=k.place(x,0,z);return [p.x,p.z]}

// Two rows of desks face to face with low screens between them. Each pair
// breaks on its own.
function bench(room,x,z,pairs,turn,style,tidy){
  const {rng}=room,w=pairs*1.62
  return room.island(x,z,w,2.9,turn,k=>{
    for(let i=0;i<pairs;i++)k.whole(()=>{
      const at=((i+.5)/pairs-.5)*w
      for(const s of [0,1])workplace(k,rng,style,at,s?-.41:.41,s?TAU/2:0,{tidy})
      k.near('divider',k.box(ROOM.FABRIC,at,.98,0,w/pairs-.03,.42,.03,style.screenCloth,0))
      k.solid(at,.38,0,w/pairs,.76,1.62)
    })
  },{gap:.02,solid:false})
}
export function office(room,style){
  const {rng,kit}=room,tidy=style.tidy
  storage(room,style)
  if(room.area<30)return smallOffice(room,style)
  // Rows run from the windows into the room, as they do where people like
  // daylight from the side.
  const long=room.long(),W=long?room.w:room.d,D=long?room.d:room.w,turn=long?TAU/4:0
  const rows=Math.max(1,Math.floor((W-1.1)/3.85)),pairs=Math.max(1,Math.min(3,Math.floor((D-2.3)/1.62)))
  for(let i=0;i<rows;i++){
    const a=((i+.5)/rows-.5)*(W-.7),x=room.x+(long?a:0),z=room.z+(long?0:a)
    for(let n=pairs;n>0;n--)if([0,.35,-.35,.7,-.7].some(o=>bench(room,x+(long?0:o),z+(long?o:0),n,turn,style,tidy)))break
  }
  for(let i=0;i<2;i++)room.corner(.6,k=>loosePlant(k,rng,1.2+rng()*.7))
  walls(room,style)
  kit.at(room.x,room.z)
}
function storage(room,style){
  const {rng}=room,tall=rng()<.6,w=tall?1.6:2.4
  room.somewhere(w,.45,k=>{
    if(tall){shelf(k,w,2.05,.42,style.furniture,STOCK.FILES,Math.floor(rng()*16));return}
    cupboard(k,w,1.05,.42,style.furniture,4)
    if(rng()<.7){const {ox,oz,turn}=k;k.at(...frontOf(k,-w*.3,.22),turn,1.07);plant(k,rng,.5);k.at(ox,oz,turn)}
    papers(k,rng,w*.2,1.065,.2,4)
  },{h:tall?2.05:1.05,want:(rng()-.5)*2})
}
function walls(room,style){
  const {rng}=room
  for(const side of room.walls().slice(0,2)){
    const board=rng()<.45
    room.against(side,board?1.9:1.1,.05,k=>board?k.box(ROOM.BOARD,0,1.5,.02,1.8,1.1,.03,0xf5f6f4,Math.floor(rng()*16)):
      picture(k,1.55,.9,.65,Math.floor(rng()*64)),{solid:false,front:0,want:(rng()-.5)*2})
  }
}
// One or two people with a visitor's chair, a plant and shelves.
function smallOffice(room,style){
  const {rng,kit}=room,boss=rng()<.45
  if(boss){
    const side=room.walls()[0]??2,turn=[0,TAU/4,TAU/2,-TAU/4][side]
    room.island(room.x,room.z,2,2.1,turn,k=>{
      workplace(k,rng,style,0,.1,0,{tidy:.9})
      for(const s of [-1,1]){
        const {ox,oz}=k
        k.at(...frontOf(k,s*.45,-.75),turn+s*-.2+(rng()-.5)*.3)
        k.free(.5,.9,.5,()=>k.model('chair',0,0,0,style.chair))
        k.at(ox,oz,turn)
      }
      k.solid(0,.38,.1,1.6,.76,.8)
    },{gap:.05,solid:false})
  }else for(const side of room.walls({windows:true}).slice(0,3)){
    // Desks along the walls, the screen toward the wall.
    room.against(side,1.7,1.5,k=>{
      const {ox,oz,turn}=k
      k.at(...frontOf(k,0,.42),turn)
      workplace(k,rng,style,0,0,0,{tidy:style.tidy})
      k.at(ox,oz,turn)
      k.solid(0,.38,.42,1.6,.76,.8)
    },{solid:false,front:0,want:(rng()-.5)*1.5})
  }
  room.corner(.55,k=>loosePlant(k,rng,1.3+rng()*.5))
  walls(room,style)
}
export function meeting(room,style){
  const {rng}=room,long=room.long(),L=long?room.w:room.d,W=long?room.d:room.w
  const n=Math.max(1,Math.min(5,Math.floor((L-2.6)/.8))),length=n*.8+.5
  if(W<3.2)return
  const end=room.walls().find(s=>s%2===(long?1:0))??(long?1:0)
  room.against(end,2.1,.1,k=>{
    k.box(ROOM.SCREEN,0,1.55,.045,1.75,1.0,.05,0x15181a,rng()<.6?32+Math.floor(rng()*8):0)
  },{solid:false,front:0})
  // The table keeps clear of the doors. Try the middle first, then beside it.
  for(const o of [0,.5,-.5,.9,-.9]){
    const x=room.x+(long?o:0),z=room.z+(long?0:o)
    if(!room.island(x,z,length,2.5,long?0:TAU/4,k=>{
      k.box(ROOM.VENEER,0,.735,0,length,.04,1.2,style.table)
      for(const s of [-1,1])k.box(ROOM.STEEL,s*(length/2-.55),.36,0,.08,.7,.7,0x2c2f31)
      k.box(ROOM.PLASTIC,0,.765,0,.5,.02,.14,0x1b1d1e)
      const base=k.turn,held=rng()<.45
      for(let i=0;i<n;i++)for(const s of [-1,1]){
        k.at(x,z,base)
        k.at(...frontOf(k,(i-(n-1)/2)*.8,s*(.88+rng()*.12)),base+(s>0?TAU/2:0)+(rng()-.5)*.5)
        k.free(.6,1.1,.6,()=>k.model('officeChair',0,0,0,style.chair))
        if(held&&rng()<.7)k.person(0,.04,.46,false)
        k.at(x,z,base)
        if(rng()<.35)papers(k,rng,(i-(n-1)/2)*.8,.756,s*.4,2)
        if(rng()<.3)mug(k,rng,(i-(n-1)/2)*.8+.25,.756,s*.38)
      }
      k.solid(0,.38,0,length,.76,1.2)
    },{gap:.02,solid:false}))continue
    break
  }
  room.somewhere(1.8,.45,k=>{cupboard(k,1.8,.85,.42,style.furniture,3);const {ox,oz,turn}=k;k.at(...frontOf(k,.5,.2),turn,.87);plant(k,rng,.45);k.at(ox,oz,turn)},{h:.85})
  room.corner(.6,k=>loosePlant(k,rng,1.6))
  walls(room,style)
}
// Where the coffee is.
export function pantry(room,style){
  const {rng}=room
  for(const w of [3.6,3,2.4])if(room.somewhere(w,.66,k=>{
    kitchenRow(k,rng,w,style)
    k.model('espresso',w*.1,.925,.3,0,{variant:0})
  },{h:1.9,front:1}))break
  for(const [dx,dz] of [[-.24,-.2],[.24,.22],[-.24,.24],[.24,-.22],[0,0]]){
    if(room.area<16&&dx)continue
    room.island(room.x+dx*room.w,room.z+dz*room.d,1.9,1.9,0,k=>tableFor(k,rng,style,3),{gap:.3,solid:false})
  }
  room.corner(.55,k=>loosePlant(k,rng,1.4))
  bin(room.kit.at(room.x,room.z),room.w/2-.25,room.d/2-.25)
}
export function tableFor(k,rng,style,n,seat='chair'){
  k.model('roundTable',0,0,0,style.tableTop,{variant:2})
  k.solid(0,.38,0,.8,.76,.8)
  const {ox,oz,turn}=k
  for(let i=0;i<n;i++){
    const a=i/n*TAU+rng()*.4+.5,out=.62+rng()*.14
    k.at(ox+Math.sin(a)*out,oz+Math.cos(a)*out,a+TAU/2+(rng()-.5)*.5)
    k.free(.45,.9,.45,()=>k.model(seat,0,0,0,pick(rng,[style.chair,PILE[0]])))
    if(rng()<.28)k.person(0,.03,.45,false)
  }
  k.at(ox,oz,turn)
  if(rng()<.6)mug(k,rng,.2,.75,.1)
  if(rng()<.4)papers(k,rng,-.15,.75,0,2)
}
export {frontOf,rot}
