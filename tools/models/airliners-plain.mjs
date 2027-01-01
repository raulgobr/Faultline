import {finAt,foil,section,shapeOf,skin} from '../../src/game/airliner-shape.js'
import {F,PI,R,SIDES,TAU,TYPES,cos,face,hide,model,paint,painted,pod,rod,sin,steps,surface,turnedX,turnedZ} from './airliners-kit.mjs'
import {hullPiece,skinSheet} from './airliners-hull.mjs'
import {tailPiece,wingPiece} from './airliners-wing.mjs'
import {fan,nacelle,propeller,pylon,sleeve,turbofan} from './airliners-engine.mjs'
import {BOGIE,MAIN,NOSE,bogie,gearWheel,legDoor,mainLeg,noseDoor,noseLeg} from './airliners-gear.mjs'

// The airliners from further away. The middle version is one mesh for all that stands
// still when the plane does, a second one has the wheels. The far version is a few
// planes that carry the same paint.
export const enginesOf=type=>TYPES[type].engines.flatMap(([x,y,z,r],i)=>SIDES.map(s=>({x:s*x,y,z,r,i})))
export function wholePlane(type){
  const t=TYPES[type],m=model(),sides=t.engines.length>1?8:10
  for(const piece of ['nose','front','middle','rear','tail'])m.add(hullPiece(type,piece,{fine:false,columns:type==='heavy'?18:20}))
  tailPiece(type,false,m)
  const half=wingPiece(type,false)
  t.engines.forEach((e,i)=>t.propellers?half.add(nacelle(type,false)):pylon(type,i,half,false))
  m.add(half,half.mirrored())
  for(const {x,y,z,r} of enginesOf(type))
    m.add(t.propellers?propeller(false).scaled(1.96).moved(x,y,z):model().add(turbofan(false,sides),sleeve(false,sides),fan(false,true)).scaled(r,r,type==='bizjet'?r*1.25:r).moved(x,y,z))
  return m
}
// Places of the legs: {id, x, z, hinge, wide, tall, wheels:[[x, y, z, radius]], kind}.
export function legsOf(type){
  const t=TYPES[type],{legs}=shapeOf(type),[small,big]=t.gear.tyre,out=[]
  const k=small/NOSE.tyre
  out.push({id:'nose',kind:'nose',x:0,z:t.gear.nose,hinge:legs[0],wide:k,tall:(legs[0]-small)/(NOSE.drop-NOSE.tyre),wheels:SIDES.map(s=>[s*NOSE.track*k,small,0,small])})
  t.gear.main.forEach(([x,z,,rows],i)=>{
    const q=big/MAIN.tyre*(rows>1?1.18:1),n=big/BOGIE.tyre
    for(const s of SIDES)out.push({id:(s>0?'right':'left')+(i||''),kind:rows>1?'bogie':'main',side:s,x:s*x,z,hinge:legs[i+1],wide:q,tall:(legs[i+1]-big)/(MAIN.drop-MAIN.tyre),size:n,
      wheels:rows>1?SIDES.flatMap(a=>SIDES.map(b=>[a*BOGIE.track*n,big,b*BOGIE.base*n/2,big])):SIDES.map(a=>[a*MAIN.track*big/MAIN.tyre,big,0,big])})
  })
  return out
}
export function wholeLegs(type){
  const m=model()
  for(const g of legsOf(type)){
    const leg=g.kind==='nose'?noseLeg(false):mainLeg(false).add(legDoor(false)),own=leg.scaled(g.wide,g.tall,g.wide)
    if(g.kind==='bogie')own.add(bogie(false).scaled(g.size).moved(0,g.wheels[0][1]-g.hinge,0))
    m.add((g.side<0?own.mirrored():own).moved(g.x,g.hinge,g.z))
    for(const [x,y,z,r] of g.wheels)m.add(gearWheel(false,type==='heavy'?6:8).scaled(r/.5).moved(g.x+x,y,g.z+z))
  }
  return m
}
export function farPlane(type){
  const t=TYPES[type],s=shapeOf(type),m=model(),long=t.long
  const zs=[-long/2+.02,-long/2+s.nose[0]*.12,-long/2+s.nose[0]*.45,-long/2+s.nose[0],s.tail[0],s.tail[0]+(long/2-s.tail[0])*.45,long/2]
  m.put(F.OWN,skinSheet(type,zs,8))
  const w=s.wing,at=(x,c,k)=>foil(w,x,c,k,0),xs=[w[1][0],w[2]?.[0]??w[1][0],w.at(-1)[0]],half=model()
  for(const k of SIDES){
    const S=surface((x,c)=>at(x,c,k),()=>[0,k,0])
    half.put(F.OWN,painted(hide(S,type==='regional'?[0,w.at(-1)[0]]:xs,[0,.3,1]),R.WING+.25,v=>v[7]))
  }
  const [xt,zt,ct,yt]=w.at(-1)
  if(s.tip)for(const k of SIDES)half.put(F.OWN,painted(face([[xt,yt,zt],[xt,yt,zt+ct],[xt+s.tip[1],yt+s.tip[0],zt+ct+s.tip[0]*.9],[xt+s.tip[1],yt+s.tip[0],zt+ct*.6+s.tip[0]*.7]],[k,.2,0]),R.TIP,0))
  const q=s.stabiliser,Q=(x,c,k)=>foil(q,x,c,k,0)
  for(const k of SIDES)half.put(F.OWN,painted(face([Q(q[0][0],0,0),Q(q[0][0],1,0),Q(q[1][0],1,0),Q(q[1][0],0,0)],[0,k,0]),R.TAIL,.5))
  for(const [x,y,z,r] of t.engines){
    const shell=turnedZ([[-.68,.8],[-.2,.97],[1.8,.72]],6).map(v=>{v[0]=v[0]*r+x;v[1]=v[1]*r+y;v[2]=v[2]*r*(t.propellers?1.8:1)+z})
    half.put(F.OWN,painted(shell,R.COWL,v=>(v[2]-z)/r/2.5+.28)).put(F.BLACK,face(steps(0,TAU,6).slice(0,-1).map(a=>[x+cos(a)*r*.82,y+sin(a)*r*.82,z-r*.5]),[0,0,-1]))
  }
  m.add(half,half.mirrored())
  const f=s.fin
  for(const k of SIDES)m.put(F.OWN,painted(hide(surface((h,c)=>finAt(f,h,c,k),()=>[k,0,0]),[0,f[1][0]],[0,.3,1]),R.FIN,v=>v[7]))
  const glass=skin(type,PI/2,-long/2+s.nose[0]*.42),wide=section(type,-long/2+s.nose[0]*.45).w
  m.put(F.WINDOW,face([[-wide*.75,glass[1]-.28*t.r,glass[2]+.05],[wide*.75,glass[1]-.28*t.r,glass[2]+.05],[wide*.5,glass[1]+.12*t.r,glass[2]+.25*t.r],[-wide*.5,glass[1]+.12*t.r,glass[2]+.25*t.r]],[0,.6,-1]))
  return m
}
