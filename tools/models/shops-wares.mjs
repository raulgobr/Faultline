import {tubeMesh} from './kit-core.mjs'
import {F,INK,Kit,SPECIAL,TAU,body,bx,choose,crate,edged,egg,quad,special,turned} from './shops-tools.mjs'

// Things that stand in shop windows. Each function adds one of them to a kit,
// its foot at (x,y,z). Few corners each: there are hundreds of them.
const COVERS=[INK.NAVY,INK.WINE,INK.FOREST,INK.MUSTARD,INK.TEAL,INK.CLAY,INK.BLACK,INK.WHITE,INK.SKY,INK.PINK,INK.PLUM,INK.OLIVE,INK.CREAM]
export const lamp=(colour,mesh)=>[F.OWN,special(mesh,SPECIAL.LIGHT,colour)]
const tilt=(mesh,x,y,z,back,turn=0)=>mesh.turned(0,-back).turned(1,turn).moved(x,y,z)

// A book that leans on its stand and shows its cover.
export function bookUp(kit,r,x,y,z,s=1){
  const w=r(.13,.17)*s,h=r(.19,.25)*s,cover=choose(r,COVERS),title=choose(r,[INK.CREAM,INK.WHITE,INK.GOLD,INK.BLACK]),turn=r(-.2,.2)
  const put=m=>tilt(m,x,y,z,.2,turn)
  kit.own(cover,put(crate(-w/2,w/2,0,h,0,.022,'flru')))
  kit.own(title,put(crate(-w*.36,w*.36,h*.6,h*.86,.022,.0232,'f')))
  if(r()<.6)kit.own(choose(r,COVERS),put(crate(-w*.3,w*.3,h*.14,h*.5,.022,.0232,'f')))
}
export function bookPile(kit,r,x,y,z,n=4){
  for(let i=0;i<n;i++){
    const t=r(.018,.036),w=r(.15,.19),d=r(.21,.25),a=r(-.25,.25)
    kit.own(choose(r,COVERS),crate(-w/2,w/2,0,t,-d/2,d/2,'flru').turned(1,a).moved(x,y,z))
    kit.own(INK.CREAM,crate(-w/2+.003,w/2+.0008,.003,t-.003,-d/2-.0008,d/2+.0008,'r').turned(1,a).moved(x,y,z))
    y+=t
  }
  return y
}
// A shelf board full of spines, seen from the front.
export function spines(kit,r,x0,x1,y,z,high=.25){
  for(let x=x0;x<x1-.03;){
    const w=r(.018,.045),h=high*r(.72,.98),c=choose(r,COVERS)
    kit.own(c,crate(x,x+w-.0015,y,y+h,z-.16,z,'fu'),r(.8,1.1))
    if(r()<.5)kit.own(INK.GOLD,crate(x+.003,x+w-.0045,y+h*.72,y+h*.78,z,z+.0008,'f'))
    x+=w
  }
}
const GLASS=[INK.BOTTLE,INK.AMBER,INK.CLEAR,INK.CLARET]
export function bottle(kit,r,x,y,z,{glass=choose(r,GLASS),h=r(.27,.33),R=.037,label=choose(r,[INK.CREAM,INK.WHITE,INK.GOLD,INK.WINE,INK.NAVY]),n=8}={}){
  kit.own(glass,turned(x,z,[[R*.9,y],[R,y+.01],[R,y+h*.58],[R*.86,y+h*.66],[R*.38,y+h*.78],[R*.36,y+h*.95],[0,y+h*.95]],n))
  kit.own(label,turned(x,z,[[R+.0008,y+h*.16],[R+.0008,y+h*.46]],n))
  kit.own(choose(r,[INK.GOLD,INK.BLACK,INK.WINE]),turned(x,z,edged([[R*.42,y+h*.88],[R*.42,y+h],[0,y+h]]),6))
}
export function can(kit,x,y,z,colour,R=.042,h=.115,n=9){
  kit.own(colour,turned(x,z,[[R,y+.006],[R,y+h-.006]],n))
  kit.own(INK.CREAM,turned(x,z,[[R+.0008,y+h*.3],[R+.0008,y+h*.62]],n))
  kit.add(F.STEEL,turned(x,z,[[R,y+h-.006],[R*.94,y+h],[R*.88,y+h-.004],[0,y+h-.004]],n))
}
export function pack(kit,r,x,y,z,w,h,d,colour=choose(r,COVERS)){
  kit.own(colour,crate(x-w/2,x+w/2,y,y+h,z-d/2,z+d/2))
  kit.own(choose(r,[INK.WHITE,INK.MUSTARD,INK.CREAM]),crate(x-w*.38,x+w*.38,y+h*.55,y+h*.84,z+d/2,z+d/2+.001,'f'))
  kit.own(choose(r,[INK.ORANGE,INK.APPLE,INK.SKY,INK.LEMON]),crate(x-w*.3,x+w*.3,y+h*.12,y+h*.45,z+d/2,z+d/2+.001,'f'))
}
export function loaf(kit,r,x,y,z,long=.15,round=.07){
  const a=r(-.4,.4)
  kit.own(INK.CRUST,egg(0,round*.72,0,long,round*.82,round,9,5).turned(1,a).moved(x,y,z),r(.85,1.1))
  for(let i=-1;i<=1;i++)kit.own(INK.GOLDEN,egg(i*long*.5,round*1.38,0,.012,.02,round*.6,5,3).turned(1,a+.35).moved(x,y,z),1.1)
}
export function baguette(kit,r,x,y,z,lean,turn){
  const h=r(.52,.62),m=egg(0,h/2,0,.033,h/2,.03,7,7)
  kit.own(INK.CRUST,m.turned(2,lean).turned(1,turn).moved(x,y,z),r(.85,1.1))
  for(let i=0;i<4;i++)kit.own(INK.GOLDEN,egg(.012,h*(.3+i*.16),.026,.012,.035,.006,5,3).turned(2,lean).turned(1,turn).moved(x,y,z),1.15)
}
// Wicker basket: a staved cone with a braided rim.
export function basket(kit,x,y,z,R=.17,h=.2){
  kit.add(F.WOOD,turned(x,z,[[R*.78,y],[R,y+h],[R*.93,y+h],[R*.72,y+.02]],14))
  for(const k of [.3,.62,1])kit.own(INK.TAN,tubeMesh(Array.from({length:14},(_,i)=>{const a=TAU*i/14,q=(R*(.78+.22*k))+.003;return [x+q*Math.sin(a),y+h*k,z+q*Math.cos(a)]}),k===1?.013:.007,{n:4,closed:true}))
}
export function croissant(kit,r,x,y,z){
  const a=r(0,TAU),path=[-1,-.6,0,.6,1].map(t=>[.055*Math.sin(t*1.35),.022,-.04*Math.cos(t*1.35)])
  kit.own(INK.GOLDEN,tubeMesh(path,t=>.028*Math.sin(Math.PI*(.08+.84*t))+.002,{n:6}).turned(1,a).moved(x,y,z),r(.8,1.05))
}
// Cake on a footed stand under a glass bell.
export function cakeStand(kit,r,x,y,z,{bell=true,cake=choose(r,[INK.PINK,INK.CREAM,INK.BROWN,INK.LEMON])}={}){
  kit.add(F.CERAMIC,turned(x,z,edged([[.075,y],[.07,y+.012],[.018,y+.025],[.018,y+.13],[.15,y+.145],[.155,y+.158],[0,y+.158]]),14))
  kit.own(cake,turned(x,z,edged([[.115,y+.158],[.115,y+.25],[.1,y+.262],[0,y+.262]]),14))
  kit.own(INK.WHITE,turned(x,z,[[.1165,y+.2],[.1165,y+.21]],14))
  for(let i=0;i<7;i++)kit.own(INK.APPLE,egg(x+.082*Math.sin(TAU*i/7),y+.272,z+.082*Math.cos(TAU*i/7),.012,.012,.012,5,3))
  if(bell)kit.special(SPECIAL.PANE,0,turned(x,z,[[.138,y+.16],[.138,y+.29],[.11,y+.35],[.05,y+.38],[.012,y+.385],[.014,y+.41],[0,y+.415]],12))
}
export function cup(kit,x,y,z,colour=INK.WHITE,s=1){
  kit.own(colour,turned(x,z,[[.02*s,y+.006],[.034*s,y+.02*s],[.04*s,y+.062*s],[.036*s,y+.062*s],[.03*s,y+.05*s],[0,y+.05*s]],9),1.1)
  kit.own(colour,turned(x,z,[[.02*s,y],[.066*s,y+.008],[.06*s,y+.01],[0,y+.006]],10),1.05)
  kit.own(colour,tubeMesh([[x+.036*s,y+.05*s,z],[x+.058*s,y+.045*s,z],[x+.056*s,y+.024*s,z],[x+.03*s,y+.018*s,z]],.005*s,{n:4}))
}
export function wineGlass(kit,x,y,z,wine=false){
  kit.special(SPECIAL.PANE,0,turned(x,z,[[.034,y],[.004,y+.008],[.004,y+.09],[.03,y+.11],[.04,y+.145],[.033,y+.2]],9))
  if(wine)kit.own(INK.CLARET,turned(x,z,[[.004,y+.095],[.029,y+.112],[.037,y+.135],[0,y+.135]],8))
}
// Fruit in a tilted box: single pieces that lie on each other.
export function fruitBox(kit,r,x,y,z,colour,{w=.4,d=.34,R=.037,lean=.42,layers=2,leaves=false}={}){
  const box=new Kit(),t=.012,h=.11
  box.add(F.WOOD,crate(-w/2,w/2,0,h,d/2-t,d/2),crate(-w/2,-w/2+t,0,h+.02,-d/2,d/2),crate(w/2-t,w/2,0,h+.02,-d/2,d/2),crate(-w/2,w/2,0,h+.03,-d/2,-d/2+t),
    crate(-w/2,w/2,.0,.02,-d/2,d/2,'u'))
  const nx=Math.floor((w-.03)/(R*2.03)),nz=Math.floor((d-.03)/(R*2.03))
  for(let k=0;k<layers;k++)for(let i=0;i<nx-k;i++)for(let j=0;j<nz-k;j++){
    if(k===layers-1&&k&&r()<.22)continue
    const px=(i-(nx-1-k)/2)*R*2.03+r(-.004,.004),pz=(j-(nz-1-k)/2)*R*2.03+r(-.004,.004),py=h-R*.4+k*R*1.45+r(-.004,.004)
    box.own(colour,egg(px,py,pz,R,R*r(.88,1),R,7,3),r(.78,1.15))
    if(leaves&&r()<.3)box.add(F.LEAF,quad([px,py+R,pz],[px+.02,py+R+.012,pz+.01],[px+.045,py+R+.006,pz],[px+.02,py+R+.004,pz-.012],[0,1,0]))
    else if(k===layers-1||layers===1)box.own(INK.BROWN,crate(px-.002,px+.002,py+R*.9,py+R*1.2,pz-.002,pz+.002,'flr'))
  }
  for(const [f,m] of box.parts)kit.parts.push([f,m.turned(0,lean).moved(x,y,z)])
}
export function tag(kit,x,y,z,w=.09,h=.055){
  kit.own(INK.CREAM,tilt(crate(-w/2,w/2,0,h,0,.002,'f'),x,y,z,.25),1.15)
  kit.own(INK.BLACK,tilt(crate(-w*.32,w*.32,h*.55,h*.78,.002,.003,'f'),x,y,z,.25))
  kit.own(INK.APPLE,tilt(crate(-w*.3,w*.1,h*.18,h*.4,.002,.003,'f'),x,y,z,.25))
}
// A shoe from oval sections along its length.
export function shoe(kit,x,y,z,colour,{turn=0,heel=0,s=1}={}){
  const m=body([[0,.018,.022,0,.02],[.03,.028,.036,0,.022],[.1,.032,.05,0,.03],[.16,.036,.036,0,.022],[.22,.038,.028,0,.016],[.262,.024,.02,0,.012],[.275,.004,.008,0,.01]],8,8)
    .turned(0,Math.PI/2).map(v=>{const k=heel*Math.max(0,.12-v[2])*6;v[1]=-v[1];v[4]=-v[4];v[1]+=k})
  for(let i=0;i<m.v.length;i+=3)[m.v[i+1],m.v[i+2]]=[m.v[i+2],m.v[i+1]]
  const low=m.map(v=>{v[1]=Math.max(.012,v[1]+.012)})
  const go=q=>q.map(v=>{for(const k of [0,1,2])v[k]*=s}).turned(1,turn).moved(x,y,z)
  kit.own(colour,go(low))
  kit.own(INK.BROWN,go(crate(-.034,.034,0,.012,.01,.27)))
  if(heel)kit.own(INK.BLACK,go(crate(-.014,.014,0,heel*.7,.0,.028)))
}
export function handbag(kit,x,y,z,colour,turn=0,s=1){
  const go=q=>q.map(v=>{for(const k of [0,1,2])v[k]*=s}).turned(1,turn).moved(x,y,z)
  kit.own(colour,go(bx(-.14,.14,0,.2,-.05,.05,.02).map(v=>{const k=1-v[1]*.9;v[0]*=k+.12;v[2]*=k})))
  kit.own(colour,go(bx(-.105,.105,.09,.205,.034,.052,.008)),.8)
  kit.add(F.BRASS,go(bx(-.014,.014,.09,.115,.05,.058,.003)))
  kit.own(colour,go(tubeMesh([[-.08,.19,.0],[-.07,.29,0],[0,.33,0],[.07,.29,0],[.08,.19,0]],.007,{n:5})),.8)
}
// Vase or pot with a bunch in it.
export function flowers(kit,r,x,y,z,{pot=F.CERAMIC,R=.07,h=.2,bloom=choose(r,[INK.ROSE,INK.PINK,INK.LILAC,INK.LEMON,INK.WHITE,INK.ORANGE]),n=11,tall=.26,size=.026}={}){
  kit.add(pot,turned(x,z,[[R*.72,y],[R*.86,y+h*.3],[R,y+h],[R*.94,y+h+.006],[R*.9,y+h-.01]],12))
  for(let i=0;i<n;i++){
    const a=TAU*i*.382+r(0,.5),q=Math.sqrt((i+.5)/n),out=q*R*1.9,up=y+h+tall*(1-.35*q)*r(.85,1.1),px=x+out*Math.sin(a),pz=z+out*Math.cos(a)
    kit.own(INK.LEAF,tubeMesh([[x+.3*(px-x),y+h*.8,z+.3*(pz-z)],[px,up,pz]],.0035,{n:3,caps:false}))
    kit.own(bloom,egg(px,up,pz,size,size*.8,size,6,3),r(.8,1.15))
    if(i%3===0)kit.own(INK.GOLDEN,egg(px,up+size*.55,pz,size*.4,size*.35,size*.4,5,2))
    if(i%2)leafBlade(kit,px,up-.07,pz,a,.11,.028)
  }
}
// A blade that rises and bends over, folded along its middle. Both sides.
export function leafBlade(kit,x,y,z,a,long,wide,rise=.4,steps=1){
  const c=Math.sin(a),d=Math.cos(a),lift=t=>long*rise*Math.sin(t*2.2)
  const at=(t,s)=>{const q=wide*s*Math.sin(Math.PI*Math.min(1,.12+t*.88)**.8);return [x+c*long*t+d*q,y+lift(t)+Math.abs(s)*wide*.35,z+d*long*t-c*q]}
  for(let i=0;i<=steps;i++){
    const t=i/(steps+1),u=(i+1)/(steps+1),slope=Math.cos((t+u)*1.1)*rise*2.2,k=1/Math.hypot(slope,1),n=[-c*slope*k,k,-d*slope*k]
    for(const s of [-1,1]){
      const p=[at(t,0),at(t,s),at(u,s),at(u,0)],lit=[n[0]-d*s*.35,n[1],n[2]+c*s*.35],shade=.82+.28*u
      kit.own(INK.LEAF,s>0?quad(p[0],p[1],p[2],p[3],lit):quad(p[3],p[2],p[1],p[0],lit),shade)
      kit.own(INK.LEAF,s>0?quad(p[3],p[2],p[1],p[0],lit.map(v=>-v)):quad(p[0],p[1],p[2],p[3],lit.map(v=>-v)),shade*.75)
    }
  }
}
export function plant(kit,r,x,y,z,{R=.11,h=.2,n=14,long=.3,pot=F.TERRACOTTA}={}){
  kit.add(pot,turned(x,z,edged([[R*.7,y],[R*.95,y+h*.8],[R*1.05,y+h*.8],[R*1.05,y+h],[R*.92,y+h],[R*.9,y+h*.88],[0,y+h*.88]]),12))
  for(let i=0;i<n;i++)leafBlade(kit,x+r(-.03,.03),y+h*.9+r(0,.05),z+r(-.03,.03),TAU*i*.382,long*r(.55,1.05),long*.075,r(.45,1.5),long>.35?2:1)
}
export function screen(kit,x,y,z,w,h,turn=0){
  const go=m=>m.turned(1,turn).moved(x,y,z)
  kit.add(F.GLOSS_BLACK,go(bx(-w/2,w/2,.05,.05+h,-.03,0,.006)),go(bx(-.025,.025,0,.06,-.03,-.012,.003)))
  kit.add(F.PLASTIC,go(bx(-w*.22,w*.22,0,.012,-.09,.06,.004)))
  kit.special(SPECIAL.LIGHT,4,go(quad([-w/2+.012,.066,.0008],[w/2-.012,.066,.0008],[w/2-.012,.034+h,.0008],[-w/2+.012,.034+h,.0008],[0,0,1])))
}
export function speaker(kit,x,y,z,w=.18,h=.3,d=.2,wood=true){
  kit.add(wood?F.WOOD:F.PLASTIC,bx(x-w/2,x+w/2,y,y+h,z-d,z,.005))
  for(const [k,R] of [[.3,.38],[.74,.2]])kit.add(F.PLASTIC,turned(0,0,edged([[w*R,0],[w*R,.006],[w*R*.86,.008],[w*R*.3,-.008+.012],[0,.01]]),12).turned(0,Math.PI/2).moved(x,y+h*k,z))
}
// Half a dozen records or covers that lean in a bin.
export function records(kit,r,x0,x1,y,z,depth=.34){
  kit.add(F.WOOD,crate(x0,x1,y,y+.2,z-.012,z),crate(x0,x0+.012,y,y+.2,z-depth,z),crate(x1-.012,x1,y,y+.2,z-depth,z))
  for(let i=0,k=0;i<depth-.03;i+=.02,k++)kit.own(choose(r,COVERS),tilt(crate(x0+.02,x1-.02,0,.3,-.004,0,k%3?'fu':'flru'),0,y+.02,z-.02-i,.16+r(-.03,.05)),r(.7,1.1))
}
export function glassStool(kit,x,y0,z,h=.72,seat=INK.APPLE){
  kit.add(F.CHROME,turned(x,z,edged([[.18,y0],[.17,y0+.02],[.035,y0+.035],[.028,y0+h-.05],[.15,y0+h-.05],[.165,y0+h-.04],[.165,y0+h-.02]]),14))
  kit.own(seat,turned(x,z,[[.165,y0+h-.02],[.172,y0+h+.01],[.155,y0+h+.035],[.08,y0+h+.045],[0,y0+h+.046]],14))
  kit.add(F.CHROME,tubeMesh(Array.from({length:12},(_,i)=>[x+.13*Math.sin(TAU*i/12),y0+.24,z+.13*Math.cos(TAU*i/12)]),.008,{n:4,closed:true}))
}
// A shade on a cord, with a bulb that burns as long as the shop has power.
export function pendant(kit,x,y,z,{kind='cone',colour=INK.BLACK,top=3.16}={}){
  kit.add(F.RUBBER,crate(x-.004,x+.004,y+.16,top,z-.004,z+.004,'flr'))
  if(kind==='globe'){kit.parts.push(lamp(0,egg(x,y,z,.12,.12,.12,12,8)));kit.add(F.BRASS,turned(x,z,edged([[.03,y+.11],[.03,y+.16],[0,y+.17]]),8));return}
  kit.own(colour,turned(x,z,[[.19,y-.02],[.17,y+.03],[.07,y+.11],[.035,y+.17],[0,y+.18]],16))
  kit.own(INK.CREAM,turned(x,z,[[.188,y-.02],[.165,y+.026],[.066,y+.1],[0,y+.12]],16,{inward:true}),1.2)
  kit.parts.push(lamp(0,egg(x,y+.02,z,.04,.05,.04,8,5)))
}
export const shelfBoard=(kit,x0,x1,y,z0,z1,finish=F.WOOD)=>kit.add(finish,bx(x0,x1,y-.024,y,z0,z1,.003))
