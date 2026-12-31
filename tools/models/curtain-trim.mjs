import {FINISH as F} from '../../src/game/finishes.js'
import {Bay,HALF} from './curtain-kit.mjs'

// What runs along or stands at the edge of the towers in parts of its own:
// ledges between storeys, and the posts at the corners. Their colour is that
// of the part. Heights count from the middle of the part here.
const mid=y=>y+2

// A folded metal ledge with a rail on it for the cradle of the window
// cleaners. Its box is 5.2 x .235 x .88 m.
export function ledge(){
  const bay=new Bay(),front=.44,low=mid(-.1175),high=mid(.1175)
  const profile=[[low+.02,.12],[low+.02,front-.05],[low,front-.046],[low,front-.012],[low+.008,front-.004],[low+.07,front-.004],[low+.074,front-.016],[low+.086,front-.016],[low+.09,front],[high-.026,front],[high-.014,front-.012],[high,.12]]
  const xs=[-HALF,-HALF/2,0,HALF/2,HALF]
  for(let i=0;i<4;i++){
    const a=xs[i]+.004,b=xs[i+1]-.004
    bay.bar('wall','x',a,b,profile,{ends:0})
    for(const x of [a+.05,(a+b)/2,b-.05])bay.stud(F.STEEL,x,low+.15,front,.009,.005,6)
    // Slots in the underside let the hollow breathe.
    for(let k=0;k<4;k++){
      const x=a+.16+k*(b-a-.32)/3
      bay.put(F.GAP,[[x-.07,low+.0192,.25],[x+.07,low+.0192,.25],[x+.07,low+.0192,.285],[x-.07,low+.0192,.285]],[0,-1,0])
    }
  }
  bay.bar(F.GAP,'x',-HALF,HALF,[[low+.03,.12],[low+.03,front-.02],[high-.03,front-.02],[high-.012,.12]])
  const y=high+.075,z=front-.07
  bay.rod(F.STEEL,[-HALF,y,z],[HALF,y,z],.0225,7)
  for(const x of [-HALF*.75,-HALF*.25,HALF*.25,HALF*.75]){
    bay.rod(F.STEEL,[x,high-.014,z],[x,y,z],.013,5)
    bay.box(F.STEEL,[x-.045,x+.045],[high-.012,high+.0],[z-.045,z+.045])
  }
  return bay
}
// A precast course with a drip under its nose, in two stones to a bay.
export function course(){
  const bay=new Bay(),front=.44,low=mid(-.1175),high=mid(.1175)
  const profile=[[low+.012,.12],[low+.012,front-.075],[low+.03,front-.07],[low+.03,front-.05],[low,front-.045],[low,front-.012],[low+.012,front],[high-.04,front],[high-.026,front-.014],[high,.12]]
  for(const [a,b] of [[-HALF+.006,-.006],[.006,HALF-.006]])bay.bar('wall','x',a,b,profile,{ends:2})
  bay.bar(F.GAP,'x',-HALF,HALF,[[low+.03,.12],[low+.03,front-.03],[high-.045,front-.03],[high-.012,.12]])
  // A strip of lead over the joint, dressed down.
  for(const x of [-HALF,0,HALF])bay.box(F.DARK_STEEL,[Math.max(-HALF,x-.05),Math.min(HALF,x+.05)],[high-.03,high-.022],[.2,front-.02])
  return bay
}
// A corner clad in folded sheet. It looks the same from all sides, because one
// part serves every corner. Its box is .435 m wide and a storey high.
export function post(){
  const bay=new Bay(),h=.2175,r=.018
  for(const [y0,y1] of [[.005,1.995],[2.005,3.995]])for(let k=0;k<4;k++){
    const c=Math.cos(k*Math.PI/2),s=Math.sin(k*Math.PI/2),at=(x,z)=>[x*c+z*s,-x*s+z*c]
    // One face with a shadow gap down its middle and a rounded edge.
    const line=[[-h+r,h],[-.016,h],[-.012,h-.012],[.012,h-.012],[.016,h],[h-r,h],[h-r*.3,h-r*.3],[h,h-r]]
    for(let i=0;i<line.length-1;i++){
      const [a,b]=[line[i],line[i+1]],[p,q]=[at(...a),at(...b)],l=Math.hypot(b[0]-a[0],b[1]-a[1])
      const flat=[-(b[1]-a[1])/l,(b[0]-a[0])/l],round=i===5?[[0,1],[.7,.7]]:i===6?[[.7,.7],[1,0]]:[flat,flat]
      const [m,n]=round.map(v=>at(...v))
      bay.put(i===2?F.GAP:'wall',[[p[0],y0,p[1]],[q[0],y0,q[1]],[q[0],y1,q[1]],[p[0],y1,p[1]]],[[m[0],0,m[1]],[n[0],0,n[1]],[n[0],0,n[1]],[m[0],0,m[1]]])
    }
  }
  bay.box(F.GAP,[-h+.014,h-.014],[0,4],[-h+.014,h-.014],{skip:'ud'})
  bay.put(F.GAP,[[-h+.014,0,-h+.014],[h-.014,0,-h+.014],[h-.014,4,-h+.014],[-h+.014,4,-h+.014]],[0,0,-1])
  for(const y of [.06,1.94,2.06,3.94])for(const x of [-.15,.15]){
    bay.stud(F.STEEL,x,y,h,.0075,.0035,6)
  }
  return bay
}
