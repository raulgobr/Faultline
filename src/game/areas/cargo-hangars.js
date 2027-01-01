import {ID,rot,vec} from '../common.js'
import {freight} from './cargo-models.js'
import {FLOOR,SIDES,WHITE_LIGHT,hull,lamp,member,trim} from './airport-parts.js'
import {HANGAR} from './cargo-plan.js'

// The hangars for large aircraft. A bay is twelve metres of two walls and an arched roof
// in three pieces. The outer pieces rest on the walls, the middle one on both of them:
// without a wall its side of the roof comes down, and the crown with it.
const SKIN=0xc3cbcc,CREAM=0xd9d5c8
const {wide,bays,bay,eaves,rise}=HANGAR,half=wide/2,back=rot(0,Math.PI)
const high=x=>rise*(1-(x/half)**2)
const deep=x=>x<30?2.5:2.5-(x-30)/15*1.7
// Boxes along the arch between two places across it.
function arch(x0,x1,z,s,n=2){
  return Array.from({length:n},(_,i)=>{
    const a=x0+(x1-x0)*i/n,b=x0+(x1-x0)*(i+1)/n,c=(a+b)/2,low=Math.min(high(a),high(b))-deep(Math.abs(c))+.4,up=Math.max(high(a),high(b))
    return hull(s*c,eaves+(low+up)/2,z,b-a,up-low,bay-.05)
  })
}
const lights=(x,z)=>lamp(x,eaves+high(x)-deep(Math.abs(x))-.22,z,2.3,.06,1.4,WHITE_LIGHT)

export function bigHangar(kit,{x,z,name,band,open},{crane=true}={}){
  const members=[],long=bays*bay,at=k=>-long/2+(k+.5)*bay
  for(let k=0;k<bays;k++){
    const v=at(k)
    for(const s of SIDES){
      const id=s<0?'l':'r'
      members.push(member(id+k,24,260,[freight('bigWall',SKIN,{at:vec(s*half,0,v),q:s>0?ID:back})],[],{brittle:false,hulls:[hull(s*half,eaves/2,v,.7,eaves,bay-.04)]}),
        member(id+'top'+k,15,170,[freight('bigSide',SKIN,{at:vec(0,eaves,v),q:s>0?ID:back}),lights(s*22.5,v),lights(s*37.5,v)],[id+k],{joint:1.4,hulls:arch(15,45,v,s)}))
    }
    members.push(member('mid'+k,17,160,[freight('bigMid',SKIN,{at:vec(0,eaves,v)}),lights(-7.5,v),lights(7.5,v)],['ltop'+k,'rtop'+k],{needs:2,hulls:arch(-15,15,v,1)}))
  }
  const rear=-long/2-.2,front=long/2+.4
  for(const i of [-1,0,1])members.push(member('back'+i,26,240,[freight('bigBack',SKIN,{at:vec(i*30,0,rear)})],[],{hulls:[hull(i*30,eaves/2,rear-.1,29.9,eaves,.6)]}))
  for(const [id,v,turn,on] of [['rear',rear,back,i=>['back'+i]],['front',front,ID,()=>['head']]]){
    members.push(member(id+'0',5,90,[freight('bigGableMid',SKIN,{at:vec(0,eaves+(turn===ID?1.3:0),v),q:turn,k:[1,turn===ID?.86:1,1]})],on(0),{hulls:[hull(0,eaves+4.4,v,29.8,8.6,.5)]}))
    for(const s of SIDES)members.push(member(id+s,4,80,[freight(s>0===(turn===ID)?'bigGableSide':'bigGableLeft',SKIN,{at:vec(0,eaves+(turn===ID?1.3:0),v),q:turn,k:[1,turn===ID?.82:1,1]})],on(s),{hulls:[hull(s*24,eaves+3,v,18,6,.5),hull(s*36,eaves+1.4,v,8,2.8,.5)]}))
  }
  // The girder over the door rests on the first walls and carries the name.
  members.push(member('head',22,240,[freight('bigHead',0x4b5458,{at:vec(0,eaves+.1,front+1.6)})],['l'+(bays-1),'r'+(bays-1)],{needs:1,hulls:[hull(0,eaves+.1,front+1.6,wide,2.4,3.8)]}),
    member('name',1.2,60,[trim(kit.sign(name,0,eaves+4.4,front+.62,24,3,band))],['front0'],{hulls:[hull(0,eaves+4.4,front+.55,24,3,.2)]}))
  members.push(...doors(band,front+1.6,open))
  if(crane)members.push(member('crane',14,150,[freight('bigCrane',0xf0b722,{at:vec(0,eaves+4.9,at(4))})],['mid4'],{joint:0,hulls:[hull(0,eaves+4.2,at(4),43,1.4,3.6)]}))
  return kit.structure({name,category:'structure',x,y:FLOOR,z,yaw:0,members,hangar:true})
}
// Eight leaves on three rails. Those of an open hangar stand one behind the other. The
// other one is closed but for a gap in the middle: enough to walk or drive in.
const GAP=7
function doors(band,z,open){
  const list=[],leaf=(id,x,rail,color)=>list.push(member(id,7,130,[freight('bigDoor',color,{at:vec(x,0,z+rail*1.1)})],[],{hulls:[hull(x,9.7,z+rail*1.1,10.9,19,.5)]}))
  const span=11
  if(open)for(const s of SIDES)for(const k of [0,1,2])leaf('leaf'+(s<0?'L':'R')+k,s*(half-5.7-k*1.2),k-1,k%2?CREAM:band)
  else for(let i=0;i<8;i++)leaf('leaf'+i,(i-3.5)*(span+.2)+(i===3?-GAP:i===4?GAP:0),i%2?-1:0,i%3===1?CREAM:band)
  return list
}
