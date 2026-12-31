import {FINISH as F} from '../../src/game/finishes.js'
import {Bay,cap,halfOf,louvres,shifted,W,HALF,FRONT} from './curtain-kit.mjs'

// Glass towers: aluminium mullions with snap-on caps, coated glass, shadow
// boxes over the floors. The openings are those of CURTAIN in facade-layout.js.
export const GLASS=FRONT-.075
const NOSE=FRONT+.024,HEAD=3.14,JOINT=3.62
const PIER=.032

// One upright: its cap in two lengths with a sleeve in the joint, and the line
// where two units meet. `side` keeps the half that belongs to this bay.
function mullion(bay,x,side=0,nose=NOSE){
  const cut=points=>shifted(side?halfOf(points,side):points,x),outline=cut(cap(PIER,GLASS+.008,nose,.006))
  bay.bar('wall','y',0,JOINT-.005,outline,{ends:1}).bar('wall','y',JOINT+.005,4,outline,{ends:-1})
  bay.bar(F.DARK_STEEL,'y',JOINT-.02,JOINT+.02,cut(cap(PIER-.004,GLASS+.008,nose-.007,.002)))
  const lo=side>0?0:-.0035,hi=side<0?0:.0035
  bay.put(F.GAP,[[x+lo,0,nose+.0012],[x+hi,0,nose+.0012],[x+hi,4,nose+.0012],[x+lo,4,nose+.0012]],[0,0,1])
  if(side)return
  // The screws of the splice.
  for(const y of [JOINT-.045,JOINT+.045])bay.stud(F.STEEL,x+.016,y,nose,.0065,.0022,6)
}
// A level cap between two uprights. Its top slopes, and water leaves through
// two slots.
function transom(bay,x0,x1,y,{half=.026,nose=NOSE-.012,slots=true}={}){
  bay.bar('wall','x',x0+PIER-.003,x1-PIER+.003,[[y-half,GLASS+.008],[y-half,nose-.004],[y-half+.004,nose],[y+half-.009,nose],[y+half,nose-.009],[y+half,GLASS+.008]])
  if(slots)for(const x of [x0+(x1-x0)*.24,x0+(x1-x0)*.76])
    bay.put(F.GAP,[[x-.017,y-half+.007,nose+.0014],[x+.017,y-half+.007,nose+.0014],[x+.017,y-half+.013,nose+.0014],[x-.017,y-half+.013,nose+.0014]],[0,0,1])
}
// A top-hung sash that stands open. The room shows in the gap behind it.
function vent(bay,[x0,x1,y0,y1],angle){
  bay.ring('trim',[x0,x1,y0,y1],[[0,GLASS+.012],[.022,GLASS+.012],[.022,GLASS-.05]])
  bay.sheet('glass',[x0+.02,x1-.02,y0+.02,y1-.02],GLASS-.05,0)
  const a=x0+.014,b=x1-.014,c=y0+.012,top=y1-.016
  bay.hinged(top,GLASS+.016,angle,sash=>{
    const z=GLASS+.016
    sash.ring('trim',[a,b,c,top],[[0,z-.028],[0,z+.018],[.005,z+.022],[.036,z+.022],[.04,z+.018],[.04,z+.004]])
    sash.glazing('glass',[a+.04,b-.04,c+.04,top-.04],z+.004)
    // Its back, seen from below and through the panes beside it.
    sash.put(F.DARK_STEEL,[[a,c,z-.028],[b,c,z-.028],[b,top,z-.028],[a,top,z-.028]],[0,0,-1])
    sash.box(F.ALUMINIUM,[(a+b)/2-.055,(a+b)/2+.055],[c+.012,c+.03],[z-.052,z-.028],{skip:'f'})
    for(const x of [a+.09,b-.09])sash.box(F.STEEL,[x-.028,x+.028],[top-.012,top+.008],[z+.004,z+.027],{bevel:.004,skip:'u'})
  })
  // Scissor stays on both sides.
  const high=top-c,z=GLASS+.016
  for(const x of [a+.012,b-.012]){
    const y=top-high*.62*Math.cos(angle),out=z+high*.62*Math.sin(angle)-.02
    bay.rod(F.STEEL,[x,y1-high*.86,GLASS-.02],[x,y,out],.005,4)
    bay.rod(F.STEEL,[x,y1-high*.36,GLASS-.02],[x,y,out],.005,4)
  }
}
// Blades that shade the window heads, on brackets at every upright.
function shades(bay,n){
  const y=HEAD+.045,c=W/n
  for(let i=0;i<=n;i++){
    const x=-HALF+i*c,l=i?x-.006:x,r=i<n?x+.006:x
    const at=[[y-.03,NOSE],[y-.03,NOSE+.29],[y-.012,NOSE+.33],[y+.016,NOSE+.33],[y+.05,NOSE+.1],[y+.05,NOSE]]
    for(const [side,s] of [[l,-1],[r,1]])if(l!==r||s===(i?-1:1))
      for(let k=2;k<at.length;k++)bay.put('wall',[at[0],at[k-1],at[k]].map(([v,z])=>[side,v,z]),[s,0,0])
    for(let k=0;k<5;k++){
      const [p,q]=[at[k],at[k+1]],dy=q[0]-p[0],dz=q[1]-p[1]
      bay.put('wall',[[l,...p],[r,...p],[r,...q],[l,...q]],[0,-dz,dy])
    }
    for(const v of [-.012,.03])if(i&&i<n)bay.stud(F.STEEL,x+.018,y+v,NOSE,.008,.006,6)
  }
  for(let k=0;k<3;k++){
    const z=NOSE+.075+k*.098,t=.5,half=.043
    const at=(u,v)=>[y+.004+u*Math.sin(t)+v*Math.cos(t),z-u*Math.cos(t)+v*Math.sin(t)]
    const wing=[at(half,0),at(half*.55,.009),at(-half*.3,.0105),at(-half,.002),at(-half,-.002),at(-half*.3,-.0085),at(half*.55,-.007),at(half,0)]
    for(let e=0;e<wing.length-1;e++){
      const p=wing[e],q=wing[e+1],m=[(p[0]+q[0])/2-y-.004,(p[1]+q[1])/2-z]
      let ny=q[1]-p[1],nz=-(q[0]-p[0])
      if(ny*m[0]+nz*m[1]<0){ny=-ny;nz=-nz}
      bay.put('wall',[[-HALF,...p],[HALF,...p],[HALF,...q],[-HALF,...q]],[0,ny,nz])
    }
  }
}
// n windows across, sill: where the glass begins. kind: what is special.
export function glassBay({n,sill,open=[],shade=false,plant=false,split=null}){
  const bay=new Bay(),c=W/n,low=sill<.2
  bay.shell(GLASS-.004)
  for(let i=0;i<=n;i++)mullion(bay,-HALF+i*c,i===0?1:i===n?-1:0)
  for(let i=0;i<n;i++){
    const x0=-HALF+i*c,x1=x0+c,a=x0+.026,b=x1-.026
    transom(bay,x0,x1,HEAD,{slots:false})
    transom(bay,x0,x1,sill)
    const vented=open.includes(i),div=vented?sill+.98:split
    if(div){
      transom(bay,x0,x1,div,{half:.021,nose:NOSE-.016,slots:false})
      bay.glazing('glass',[a,b,div+.016,HEAD-.02],GLASS)
      if(vented)vent(bay,[a,b,sill+.02,div-.016],.2+.05*(i%2))
      else bay.glazing('glass',[a,b,sill+.02,div-.016],GLASS)
    }else if(plant)louvres(bay,[a,b,sill+.02,HEAD-.02],GLASS+.004)
    else bay.glazing('glass',[a,b,sill+.02,HEAD-.02],GLASS)
    const over=low?4+sill-.02:3.996
    bay.glazing('panel',[a,b,HEAD+.02,over],GLASS)
    if(!low)bay.glazing('panel',[a,b,.004,sill-.02],GLASS)
  }
  // A steel button on one upright holds the cradle of the window cleaners.
  const x=-HALF+c*(n>3?2:1)
  bay.stud(F.STEEL,x,2.02,NOSE,.021,.006,8).stud(F.STEEL,x,2.02,NOSE+.006,.009,.03,7).stud(F.STEEL,x,2.02,NOSE+.036,.0165,.007,8)
  if(shade)shades(bay,n)
  return bay
}
