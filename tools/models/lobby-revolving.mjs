// A revolving door before the glass of a lobby, in the bay beside the street
// door. The window of a bay runs from column to column, so its middle lies .58 m
// to the right of the middle of the bay.
import {F,TAU,kit,slab,rod,hose} from './lobby-kit.mjs'
import {sheet,steps} from '../../src/game/automotive-mesh.js'

const CX=.58,CZ=.36,R=1.04,HIGH=2.36,TOP=2.78,MOUTH=.74
const round=(f,profile,n=48)=>[f,kit.spin(profile,n).moved(CX,0,CZ)]
// Angle 0 looks out to the street.
const on=(a,r,y=0)=>[CX+r*Math.sin(a),y,CZ+r*Math.cos(a)]

export function revolving(metal,band){
  const parts=[]
  // The drum above the wings: a cylinder with two bands, a lid and a soffit.
  parts.push(round(F.TINT,[[R+.05,HIGH],[R+.05,TOP-.03],[R+.03,TOP],[0,TOP]],56),round(F.CREAM,[[0,HIGH+.02],[R-.1,HIGH+.02],[R-.1,HIGH]].map(([r,y])=>[r,y]).reverse(),48),round(metal,[[R-.1,HIGH],[R+.05,HIGH]].reverse(),56))
  for(const y of [HIGH+.035,TOP-.075])parts.push([band,kit.tubeMesh(kit.arc(R+.054,0,TAU,56).slice(0,-1).map(([a,b])=>[CX+a,y,CZ+b]),.013,{n:7,closed:true})])
  for(let i=0;i<4;i++){const [x,,z]=on(i*TAU/4,.52);parts.push(...kit.place([[metal,kit.turn([[.075,0],[.075,.006],[.062,.012],[.056,.004]],22)],[F.LAMP,kit.disc(.056,0,.004,20)]],{at:[x,HIGH+.02,z],out:[0,-1,0]}))}
  // Floor: a round mat with radial ribs in a ring of metal.
  parts.push(round(band,[[R+.06,0],[R+.06,.012],[R+.045,.016],[R-.005,.016]],56),round(F.CARPET,[[R-.005,.012],[0,.012]],48))
  for(let i=0;i<36;i++){const a=TAU*i/36;parts.push(rod(i%3?F.PLASTIC:band,on(a,.13,.013),on(a,R-.03,.013),.0055,5))}
  // Two curved walls of glass between posts, on rails at three heights.
  for(const s of [-1,1]){
    const from=s*MOUTH,to=s*1.72
    for(const r of [R-.006,R+.006])parts.push([F.CLEAR,sheet(steps(from,to,18),[.09,1.2,HIGH],(u,v)=>on(u,r,v),{flip:(s>0)===(r<R),uv:(u,v)=>[u,v]})])
    for(const a of [from,to])parts.push([metal,spun(kit.box(.05,HIGH-.02,.062,[0,HIGH/2,0],.008),a)])
    for(const [y,h] of [[.05,.1],[HIGH-.03,.06]])for(const a of steps(from,to,14).slice(0,-1)){
      const b=a+(to-from)/14,p=on(a,R,y),q=on(b,R,y)
      parts.push([metal,spun(kit.box(Math.hypot(q[0]-p[0],q[2]-p[2])+.012,h,.05,[0,y,0],.006),(a+b)/2,R*Math.cos((b-a)/2))])
    }
    parts.push(hose(band,steps(from,to,18).map(a=>on(a,R-.03,1.02)),.011,7))
  }
  // Four wings in a cross: stiles, rails, glass, push bars and brushes.
  parts.push(round(metal,[[.05,.016],[.05,.09],[.032,.11],[.032,HIGH-.1],[.05,HIGH-.08],[.05,HIGH+.02]],20))
  for(let i=0;i<4;i++){
    const a=TAU*(i+.5)/4,wing=[],w=R-.075,m=.035+w/2
    wing.push(slab(metal,.05,HIGH-.06,.036,.06,HIGH/2,0,.006),slab(metal,.05,HIGH-.06,.036,.035+w-.025,HIGH/2,0,.006),slab(metal,w,.17,.036,m,.12,0,.006),slab(metal,w,.09,.036,m,HIGH-.075,0,.006))
    wing.push(slab(F.CLEAR,w-.09,HIGH-.32,.008,m,HIGH/2+.03,0,.001))
    // Brushes along the edge, the floor and the soffit.
    wing.push(slab(F.PLASTIC,.026,HIGH-.05,.012,.035+w+.011,HIGH/2,0,.002),slab(F.PLASTIC,w,.03,.012,m,.022,0,.002),slab(F.PLASTIC,w,.03,.012,m,HIGH-.012,0,.002))
    for(const s of [-1,1]){
      wing.push(hose(band,[[.14,1.02,s*.06],[w-.09,1.02,s*.06]],.0125,9))
      for(const x of [.17,w-.12])wing.push(rod(band,[x,1.02,0],[x,1.02,s*.06],.009,7))
      wing.push(slab(band,w-.16,.1,.002,m,.12,s*.019,.0008))
      for(const x of [.12,m,w-.05])for(const y of [.085,.155])wing.push(...kit.screw({at:[x,y,s*.02],out:[0,0,s],r:.005}))
    }
    parts.push(...kit.place(wing,{at:[CX,0,CZ],yaw:a}))
  }
  // Side lights from the drum to the columns, in the plane of the glass.
  for(const [x0,x1] of [[-1.66,CX-R+.02],[CX+R-.02,2.8]]){
    const x=(x0+x1)/2,w=x1-x0
    for(const y of [.06,2.72])parts.push(slab(metal,w,y<1?.12:.08,.07,x,y,.23,.006))
    for(const u of [x0+.03,x1-.03])parts.push(slab(metal,.06,2.7,.07,u,1.36,.23,.006))
    parts.push(slab(band,w-.1,.014,.02,x,1.02,.268,.004))
  }
  return parts
}
// A piece that stands on the wall of the drum at the angle a, its front outwards.
function spun(mesh,a,r=R){
  const [[,out]]=kit.place([[0,mesh]],{at:[CX+r*Math.sin(a),0,CZ+r*Math.cos(a)],yaw:a})
  return out
}
