import {MAT as M,ID,part,rot,vec} from './common.js'

// An airliner from cylinders and boxes: what the canvas renderer draws, and everybody
// before the baked models are there.
const quarter=Math.PI/2,LIE=rot(quarter),SIDES=[-1,1]
const DARK=0x15191c,GREY=0xd3d6d6,RUBBER=0x1b1c1d,BARE=0x8b8d8c
const paint=(x,y,z,w,h,d,color,q=ID,shape='trim')=>part(x,y,z,w,h,d,color,M.CAB,q,shape)
const tube=(x,y,z,w,h,d,color,shape='barrel')=>part(x,y,z,w,d,h,color,M.CAB,LIE,shape)

function hull(t,l){
  const {r,tall,axis,long}=t,front=long*.14,rear=long*.3,middle=long-front-rear,z=(front-rear)*.5
  const cone=rot(-quarter),tail=long*.5-rear*.5
  return [
    tube(0,axis,z,r*2,tall*2,middle,l.hull),tube(0,axis,-long*.5+front,r*2,tall*2,front*2,l.hull,'orb'),
    part(0,axis+tall*.42,tail,r*1.6,rear,tall*1.15,l.hull,M.CAB,cone.clone().multiply(rot(0)),'barrel'),
    tube(0,axis+tall*.5,long*.5-rear*.18,r*.7,tall*.7,rear*.36,l.hull,'orb'),
    paint(0,axis-tall*.45,z,r*1.9,tall*1.14,middle*.96,l.belly,ID,'trim'),
    part(0,axis+tall*.5,-long*.5+front*.42,r*1.2,tall*.34,.9,DARK,M.GLASS),
    ...t.cargo?[]:SIDES.map(s=>part(s*(r-.02),axis+tall*.16,z,.08,.34,middle*.94,DARK,M.GLASS))
  ]
}
function wing(t,l,s){
  const {span,long,wing:{root,y,tip},r}=t,chord=long*.17,half=span*.5-r*.4,sweep=t.propellers?.03:.45
  const length=half/Math.cos(sweep),rise=Math.atan2(tip-y,half)
  return paint(s*(r*.4+half*.5),(y+tip)*.5,root+chord*.6+Math.tan(sweep)*half*.5,length,t.long*.011,chord*.62,GREY,rot(0,-s*sweep,s*rise))
}
export function plainBody(t,l){
  const {axis,tall,long,high,r}=t,fin=high-axis-tall*.7,back=long*.5
  return [...hull(t,l),...SIDES.map(s=>wing(t,l,s)),
    paint(0,axis+tall*.7+fin*.5,back-long*.085,r*.16,fin,long*.1,l.tail,rot(.5)),
    ...SIDES.map(s=>paint(s*long*.09,t.propellers||t.id==='bizjet'?high-.25:axis+tall*.4,back-long*.045,long*.17,.22,long*.055,GREY,rot(0,-s*.4))),
    ...t.engines.flatMap(([x,y,z,k])=>SIDES.flatMap(s=>[tube(s*x,y,z+k*1.5,k*2,k*2,k*3.2,l.engine),
      tube(s*x,y,z+k*3.4,k*1.1,k*1.1,k*1.4,BARE,'barrel'),paint(s*x,y+k,z+k*2.2,.24,k*.9,k*3,GREY)]))]
}
const wheel=(x,y,z,r,w)=>part(x,y,z,r*2,w,r*2,RUBBER,M.TIRE,rot(0,0,quarter),'barrel')
export function plainLeg(t,{x,z,across,rows,r,top}){
  const wide=r*.62,list=[part(0,(top+r)*.5,0,r*.5,top-r,r*.5,GREY,M.METAL,ID,'barrel')]
  for(let i=0;i<rows;i++)for(let k=0;k<across;k++)list.push(wheel((k-(across-1)*.5)*wide*1.5,r,(i-(rows-1)*.5)*r*2.3,r,wide))
  return list.map(a=>({...a,p:a.p.clone().add(vec(x,0,z))}))
}
export function plainFan(t,k){
  const blades=t.propellers?6:10,list=[tube(0,0,-.1,k*.5,k*.5,k*.6,DARK,'orb')],reach=t.propellers?1.95:k*.86
  for(let i=0;i<blades;i+=2)list.push(part(0,0,0,reach*2,t.propellers?.26:k*.3,.06,t.propellers?DARK:BARE,M.METAL,rot(0,0,i*Math.PI/blades)))
  return list
}
export function plainFar(t,l){
  const list=plainBody(t,l)
  return list.filter(a=>a.mat!==M.GLASS)
}
