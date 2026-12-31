import {Model,F,TAU,METAL,numbers} from './rooms-kit.mjs'
import {GOODS} from '../../src/game/room-kinds.js'
import {Mesh,vertex} from '../../src/game/automotive-mesh.js'

// The Model of the rooms with the materials of room-goods.js, and the things
// that stand on shelves. Everything stands on y=0 and looks toward +z.
const code=name=>1000+GOODS[name]
export const G=Object.fromEntries(Object.keys(GOODS).map(name=>[name,code(name)]))
export {F,TAU,METAL,numbers}

export class Goods extends Model{
  constructor(){
    super(true)
    this.number=0
    this.low=0
    this.tall=1
  }
  // One thing: its number picks the colours, and prints lie by its height.
  thing(number,tall,draw,low=0){
    const before=[this.number,this.tall,this.low]
    Object.assign(this,{number,tall,low})
    draw(this)
    ;[this.number,this.tall,this.low]=before
    return this
  }
  add(finish,mesh){
    if(finish<1000)return super.add(finish,mesh)
    const {number,tall,low}=this
    return super.add(F.OWN,mesh.map(v=>{
      v[6]=64+finish-1000
      v[7]=number+.02+.96*Math.min(1,Math.max(0,(v[1]-low)/tall))
    }))
  }
  // Leaves: v runs from one edge to the other, .5 is the rib.
  leaf(f,number,mesh){
    return super.add(F.OWN,mesh.map(v=>{const across=v[6];v[6]=64+f-1000;v[7]=number+.02+.96*Math.min(1,Math.max(0,across))}))
  }
}

export function book(m,number,x,z,w,h,d,q=0){
  m.put(x,0,z,q,()=>m.thing(number,h,()=>{
    // Two covers and a round spine, then the block of pages between them.
    const mesh=new Mesh(),r=Math.min(.004,w*.25),ring=[[-w/2,-d],[-w/2,-r],[-w*.28,0],[w*.28,0],[w/2,-r],[w/2,-d]],n=[[-1,0],[-.9,.44],[-.25,.97],[.25,.97],[.9,.44],[1,0]]
    for(let i=0;i<5;i++){
      const [a,b]=[ring[i],ring[i+1]],[p,o]=[n[i],n[i+1]]
      mesh.quad(vertex([a[0],0,a[1]],[p[0],0,p[1]]),vertex([b[0],0,b[1]],[o[0],0,o[1]]),vertex([b[0],h,b[1]],[o[0],0,o[1]]),vertex([a[0],h,a[1]],[p[0],0,p[1]]))
    }
    for(const s of [-1,1])mesh.quad(...[[s*w/2,-r],[s*(w/2-.0022),-r],[s*(w/2-.0022),-d],[s*w/2,-d]].map(([a,b])=>vertex([a,h,b],[0,1,0])))
    mesh.quad(...[[-w*.3,-.0005],[w*.3,-.0005],[w/2,-r],[-w/2,-r]].map(([a,b])=>vertex([a,h,b],[0,1,0])))
    m.add(G.BOOK,mesh)
    m.box(G.PAGES,0,h-.004,-d/2-r/2,w-.004,.001,d-r,'xXyzZ')
  }))
}
export function binder(m,number,x,z,w,h,d){
  m.put(x,0,z,0,()=>m.thing(number,h,()=>{
    m.pad(G.FILE,0,h/2,-d/2,w,h,d,.004,1)
    m.box(G.PAGES,0,h-.0005,-d/2-.01,w-.012,.003,d-.04,'yzxXZ')
    m.box(G.LABEL,0,h*.68,.0007,w*.72,h*.3,.0014,'zyYxX')
    // The hole for a finger with its ring.
    m.put(0,h*.2,0,[TAU/4,0,0],()=>m.lathe(METAL,0,0,0,[[.0135,0],[.0135,.0014],[.0105,.0018],[.0095,.0006]],12).lathe(F.GAP,0,.0004,0,[[.0098,0],[0,.0002]],10))
  }))
}
export function can(m,number,x,z,r,h,n=12){
  m.put(x,0,z,number*1.7,()=>m.thing(number,h,()=>m.lathe(G.CAN,0,0,0,[[r,.002],[r,h-.004],[r,h-.004],[r*.95,h],[r*.9,h-.004],[0,h-.004]],n)))
}
// What stands behind another thing shows little more than its shoulders.
export function behind(m,f,number,x,z,r,h,neck=r){
  m.thing(number,h,()=>m.lathe(f,x,0,z,[[r,0],[r,h*.6],[neck,h],[0,h]],6))
}
export function packet(m,number,x,z,w,h,d,q=0){
  m.put(x,0,z,q,()=>m.thing(number,h,()=>m.box(G.PACKET,0,h/2,-d/2,w,h,d,'yz')))
}
// Milk and juice: a roof with a seam on top.
export function gable(m,number,x,z,w,h){
  m.put(x,0,z,0,()=>m.thing(number,h,()=>{
    const y=h*.78
    m.box(G.PACKET,0,y/2,-w/2,w,y,w,'yzY')
    m.card(G.PACKET,[-w/2,y,0],[w/2,y,0],[w/2,h*.94,-w/2+.004],[-w/2,h*.94,-w/2+.004])
    m.box(G.PACKET,0,h*.96,-w/2,w,h*.08,.006,'y')
    m.put(0,y+h*.07,-w*.2,[.75,0,0],()=>m.drum(F.WHITE,0,0,0,.013,.016,10))
  }))
}
// Crisps and coffee: a cushion of foil with two crimped ends.
export function bag(m,number,x,z,w,h){
  m.put(x,0,z,0,()=>m.thing(number,h,()=>{
    for(const s of [1,-1])m.skin(G.PACKET,4,4,(u,v)=>{
      const a=2*u-1,b=2*v-1,t=.033*Math.pow(Math.max(0,(1-a*a)*(1-b**6)),.5)+.004*Math.sin(a*9)*Math.abs(b)**4
      return [a*w/2*(1-.05*Math.abs(b)),v*h,-.035+s*t]
    },{way:[0,0,s]})
  }))
}
const WINE=[[.0375,0],[.0375,.17],[.034,.2],[.016,.235],[.0145,.29],[.0165,.292],[.0165,.302],[0,.303]]
const SPIRIT=[[.041,0],[.041,.15],[.036,.172],[.014,.19],[.013,.23],[.018,.231],[.018,.262],[0,.263]]
const BEER=[[.0305,0],[.0305,.13],[.026,.15],[.0135,.18],[.013,.2],[.015,.201],[.015,.209],[0,.21]]
const JAR=[[.036,0],[.036,.075],[.031,.086],[.034,.087],[.034,.104],[0,.105]]
export const BOTTLES={wine:WINE,spirit:SPIRIT,beer:BEER,jar:JAR}
export function bottle(m,kind,number,x,z,size=1,n=12){
  const profile=BOTTLES[kind].map(([r,y])=>[r*size,y*size])
  m.thing(number,profile.at(-1)[1],()=>m.lathe(kind==='jar'?G.CAN:G.BOTTLE,x,0,z,profile,n,number))
}
// A garment folded for the shelf: two layers with a round fold in front.
export function folded(m,number,x,z,w,h,d,q=0){
  m.put(x,0,z,q,()=>m.thing(number,h,()=>m.skin(G.CLOTH,5,8,(u,v)=>{
    const a=2*u-1,t=v*TAU,p=(c,e)=>Math.sign(c)*Math.abs(c)**e,edge=1-.12*Math.max(0,Math.abs(a)-.8)/.2
    const sag=.0035*Math.sin(a*5+number)
    return [a*w/2,h/2+p(Math.sin(t),.55)*h/2*edge+sag,-d/2+p(Math.cos(t),.32)*d/2]
  })))
}
export function loaf(m,number,x,z,w,h,d,q=0,nu=11,nv=6){
  m.put(x,0,z,q,()=>m.thing(number,h,()=>m.skin(G.BREAD,nu,nv,(u,v)=>{
    const t=u*TAU,b=(v-.5)*Math.PI*.998,c=Math.max(0,Math.cos(b))**.62,cut=.008*Math.max(0,Math.sin(Math.sin(t)*c*9+.6))*Math.max(0,Math.sin(b))
    return [Math.sin(t)*c*w/2,Math.max(0,h*.42+Math.sin(b)*h*.58-cut),-d/2+Math.cos(t)*c*d/2]
  })))
}
export function croissant(m,number,x,z,size,q){
  m.put(x,0,z,q,()=>m.thing(number,.05*size,()=>{
    const path=Array.from({length:9},(_,i)=>{const a=-1.25+i/8*2.5;return [Math.sin(a)*.062*size,.021*size,Math.cos(a)*.05*size-.05*size]})
    m.bar(G.BREAD,path.map((_,i)=>(.006+.021*Math.sin(Math.PI*(i+.35)/8.7)*(i%2?1:.88))*size),path,7)
  }))
}
export function carton(m,number,x,z,w,h,d,q=0){
  m.put(x,0,z,q,()=>m.thing(number,h,()=>{
    m.board(G.CARTON,0,h/2,-d/2,w,h,d,.003)
    m.box(F.SAND,0,h*.5+.0005,-d/2,.05,h+.001,d+.0014,'y')
    m.box(G.LABEL,w*.27,h*.6,.0006,Math.min(.12,w*.3),Math.min(.08,h*.34),.0012,'zyYxX')
    for(const s of [-1,1])m.box(F.GAP,s*(w/2+.0003),h*.7,-d/2,.0006,.022,.075,s>0?'xyYzZ':'XyYzZ')
  }))
}
// A pot, a bowl or a vase from a few radii at even heights.
export function vessel(m,f,number,x,z,h,radii,n=18){
  const wall=radii.map((r,i)=>[r,h*i/(radii.length-1)]),lip=wall.at(-1)
  m.thing(number,h,()=>m.lathe(f,x,0,z,[[0,0],[wall[0][0],0],...wall,[lip[0]-.004,lip[1]+.002],[lip[0]-.007,lip[1]-.004],[lip[0]*.7,h*.6],[0,h*.5]],n))
}
