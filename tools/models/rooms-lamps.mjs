import {F,TAU,DARK,HARD,SHADE} from './rooms-kit.mjs'

// Table lamp and standing lamp: pleated shades with a rim, a bulb and a cord.
export function tableLamp(m){
  m.lathe(HARD,0,0,0,[[0,0],[.062,0],[.066,.008],[.05,.022],[.042,.04],[.058,.1],[.062,.14],[.046,.19],[.022,.215],[.02,.235],[0,.24]],24)
  m.drum(F.BRASS,0,.235,0,.009,.08,8)
  shade(m,0,.3,0,.15,.1,.2)
  if(m.fine)m.cord(F.BLACK,.0022,[[0,.006,-.06],[.02,.003,-.1],[-.03,.003,-.15]],4,4).ball(F.LAMP,0,.36,0,.026,10)
}
function shade(m,x,y,z,r,top,h){
  const n=m.n(48,16),pleat=m.fine?.0022:0
  m.skin(SHADE,n,1,(u,v)=>{const a=u*TAU,w=(r+(top-r)*v)+pleat*Math.cos(a*24);return [x+Math.sin(a)*w,y+h*v,z+Math.cos(a)*w]})
  m.skin(SHADE,m.n(20,10),1,(u,v)=>{const a=u*TAU,w=r-.004+(top-r)*v;return [x+Math.sin(a)*w,y+h*v,z+Math.cos(a)*w]},{flip:true})
  if(!m.fine)return
  for(const [q,c] of [[y,r],[y+h,top]])m.bar(F.CREAM,.0025,Array.from({length:25},(_,i)=>[x+Math.sin(i/24*TAU)*c,q,z+Math.cos(i/24*TAU)*c]),4,{ends:false})
  for(let i=0;i<3;i++){const a=i/3*TAU;m.bar(F.BRASS,.0016,[[x,y+h-.012,z],[x+Math.sin(a)*top,y+h-.004,z+Math.cos(a)*top]],4)}
}
export function floorLamp(m){
  m.lathe(DARK,0,0,0,[[0,0],[.15,0],[.15,0],[.15,.01],[.14,.018],[.02,.03],[.012,.05],[0,.05]],28)
  m.drum(DARK,0,.03,0,.0085,1.38,10)
  if(m.fine)m.ball(F.BRASS,0,.72,0,.014,10).drum(F.BRASS,0,1.39,0,.016,.05,12).ball(F.LAMP,0,1.5,0,.035,10).cord(F.BRASS,.0012,[[.03,1.42,.02],[.032,1.34,.022],[.031,1.27,.021]],4,2).ball(F.BRASS,.031,1.265,.021,.006,6)
  shade(m,0,1.4,0,.2,.15,.26)
}
// Lamps in the ceiling. y=0 is the middle of the box that the game draws from
// afar. OWN is the glass: it goes dark with the part.
export function panelLamp(m){
  const w=1.2,d=.3
  if(!m.fine){m.box(F.OWN,0,0,0,w,.014,d);return}
  m.card(F.OWN,[-w/2+.01,.0045,-d/2+.01],[w/2-.01,.0045,-d/2+.01],[w/2-.01,.0045,d/2-.01],[-w/2+.01,.0045,d/2-.01])
  for(const s of [-1,1])m.board(F.WHITE,0,-.004,s*(d/2-.011),w,.018,.022,.004).board(F.WHITE,s*(w/2-.011),-.004,0,.022,.018,d-.044,.004)
  // Bright blades that keep the glare away.
  for(const z of [0])m.board(F.ALUMINIUM,0,-.005,z,w-.04,.016,.004,.001)
  for(let i=1;i<14;i++)m.box(F.ALUMINIUM,-w/2+i*w/14,-.004,0,.0025,.014,d-.044,'zZyY')
}
export function downlight(m){
  const n=m.n(28,12)
  m.lathe(F.WHITE,0,0,0,[[.0635,-.004],[.068,-.009],[.078,-.0085],[.085,-.003],[.085,.006]],28).lathe(F.CHROME,0,0,0,[[.055,.004],[.0635,-.004]],n)
  m.lathe(F.OWN,0,0,0,[[0,.0035],[.056,.0035]],n)
}
export function stripLamp(m){
  const w=1.5
  if(!m.fine){m.box(F.ALUMINIUM,0,.03,0,w,.05,.09).box(F.OWN,0,0,0,w-.04,.02,.075);return}
  m.profile(F.ALUMINIUM,[[-.045,.0],[-.045,.03],[-.028,.056],[.028,.056],[.045,.03],[.045,0]].reverse(),-w/2,w/2,{closed:true})
  m.card(F.OWN,[-w/2+.02,-.006,-.036],[w/2-.02,-.006,-.036],[w/2-.02,-.006,.036],[-w/2+.02,-.006,.036])
  for(const s of [-1,1])m.board(F.PLASTIC,s*w/2,.024,0,.008,.068,.096,.003).board(F.WHITE,0,-.004,s*.041,w-.01,.012,.008,.002)
  for(let i=1;i<24;i++)m.box(F.WHITE,-w/2+i*w/24,-.0085,0,.0016,.009,.076,'zZY')
  for(const s of [-1,1]){
    m.bar(F.STEEL,.0011,[[s*.55,.056,0],[s*.55,.44,0]],4).drum(F.STEEL,s*.55,.056,0,.006,.016,8).drum(F.STEEL,s*.55,.425,0,.014,.02,10)
  }
  m.cord(F.WHITE,.003,[[.62,.056,0],[.615,.2,.004],[.6,.33,.002],[.555,.42,0]],5,4)
}
function hung(m,y){
  m.lathe(DARK,0,0,0,[[0,-.028],[.012,-.028],[.046,-.022],[.05,-.012],[.05,0]],m.n(22,10))
  m.cord(DARK,.0032,[[0,-.02,0],[.003,y*.4,.002],[0,y,0]],6,3)
}
export function pendant(m){
  hung(m,-.72)
  m.lathe(DARK,0,0,0,[[.03,-.79],[.034,-.775],[.034,-.735],[.02,-.722],[.007,-.71],[.007,-.70],[0,-.70]],18)
  for(let i=0;i<8;i++){const a=i/8*TAU;m.put(Math.sin(a)*.0338,-.757,Math.cos(a)*.0338,a,()=>m.box(F.GAP,0,0,0,.006,.026,.0012))}
  m.lathe(HARD,0,0,0,[[.2,-.937],[.2,-.93],[.193,-.905],[.17,-.872],[.13,-.838],[.085,-.812],[.055,-.79],[.036,-.782],[.03,-.78]],40)
  m.lathe(F.WHITE,0,0,0,[[.03,-.79],[.055,-.797],[.085,-.819],[.13,-.845],[.168,-.879],[.19,-.909],[.196,-.935]].reverse().map(p=>p),40)
  m.bar(HARD,.0035,Array.from({length:41},(_,i)=>[Math.sin(i/40*TAU)*.2,-.936,Math.cos(i/40*TAU)*.2]),6,{ends:false})
  m.lathe(F.WHITE,0,0,0,[[0,-.79],[.02,-.79],[.02,-.83],[0,-.83]].reverse(),12)
  m.ball(SHADE,0,-.868,0,.042,16)
}
export function globe(m){
  hung(m,-.6)
  m.lathe(F.BRASS,0,0,0,[[.046,-.655],[.05,-.65],[.05,-.628],[.042,-.616],[.014,-.606],[.009,-.59],[.0,-.588]],24)
  for(let i=0;i<3;i++){const a=i/3*TAU;m.bar(F.BRASS,.003,[[Math.sin(a)*.045,-.64,Math.cos(a)*.045],[Math.sin(a)*.062,-.64,Math.cos(a)*.062]],6).ball(F.BRASS,Math.sin(a)*.064,-.64,Math.cos(a)*.064,.006,8)}
  m.ball(SHADE,0,-.76,0,.15,26)
  m.bar(SHADE,.0014,Array.from({length:37},(_,i)=>[Math.sin(i/36*TAU)*.15,-.76,Math.cos(i/36*TAU)*.15]),4,{ends:false})
}
// Overhead: two and a half metres of a spiral duct with its collar and bands.
export const DUCT=2.4
export function airDuct(m){
  const r=.21,L=DUCT,round=(R,x0,x1,f,n=m.n(26,12))=>m.skin(f,n,1,(u,v)=>[x0+(x1-x0)*v,Math.sin(u*TAU)*R,Math.cos(u*TAU)*R])
  round(r,-L/2,L/2,F.GALVANISED)
  if(!m.fine)return
  const turns=13,k=turns*13
  m.bar(F.GALVANISED,.0042,Array.from({length:k+1},(_,i)=>{const a=i/13*TAU;return [-L/2+L*i/k,Math.sin(a)*r,Math.cos(a)*r]}),3,{ends:false,flat:.7})
  for(const x of [-L/2+.02,-L/2+.06])m.bar(F.GALVANISED,.007,Array.from({length:27},(_,i)=>[x,Math.sin(i/26*TAU)*(r+.003),Math.cos(i/26*TAU)*(r+.003)]),5,{ends:false})
  for(const x of [-.5,.7]){
    round(r+.004,x-.015,x+.015,F.STEEL)
    for(const s of [-1,1])m.bar(F.STEEL,.004,[[x,0,s*(r+.012)],[x,.4,s*(r+.012)]],5).board(F.STEEL,x,0,s*(r+.012),.03,.03,.02,.002)
  }
  // An outlet that points down into the room.
  m.put(.15,-r+.03,0,[TAU/2,0,0],()=>m.lathe(F.GALVANISED,0,0,0,[[.09,0],[.09,.09],[.14,.13],[.146,.13],[.146,.135],[.12,.132],[.085,.1],[0,.1]],22))
}
