import {FINISH as F} from '../../src/game/finishes.js'
import {Bag,box,soft,face,prism,moulding,rod,pipe,turnedOn,ball,disc,hoop,range,sides,TAU} from './hills-tools.mjs'
import {geraniums} from './highmoor-chalet.mjs'

// The grand hotel. Its walls and rooms are those of a tower of the game; what is
// here hangs on a bay of 5.2 by 4 m or stands on the roof: turrets, a mansard of
// slates with dormers, the veranda, balconies of iron.
const eight=(bag,make)=>{
  for(let k=0;k<8;k++){
    const side=new Bag()
    make(side,k)
    bag.with(side,m=>m.turned(1,k*TAU/8))
  }
  return bag
}
// Half the length of a side of an octagon whose sides are `r` from the middle.
const half=r=>r*Math.tan(TAU/16)
function sash(bag,x,y,w,h,z,fine){
  bag.put(F.WHITE,box(x,y,z+.03,w+.3,h+.3,.08,'n')).put(F.WINDOW,box(x,y,z+.074,w,h,.004,'nlrtb'))
  bag.put(F.WHITE,box(x,y,z+.082,.06,h,.02,'ntb'),box(x,y+h*.22,z+.082,w,.05,.02,'nlr'))
  if(!fine)return
  bag.put(F.WHITE,...sides.map(s=>box(x+s*w/4,y-h*.14,z+.08,.024,h*.7,.012,'ntb')),box(x,y-h*.14,z+.08,w,.024,.012,'nlr'),box(x,y-h/2-.17,z+.1,w+.5,.09,.2,'n'),
    moulding([[z+.07,h/2+.34],[z+.2,h/2+.3],[z+.2,h/2+.24],[z+.1,h/2+.14],[z+.07,h/2+.14]],x-w/2-.24,x+w/2+.24,true).moved(0,y,0))
  bag.put(F.CREAM,...sides.map(s=>face([x+s*w/2-(s>0?.24:0),y-h/2+.04,z+.0755],[x+s*w/2+(s>0?0:.24),y-h/2+.04,z+.0755],[x+s*w/2+(s>0?0:.16),y+h/2-.03,z+.0755],[x+s*w/2-(s>0?.16:0),y+h/2-.03,z+.0755])))
}
export function turret(fine){
  const bag=new Bag(),h=4,r=2.95,a=half(r)
  eight(bag,side=>{
    side.put(F.OWN,face([-a,0,r],[a,0,r],[a,h,r],[-a,h,r]))
    sash(side,0,1.95,1.15,2.1,r,fine)
    side.put(F.WHITE,moulding([[r,.16],[r+.12,.1],[r+.12,-.02],[r,-.06]],-a-.06,a+.06),moulding([[r,h],[r+.16,h-.04],[r+.16,h-.14],[r+.06,h-.3],[r,h-.32]],-a-.07,a+.07))
    if(fine)side.put(F.WHITE,box(a-.0,h/2,r-.02,.16,h-.5,.12,'nt'),box(-a+.0,h/2,r-.02,.16,h-.5,.12,'nt'),...range(5,i=>box(-a+.25+i*(a*2-.5)/4,h-.42,r+.05,.12,.16,.1,'n')))
  })
  return bag
}
export function cone(fine){
  const bag=new Bag(),n=16,line=[[3.7,0],[3.32,.5],[2.85,1.5]],top=[.07,8.4],m=fine?18:3
  for(let i=1;i<=m;i++){const t=i/m;line.push([2.85+(top[0]-2.85)*t,1.5+(top[1]-1.5)*t])}
  const at=(r,y,k)=>[Math.sin(k/n*TAU)*r,y,Math.cos(k/n*TAU)*r]
  for(let i=0;i<line.length-1;i++){
    const [r,y]=line[i],[q,v]=line[i+1]
    for(let k=0;k<n;k++){
      bag.put(F.OWN,face(at(r,y,k),at(r,y,k+1),at(q,v,k+1),at(q,v,k)))
      if(fine&&i>1&&q>.3)bag.put(F.OWN,face(at(q+.025,v-.03,k),at(q+.025,v-.03,k+1),at(q,v+.03,k+1),at(q,v+.03,k)))
    }
  }
  for(let k=0;k<n;k++)bag.put(F.WHITE,face(at(3.7,0,k+1),at(3.7,0,k),at(2.4,.02,k),at(2.4,.02,k+1)))
  bag.put(F.WHITE,turnedOn([[3.74,-.16],[3.78,.0],[3.7,.05]],n)).put(F.BRASS,turnedOn([[.12,8.2],[.2,8.42],[.07,8.6],[.05,8.9]],fine?10:6),ball(0,9.0,0,.17,fine?10:6,fine?6:4),turnedOn([[.03,9.1],[.012,10]],5))
  // Round-headed dormers on four sides.
  for(let k=0;k<4;k++){
    const own=new Bag().put(F.WHITE,box(0,1.75,2.55,.96,1.3,.5,'nb')).put(F.WINDOW,box(0,1.75,2.805,.6,.9,.004,'nlrtb')).put(F.OWN,prism([[-.66,2.38],[.66,2.38],[.38,2.74],[0,2.92],[-.38,2.74]],1.75,2.95,'n'))
    if(fine)own.put(F.WHITE,box(0,1.75,2.815,.045,.9,.02,'ntb'),box(0,1.85,2.815,.6,.045,.02,'nlr')).put(F.BRASS,ball(0,3.02,2.88,.06,6,4))
    bag.with(own,m=>m.turned(1,k*TAU/4))
  }
  return bag
}
// One bay of the roof: z=0 is the wall below, y=0 its top.
export function mansard(fine){
  const bag=new Bag(),w=5.2,low=[.34,.3],high=[-1.35,3.35],n=fine?17:4
  const at=t=>[low[0]+(high[0]-low[0])*t+.18*Math.sin(t*Math.PI)*-1,low[1]+(high[1]-low[1])*t]
  for(let i=0;i<n;i++){
    const [z,y]=at(i/n),[v,u]=at((i+1)/n)
    bag.put(F.OWN,face([-w/2,y,z],[w/2,y,z],[w/2,u,v],[-w/2,u,v]))
    if(fine){
      bag.put(F.OWN,face([-w/2,y-.012,z+.026],[w/2,y-.012,z+.026],[w/2,y+(u-y)*.8,z+(v-z)*.8+.004],[-w/2,y+(u-y)*.8,z+(v-z)*.8+.004]),face([-w/2,y-.012,z-.01],[w/2,y-.012,z-.01],[w/2,y-.012,z+.026],[-w/2,y-.012,z+.026]))
      for(let x=-w/2+(i%2?.13:.26);x<w/2;x+=.26)bag.put(F.GAP,face([x-.004,y,z+.029],[x+.004,y,z+.029],[x+.004,u-.02,v+.012],[x-.004,u-.02,v+.012]))
    }else bag.put(F.GAP,face([-w/2,y-.02,z+.02],[w/2,y-.02,z+.02],[w/2,y+.02,z+.02],[-w/2,y+.02,z+.02]))
  }
  // Cornice with its gutter, and a roll of lead on the edge above.
  bag.put(F.WHITE,moulding([[.4,.32],[.62,.3],[.62,.16],[.42,.02],[.3,-.12],[.02,-.2]],-w/2,w/2)).put(F.OWN,face([-w/2,3.35,-1.35],[w/2,3.35,-1.35],[w/2,3.6,-2.6],[-w/2,3.6,-2.6]))
  bag.put(F.PATINA,rod([-w/2,3.38,-1.33],[w/2,3.38,-1.33],.07,fine?7:4))
  if(fine)bag.put(F.WHITE,...range(9,i=>box(-w/2+.29+i*.578,.03,.36,.14,.16,.3,'n')))
  // The dormer.
  const z=.12
  bag.put(F.WHITE,box(0,1.42,z-.75,1.8,2.1,1.5,'nb')).put(F.PATINA,prism([[-1.12,2.46],[1.12,2.46],[1.12,2.56],[0,3.12],[-1.12,2.56]],-1.45,z+.16,'n'))
  sash(bag,0,1.42,1.05,1.6,z,fine)
  if(fine)bag.put(F.WHITE,...sides.map(s=>box(s*.78,1.42,z+.04,.16,1.9,.1,'n')),disc(0,2.72,z+.17,.13,10,.03)).put(F.PATINA,ball(0,3.2,z+.08,.09,7,5))
  return bag
}
// The veranda: a floor two steps up, columns with brackets, glass over it and a
// balustrade between the columns. `open` leaves the way to the door free.
export function porch(fine,open=false){
  const bag=new Bag(),w=5.2,out=3.3
  bag.put(F.STONE,box(0,.16,out/2,w,.32,out,'n')).put(F.WOOD,box(0,.325,out/2,w-.02,.012,out-.2,'nb'))
  for(const s of sides){
    const x=s*(w/2)
    bag.put(F.WHITE,fine?turnedOn([[.17,.33],[.17,.6],[.1,.72],[.085,1.6],[.075,2.9],[.15,3.02],[.15,3.1]],10,x,0,out-.16):rod([x,.33,out-.16],[x,3.1,out-.16],.09,6))
    if(!fine)continue
    // Brackets like lace on both sides of the capital.
    bag.put(F.WHITE,pipe(range(7,i=>{const t=i/6*Math.PI/2;return [x-s*(.1+.75*(1-Math.cos(t))),2.35+.72*Math.sin(t),out-.16]}),.022,5),hoop(x-s*.3,2.86,out-.16,.13,.016,12,4))
  }
  bag.put(F.WHITE,box(0,3.2,out-.16,w,.22,.2)).put(F.PATINA,box(0,3.33,out-.02,w,.07,.3)).put(F.CLEAR,face([-w/2,3.34,out],[w/2,3.34,out],[w/2,3.86,0],[-w/2,3.86,0]))
  bag.put(F.WHITE,...range(fine?6:3,i=>box(-w/2+(i+.5)*w/(fine?6:3),3.6,out/2,.05,.07,out+.05).map(v=>{v[1]+=(out/2-v[2])*.158})))
  if(open){
    for(let i=0;i<2;i++)bag.put(F.STONE,box(0,.1-i*.1,out+.18+i*.34,w-.3,.2,.36,'n'))
    return bag
  }
  const rail=(y,k)=>box(0,y,out-.16,w-.2,k,.13)
  bag.put(F.WHITE,rail(1.22,.09),rail(.46,.08))
  if(fine)bag.put(F.WHITE,...range(18,i=>turnedOn([[.035,.5],[.055,.68],[.024,.86],[.045,1.0],[.03,1.18]],6,-w/2+.28+i*.273,0,out-.16)))
  else bag.put(F.WHITE,...range(9,i=>box(-w/2+.4+i*.55,.84,out-.16,.12,.7,.06,'tb')))
  return geraniums(bag,-1.9,1.9,1.36,out-.04,17,fine,.3)
}
// A balcony of cast iron with a floor of stone.
export function iron(fine){
  const bag=new Bag(),w=4.6,d=1
  bag.put(F.STONE,box(0,-.06,d/2,w,.13,d,'n'))
  bag.put(F.BLACK,box(0,.96,d-.05,w,.045,.05),box(0,.08,d-.05,w,.03,.03),...sides.flatMap(s=>[box(s*(w/2-.03),.96,d/2,.05,.045,d-.05),box(s*(w/2-.03),.08,d/2,.03,.03,d-.05)]))
  if(!fine){
    bag.put(F.BLACK,...range(16,i=>box(-w/2+.15+i*(w-.3)/15,.52,d-.05,.03,.86,.02,'tb')),...sides.flatMap(s=>range(3,i=>box(s*(w/2-.03),.52,.2+i*.3,.02,.86,.03,'tb'))))
    return geraniums(bag,-w/2+.2,w/2-.2,.86,d+.06,23,false)
  }
  bag.put(F.STONE,...sides.map(s=>prism([[0,-.12],[.85,-.12],[.7,-.24],[.3,-.36],[0,-.72]].map(p=>p),-.1,.1).turned(1,-Math.PI/2).moved(s*1.6,0,0)))
  for(let i=0;i<24;i++){
    const x=-w/2+.1+i*(w-.2)/23
    bag.put(F.BLACK,rod([x,.08,d-.05],[x,.95,d-.05],.009,4))
    if(i%2)bag.put(F.BLACK,hoop(x-.097,.7,d-.05,.075,.008,10,3),hoop(x-.097,.28,d-.05,.06,.007,10,3))
  }
  for(const s of sides)bag.put(F.BLACK,...range(5,i=>rod([s*(w/2-.03),.08,.12+i*.19],[s*(w/2-.03),.95,.12+i*.19],.009,4)))
  return geraniums(bag,-w/2+.2,w/2-.2,.82,d+.05,23,true,.34)
}
// The gable over the middle of the front, three bays wide, with a clock.
export function crest(fine){
  const bag=new Bag(),z=.35,edge=[[7.8,0],[7.8,1.1],[6.2,1.5],[5.1,3.0],[3.4,3.5],[2.3,5.1],[0,6.4]],line=[...edge,...edge.slice(0,-1).reverse().map(([x,y])=>[-x,y])]
  // Slices one above the other: each is convex.
  for(let i=0;i<edge.length-1;i++){
    const [a,b]=edge[i],[c,d]=edge[i+1]
    if(d-b>.01)bag.put(F.OWN,prism([[-a,b],[a,b],[c,d],[-c,d]],-z,z,i?'':''))
  }
  for(let i=0;i<line.length-1;i++){
    const [a,b]=line[i],[c,d]=line[i+1],l=Math.hypot(c-a,d-b),n=[(d-b)/l,(a-c)/l],k=.1
    bag.put(F.WHITE,face([a,b,z+k],[a+n[0]*.2,b+n[1]*.2,z+k],[c+n[0]*.2,d+n[1]*.2,z+k],[c,d,z+k]),face([a+n[0]*.2,b+n[1]*.2,z+k],[a+n[0]*.2,b+n[1]*.2,-z-k],[c+n[0]*.2,d+n[1]*.2,-z-k],[c+n[0]*.2,d+n[1]*.2,z+k]))
  }
  bag.put(F.WHITE,moulding([[z,.3],[z+.2,.24],[z+.2,.1],[z,.0]],-7.8,7.8))
  bag.put(F.BLACK,disc(0,4.15,z,.92,fine?28:12,.07)).put(F.CREAM,disc(0,4.15,z+.07,.78,fine?28:12,.012))
  bag.put(F.BLACK,...range(12,i=>box(Math.sin(i/12*TAU)*.64,4.15+Math.cos(i/12*TAU)*.64,z+.086,.06,.11,.003,'nlrtb')),box(.0,4.36,z+.088,.05,.5,.003,'nlrtb'),box(.16,4.1,z+.088,.38,.06,.003,'nlrtb'))
  for(const s of sides)sash(bag,s*5.4,.95,1,.8,z,false)
  bag.put(F.BRASS,ball(0,6.72,0,.24,fine?10:6,fine?6:4)).put(F.WHITE,...sides.map(s=>turnedOn([[.34,1.2],[.34,1.45],[.14,1.6],[.3,1.95],[.2,2.3],[0,2.5]],fine?10:6,s*7.3,0,0)))
  return bag
}
export {soft}
// The logs of an upper storey of a house on the square, around its two windows.
export function clad(fine){
  const bag=new Bag(),w=5.2,h=4,holes=[-1.3,1.3],a=.76,low=.62,high=3.52,z=.08
  const fields=[[-w/2,-1.3-a,0,h],[-1.3+a,1.3-a,0,h],[1.3+a,w/2,0,h],...holes.flatMap(x=>[[x-a,x+a,0,low],[x-a,x+a,high,h]])]
  if(!fine)return bag.put(F.OWN,...fields.map(([l,r,b,t])=>box((l+r)/2,(b+t)/2,z,r-l,t-b,.16,'ntb')))
  const n=18,step=h/n
  for(let i=0;i<n;i++){
    const b=i*step,t=b+step,c=(b+t)/2
    const runs=t<=low+.02||b>=high-.02?[[-w/2,w/2]]:[[-w/2,-1.3-a],[-1.3+a,1.3-a],[1.3+a,w/2]]
    // A log with a flat face and rounded edges, a groove between it and the next.
    for(const [l,r] of runs)bag.put(F.OWN,moulding([[.05,t],[.13,t-.012],[.16,t-.05],[.16,b+.05],[.13,b+.012],[.05,b]],l,r,true))
    if(i%3===0)bag.put(F.OWN,...sides.map(s=>box(s*(w/2-.0),c,.2,.16,step-.02,.12,'n')))
  }
  return bag
}
