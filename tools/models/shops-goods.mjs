import {tubeMesh} from './kit-core.mjs'
import {F,INK,Kit,SPECIAL,TAU,TOP,X0,X1,body,bx,choose,crate,dice,edged,egg,quad,special,turned} from './shops-tools.mjs'
import * as w from './shops-wares.mjs'

// What the nine photographs of shops show, as real things in front of them:
// a display on both sides of the door, and the room behind it. The order is
// books, bakery, clothes, grocer, diner, coffee, flowers and gifts, bar,
// records; shop-bays.js says which picture they belong to.
const L0=-1.46,L1=-.09,R0=1.17,R1=2.52,BACK=-1.02,FRONT=-.2
// A platform in each window with a skirting and a cloth or board on top.
function platforms(kit,h,finish,{top=finish,depth=BACK,sides=[[L0,L1],[R0,R1]]}={}){
  for(const [a,b] of sides)kit.add(finish,crate(a,b,.02,h-.03,depth,FRONT-.02,'flr')).add(top,bx(a-.0,b+.0,h-.03,h,depth-.01,FRONT,.006))
}
const riserStep=(kit,a,b,y0,y1,z0,z1,finish=F.WOOD)=>kit.add(finish,crate(a,b,y0,y1,z0,z1,'flru'))

function books(kit,r){
  platforms(kit,.5,F.WOOD)
  for(const [a,b] of [[L0,L1],[R0,R1]]){
    riserStep(kit,a+.08,b-.08,.5,.72,-.78,-.55);riserStep(kit,a+.08,b-.08,.5,.95,-1.0,-.78)
    for(const [y,z,n] of [[.5,-.3,3],[.72,-.62,5],[.95,-.86,6]])for(let i=0;i<n;i++)w.bookUp(kit,r,a+.2+(b-a-.4)*i/(n-1)+r(-.03,.03),y,z,z<-.6?1:1.12)
    for(let i=0;i<3;i++){const y=w.bookPile(kit,r,a+.34+(b-a-.68)*(i+.5)/3,.5,-.36,3+Math.floor(r()*3));if(i===1)w.bookUp(kit,r,a+.34+(b-a-.68)*.5,y,-.38,.8)}
    // Hanging shelf with spines above the display.
    w.shelfBoard(kit,a+.05,b-.05,1.98,-1.0,-.78);w.spines(kit,r,a+.07,b-.4,1.98,-.8,.24);w.bookUp(kit,r,b-.22,1.98,-.86,.95)
    for(const x of [a+.08,b-.08])kit.add(F.BRASS,crate(x-.003,x+.003,1.98,TOP-.01,-.9,-.894,'flr'))
  }
  // A globe on the left, a reading lamp on the right.
  kit.add(F.BRASS,turned(-1.2,-.5,edged([[.08,.72],[.075,.735],[.012,.75],[.012,.8]]),12),tubeMesh(Array.from({length:9},(_,i)=>{const a=-1.2+i*.36;return [-1.2+.135*Math.cos(a),.94+.135*Math.sin(a),-.5]}),.006,{n:5}))
  kit.own(INK.TEAL,egg(-1.2,.94,-.5,.12,.12,.12,14,9));kit.own(INK.TAN,egg(-1.23,.97,-.452,.07,.05,.075,7,5));kit.own(INK.OLIVE,egg(-1.15,.89,-.45,.05,.055,.074,7,5))
}
function bakery(kit,r){
  platforms(kit,.5,F.WOOD,{top:F.STONE})
  // Left: tiers of loaves and a basket of baguettes. Right: cakes and pastry.
  for(const [y,z] of [[.8,-.72],[1.1,-.92]]){w.shelfBoard(kit,L0+.45,L1-.02,y,z-.17,z+.17);for(const x of [L0+.47,L1-.05])kit.add(F.DARK_STEEL,crate(x-.01,x+.01,.5,y-.024,z-.01,z+.01,'flr'))}
  for(let i=0;i<5;i++){w.loaf(kit,r,L0+.58+i*.19,.5,-.36+r(-.03,.03),.1,.075);w.loaf(kit,r,L0+.58+i*.2,.8,-.7,.085,.085);if(i<4)w.loaf(kit,r,L0+.62+i*.23,1.1,-.9,.13,.065)}
  w.basket(kit,L0+.22,.5,-.52,.19,.3)
  for(let i=0;i<11;i++)w.baguette(kit,r,L0+.22+.1*Math.sin(i*2.4)*Math.sqrt(i/11),.53,-.52+.1*Math.cos(i*2.4)*Math.sqrt(i/11),r(-.16,.16),i*2.4)
  w.cakeStand(kit,r,R0+.25,.5,-.45);w.cakeStand(kit,r,R0+.72,.5,-.62,{cake:INK.BROWN});w.cakeStand(kit,r,R1-.2,.5,-.42,{bell:false})
  w.shelfBoard(kit,R0+.02,R1-.02,1.08,-1.0,-.72)
  for(let i=0;i<9;i++)w.croissant(kit,r,R0+.12+(i%5)*.13+(i>4?.06:0),1.08+(i>4?.045:0),-.84+(i>4?-.02:0))
  w.basket(kit,R1-.24,1.08,-.86,.13,.1)
  for(let i=0;i<9;i++)kit.own(INK.GOLDEN,egg(R1-.24+.075*Math.sin(i*2.4)*Math.sqrt(i/6),1.19+(i<3?.035:0),-.86+.075*Math.cos(i*2.4)*Math.sqrt(i/6),.045,.034,.045,7,5),r(.85,1.1))
  for(const [x,y,z] of [[L0+.62,.5,-.25],[L0+1.0,.5,-.25],[L0+.7,.8,-.56],[R0+.35,1.08,-.73],[R0+.5,.5,-.26]])w.tag(kit,x,y,z)
}
// A figure of cloth and lacquer: egg head, neck, a dress or a coat on a pole.
function mannequin(kit,r,x,y,z,kind,colour,turn=0){
  const at=m=>m.turned(1,turn).moved(x,y,z)
  kit.add(F.CREAM,at(egg(0,1.66,.01,.068,.098,.082,10,7)),at(turned(0,0,[[.05,1.44],[.04,1.5],[.045,1.6]],8)))
  kit.add(F.STEEL,at(turned(0,0,edged([[.15,0],[.15,.008],[.014,.012],[.014,.85]]),12)))
  if(kind==='dress'){
    kit.own(colour,at(body([[.42,.27,.21],[.6,.24,.185],[.85,.19,.15],[1.02,.13,.1],[1.12,.125,.095],[1.26,.155,.12,0,.012],[1.36,.17,.105],[1.42,.15,.07],[1.45,.07,.055]],16,12).map(v=>{
      const f=Math.max(0,.95-v[1])*.11,a=Math.atan2(v[0],v[2]);v[0]*=1+f*Math.sin(a*9);v[2]*=1+f*Math.sin(a*9)})))
    kit.own(INK.BLACK,at(turned(0,0,[[.132,1.05],[.131,1.09]],14).map(v=>{v[2]*=.78})))
  }else{
    // Coat with lapels over a shirt, trousers below.
    kit.own(colour,at(body([[.62,.185,.14],[.8,.185,.14],[1.0,.16,.12],[1.15,.165,.125],[1.3,.19,.125],[1.38,.2,.1],[1.43,.15,.075],[1.46,.075,.055]],16,10)))
    kit.own(INK.WHITE,at(quad([-.05,1.2,.128],[.05,1.2,.128],[.075,1.44,.075],[-.075,1.44,.075],[0,.2,1])))
    for(const s of [-1,1]){
      kit.own(colour,at(quad([s*.004,1.12,.131],[s*.085,1.32,.122],[s*.095,1.4,.092],[s*.06,1.445,.076],[0,.15,1])),.75)
      kit.own(INK.NAVY,at(body([[.03,.05,.055,s*.075,.01],[.35,.056,.062,s*.078],[.7,.078,.09,s*.08]],9,4)))
      w.shoe(kit,x+s*.075*Math.cos(turn),y,z-s*.075*Math.sin(turn)-.06,INK.BROWN,{turn})
    }
    for(let i=0;i<3;i++)kit.add(F.BRASS,at(egg(.012,.84+i*.12,.142-.004*i,.009,.009,.004,6,3)))
  }
  for(const s of [-1,1]){
    kit.own(colour,at(tubeMesh([[s*.165,1.38,0],[s*.215,1.2,-.01],[s*.225,.98,.03],[s*.2,.82,.09]],t=>.05-.018*t,{n:7})),.92)
    kit.add(F.CREAM,at(egg(s*.197,.765,.1,.022,.052,.03,6,5)))
  }
}
function clothes(kit,r){
  platforms(kit,.14,F.WHITE,{top:F.WOOD})
  mannequin(kit,r,L0+.36,.14,-.6,'dress',INK.WINE,.2);mannequin(kit,r,L0+.98,.14,-.72,'coat',INK.TAN,-.15);mannequin(kit,r,R1-.36,.14,-.66,'coat',INK.FOREST,-.25)
  for(const [x,z,h] of [[R0+.27,-.46,.62],[R0+.6,-.74,.94],[L0+1.17,-.36,.4]])kit.add(F.WHITE,crate(x-.17,x+.17,.14,h,z-.16,z+.16))
  w.handbag(kit,R0+.27,.62,-.46,INK.TAN,.3);w.handbag(kit,R0+.6,.94,-.74,INK.BLACK,-.2,.9);w.handbag(kit,L0+1.18,.4,-.36,INK.CLAY,.15,.8)
  for(const [x,z,c,h] of [[R0+.12,-.3,INK.BLACK,.05],[R0+.54,-.4,INK.TAN,0],[L0+.66,-.36,INK.WHITE,0],[L0+.2,-.32,INK.APPLE,.05]])for(const s of [0,.09])w.shoe(kit,x+s,.14,z-.1,c,{turn:.25+s,heel:h})
  // A hat on a stand, scarves over a bar.
  kit.add(F.BRASS,turned(R1-.8,-.32,edged([[.06,.14],[.06,.15],[.006,.155],[.006,.5]]),9))
  kit.own(INK.CREAM,turned(R1-.8,-.32,[[.17,.485],[.168,.5],[.09,.505],[.086,.56],[.07,.6],[0,.61]],16));kit.own(INK.BLACK,turned(R1-.8,-.32,[[.0905,.508],[.088,.54]],14))
}
function grocer(kit,r){
  platforms(kit,.5,F.WOOD)
  const crops=[INK.APPLE,INK.ORANGE,INK.LIME,INK.LEMON,INK.AUBERGINE,INK.CLAY]
  for(let i=0;i<3;i++){w.fruitBox(kit,r,L0+.23+i*.45,.56,-.4,crops[i],{leaves:i!==1});w.fruitBox(kit,r,L0+.23+i*.45,.8,-.76,crops[i+3],{R:i?.034:.03})}
  riserStep(kit,L0,L1,.5,.76,-1.0,-.62)
  // Cans in a pyramid, bottles, boxes on a rack.
  for(let k=0;k<4;k++)for(let i=0;i<4-k;i++)w.can(kit,R0+.12+i*.092+k*.046,.5+k*.116,-.34,k%2?INK.APPLE:INK.TEAL)
  for(let i=0;i<7;i++)w.bottle(kit,r,R0+.62+i*.095,.5,-.36+(i%2)*.05,{glass:choose(r,[INK.BOTTLE,INK.CLEAR,INK.ORANGE,INK.CLARET])})
  for(const [y,k] of [[1.02,0],[1.46,1],[1.9,2]]){
    w.shelfBoard(kit,R0+.02,R1-.02,y,-1.0,-.7)
    for(let x=R0+.1;x<R1-.08;){const wide=r(.1,.17);if(k===1&&r()<.5)for(const s of [0,.08])w.can(kit,x+s,y,-.8,choose(r,[INK.MUSTARD,INK.FOREST,INK.WINE]),.036,.1,8);else w.pack(kit,r,x+wide/2-.05,y,-.82,wide,r(.2,.3),.09);x+=wide+.03}
  }
  for(const x of [R0+.03,R1-.03])kit.add(F.GALVANISED,crate(x-.012,x+.012,.5,2.2,-.99,-.966,'flr'),crate(x-.012,x+.012,.5,2.2,-.73,-.706,'flr'))
  for(let i=0;i<3;i++)w.tag(kit,L0+.23+i*.45,.56,-.205,.12,.07)
  // Bananas and garlic hang from a rail.
  kit.add(F.STEEL,tubeMesh([[L0+.1,2.1,-.6],[L1-.1,2.1,-.6]],.01,{n:6}))
  for(let k=0;k<3;k++)for(let i=0;i<6;i++){const a=i*1.05,x=L0+.3+k*.42;kit.own(INK.LEMON,tubeMesh([[x,2.04,-.6],[x+.05*Math.sin(a),1.99,-.6+.05*Math.cos(a)],[x+.075*Math.sin(a),1.92,-.6+.075*Math.cos(a)],[x+.06*Math.sin(a),1.85,-.6+.06*Math.cos(a)]],t=>.017*Math.sin(Math.PI*(.12+.8*t)),{n:5}),r(.85,1.1))}
}
function booth(kit,r,x0,x1,flip){
  // A bench with a tufted back and a table with a metal edge.
  const bench=(a,b)=>{
    kit.add(F.DARK_STEEL,crate(a+.03,b-.03,.02,.3,-1.0,-.3,'flr'));kit.own(INK.WINE,bx(a,b,.3,.47,-1.0,-.28,.035),1.2)
    const back=flip?b-.1:a
    kit.own(INK.WINE,bx(back,back+.1,.4,1.12,-1.0,-.28,.03),1.2)
    for(let i=0;i<5;i++)kit.own(INK.WINE,bx(back-.012+(flip?-.004:.03),back+(flip?.09:.118),.52,1.06,-.99+i*.143,-.86+i*.143,.02),1.35)
  }
  bench(flip?x1-.52:x0,flip?x1:x0+.52)
  const tx=flip?x0+.4:x1-.4
  kit.add(F.CHROME,turned(tx,-.62,edged([[.24,.02],[.22,.045],[.045,.06],[.04,.71],[.1,.73]]),14))
  kit.own(INK.CREAM,bx(tx-.36,tx+.36,.735,.765,-.98,-.26,.01),1.1);kit.add(F.CHROME,bx(tx-.366,tx+.366,.722,.75,-.986,-.254,.006))
  for(const [dx,c] of [[-.2,INK.APPLE],[-.13,INK.LEMON]])kit.own(c,turned(tx+dx,-.72,[[.026,.766],[.028,.88],[.012,.91],[.005,.95],[0,.952]],8))
  kit.add(F.CHROME,bx(tx-.02,tx+.09,.766,.9,-.78,-.66,.008));kit.own(INK.WHITE,crate(tx-.01,tx+.08,.78,.885,-.659,-.658,'f'),1.2)
  kit.own(INK.WHITE,turned(tx+.05,-.42,[[.06,.766],[.115,.778],[.12,.782],[.07,.772],[0,.772]],16),1.1);w.cup(kit,tx-.18,.766,-.4)
  for(const [z,c] of [[-.0,INK.CRUST],[.012,INK.APPLE],[.02,INK.LIME],[.03,INK.CRUST]])kit.own(c,egg(tx+.05,.79+z*1.4,-.42,.05,.018,.05,10,5))
}
function diner(kit,r){
  booth(kit,r,L0,L1,false);booth(kit,r,R0,R1,true)
  for(const [a,b] of [[L0,L1],[R0,R1]])kit.add(F.CERAMIC,quad([a,.03,-.2],[b,.03,-.2],[b,.03,-1.02],[a,.03,-1.02],[0,1,0]))
  // Two rings of neon and a cup of light over the left table.
  for(const [R,c] of [[.3,1],[.26,2]])kit.parts.push(w.lamp(c,tubeMesh(Array.from({length:22},(_,i)=>[-.78+R*1.35*Math.sin(TAU*i/22),2.05+R*Math.cos(TAU*i/22),-.42]),.011,{n:5,closed:true})))
  kit.parts.push(w.lamp(0,tubeMesh([[-.93,2.14,-.42],[-.91,1.98,-.42],[-.86,1.93,-.42],[-.74,1.93,-.42],[-.69,1.98,-.42],[-.67,2.14,-.42],[-.93,2.14,-.42]],.011,{n:5})),
    w.lamp(0,tubeMesh([[-.68,2.09,-.42],[-.6,2.08,-.42],[-.6,2.01,-.42],[-.69,1.99,-.42]],.01,{n:5})))
  for(const x of [-.98,-.58])kit.add(F.STEEL,crate(x-.002,x+.002,2.3,TOP-.02,-.425,-.421,'flr'))
}
function coffee(kit,r){
  // A counter along the glass with stools, plants above it.
  for(const [a,b] of [[L0,L1],[R0,R1]]){
    kit.add(F.WOOD,bx(a,b,1.0,1.045,-.62,-.2,.008));for(const x of [a+.08,b-.08])kit.add(F.DARK_STEEL,tubeMesh([[x,1.0,-.26],[x,.02,-.26],[x,.02,-.58],[x,1.0,-.58]],.014,{n:5}))
    for(let i=0;i<2;i++){const x=a+.36+i*.66
      kit.own(INK.TAN,turned(x,-.84,[[.16,.7],[.165,.72],[.155,.74],[0,.745]],14));for(let k=0;k<4;k++){const q=k*TAU/4+.4;kit.add(F.DARK_STEEL,tubeMesh([[x+.1*Math.sin(q),.7,-.84+.1*Math.cos(q)],[x+.18*Math.sin(q),.02,-.84+.18*Math.cos(q)]],.009,{n:4}))}
      kit.add(F.DARK_STEEL,tubeMesh(Array.from({length:10},(_,k)=>[x+.155*Math.sin(TAU*k/10),.26,-.84+.155*Math.cos(TAU*k/10)]),.007,{n:4,closed:true}))
      w.cup(kit,x+r(-.1,.1),1.045,-.36+r(-.05,.03),i?INK.WHITE:INK.CLAY,1.1)
    }
    w.plant(kit,r,(a+b)/2,1.045,-.42,{R:.075,h:.12,n:12,long:.2})
    for(const x of [a+.25,b-.25]){
      kit.add(F.ROPE,crate(x-.003,x+.003,2.45,TOP-.02,-.503,-.497,'flr'));w.plant(kit,r,x,2.28,-.5,{R:.1,h:.17,n:16,long:.42,pot:F.WHITE})
      for(let k=0;k<7;k++)w.leafBlade(kit,x+.06*Math.sin(k),2.4-.1*(k%4),-.5+.08*Math.cos(k*2),k*1.3,.16,.035,-.9)
    }
  }
  // Sacks of beans, a hand mill and a pile of paper cups.
  for(const [x,s] of [[R1-.2,1],[R1-.52,.82]])kit.own(INK.KRAFT,body([[0,.13,.11],[.04,.17,.14],[.2,.175,.145],[.34,.14,.11],[.38,.05,.045],[.46,.1,.07]],12,9).map(v=>{for(const k of [0,1,2])v[k]*=s}).moved(x,.03,-.42))
  kit.add(F.WOOD,bx(R0+.12,R0+.27,1.045,1.17,-.5,-.35,.008)).add(F.BRASS,turned(R0+.195,-.425,[[.03,1.17],[.06,1.24],[.055,1.25],[0,1.25]],12),tubeMesh([[R0+.195,1.25,-.425],[R0+.195,1.29,-.425],[R0+.31,1.3,-.4]],.007,{n:5})).own(INK.WINE,egg(R0+.31,1.325,-.4,.018,.024,.018,7,5))
}
function vases(kit,r){
  // Tiers of buckets with cut flowers on the left, vases and candles right.
  riserStep(kit,L0,L1,.02,.3,-.62,-.24);riserStep(kit,L0,L1,.02,.62,-1.0,-.62)
  const tones=[INK.ROSE,INK.LEMON,INK.LILAC,INK.WHITE,INK.ORANGE,INK.PINK,INK.APPLE,INK.PLUM]
  for(let i=0;i<4;i++){w.flowers(kit,r,L0+.18+i*.34,.3,-.42,{pot:F.GALVANISED,R:.105,h:.2,bloom:tones[i],n:15,tall:.24});w.flowers(kit,r,L0+.16+i*.35,.62,-.8,{pot:F.GALVANISED,R:.11,h:.26,bloom:tones[i+4],n:16,tall:.34,size:.032})}
  for(const [x,z,h] of [[R0+.2,-.42,.5],[R0+.58,-.72,.86],[R0+.95,-.4,.62],[R1-.16,-.76,1.05]])kit.add(F.STONE,bx(x-.17,x+.17,.02,h,z-.17,z+.17,.006))
  w.flowers(kit,r,R0+.58,.86,-.72,{pot:F.CERAMIC,R:.085,h:.32,bloom:INK.PINK,n:18,tall:.42});w.flowers(kit,r,R0+.95,.62,-.4,{pot:F.TERRACOTTA,R:.06,h:.17,bloom:INK.WHITE,n:9,tall:.2})
  kit.own(INK.TEAL,turned(R1-.16,-.76,[[.06,1.05],[.11,1.16],[.115,1.26],[.05,1.4],[.045,1.46],[.06,1.49],[.05,1.49]],16));kit.own(INK.SKY,turned(R0+.1,-.4,[[.035,.5],[.06,.56],[.055,.63],[.02,.7],[.026,.74]],12))
  for(const [x,h] of [[R0+.21,.14],[R0+.29,.1],[R0+.33,.18]]){kit.own(INK.CREAM,turned(x,-.36,edged([[.022,.5],[.022,.5+h],[0,.5+h]]),9),1.1);kit.parts.push(w.lamp(0,egg(x,.52+h,-.36,.005,.014,.005,5,4)))}
  for(let i=0;i<5;i++)w.bottle(kit,r,R0+.82+i*.062,.62,-.52,{h:.12,R:.024,n:7,glass:choose(r,[INK.AMBER,INK.CLEAR,INK.BLACK])})
}
function bar(kit,r){
  // Bottles on lit glass shelves left, a barrel with glasses and stools right.
  kit.add(F.WOOD,crate(L0,L1,.02,.95,-.62,-.24)).add(F.WOOD,bx(L0-.02,L1+.02,.95,.99,-.64,-.21,.008))
  for(const [y,z] of [[.99,-.36],[1.38,-.5],[1.76,-.5],[2.14,-.5]]){
    if(y>1){kit.add(F.BRASS,crate(L0+.02,L1-.02,y-.014,y,z-.1,z+.1,'fud'));kit.parts.push(w.lamp(0,crate(L0+.05,L1-.05,y-.02,y-.0145,z+.085,z+.095,'fd')))}
    for(let x=L0+.09;x<L1-.05;x+=r(.09,.12))w.bottle(kit,r,x,y,z,{h:r(.25,.33),R:r(.033,.043)})
  }
  for(const x of [L0+.02,L1-.02])kit.add(F.BRASS,crate(x-.01,x+.01,.99,2.4,-.61,-.59,'flr'))
  const bx0=(R0+R1)/2+.1
  kit.add(F.WOOD,turned(bx0,-.6,[[.25,.02],[.3,.25],[.315,.5],[.3,.75],[.25,.98],[0,.98]],18));for(const [y,R] of [[.08,.265],[.3,.307],[.7,.307],[.92,.266]])kit.add(F.DARK_STEEL,turned(bx0,-.6,[[R+.003,y-.025],[R+.004,y+.025]],18))
  kit.add(F.WOOD,turned(bx0,-.6,edged([[.36,.98],[.37,1.0],[.36,1.02],[0,1.02]]),20))
  w.wineGlass(kit,bx0-.17,1.02,-.5,true);w.wineGlass(kit,bx0+.15,1.02,-.44,true);w.bottle(kit,r,bx0+.02,1.02,-.68,{glass:INK.BOTTLE,h:.34,R:.04,n:12})
  kit.own(INK.CLARET,turned(bx0-.04,-.4,[[.03,1.02],[.04,1.07],[.034,1.1]],10));kit.parts.push(w.lamp(0,egg(bx0-.04,1.07,-.4,.016,.03,.016,7,5)))
  w.glassStool(kit,R0+.22,.02,-.78,.74,INK.WINE);w.glassStool(kit,R1-.18,.02,-.84,.74,INK.WINE)
}
function sounds(kit,r){
  platforms(kit,.5,F.WOOD)
  w.screen(kit,L0+.42,.5,-.7,.78,.46,.08);w.speaker(kit,L0+.1,.5,-.44,.16,.27,.18,false);w.speaker(kit,L1-.4,.5,-.7,.2,.62,.24);w.speaker(kit,L1-.12,.5,-.62,.2,.62,.24)
  // Turntable with a record on it, headphones on stands, a guitar.
  const tt=(x,y,z)=>{kit.add(F.WOOD,bx(x-.22,x+.22,y,y+.07,z-.17,z+.17,.008)).add(F.ALUMINIUM,turned(x-.04,z,edged([[.15,y+.07],[.15,y+.09],[0,y+.09]]),24)).add(F.GLOSS_BLACK,turned(x-.04,z,[[.148,y+.091],[.05,y+.0935],[0,y+.0935]],24)).own(INK.APPLE,turned(x-.04,z,[[.05,y+.0945],[0,y+.0945]],14))
    kit.add(F.CHROME,tubeMesh([[x+.16,y+.12,z-.1],[x+.15,y+.12,z+.04],[x+.07,y+.1,z+.1]],.006,{n:5}),turned(x+.16,z-.1,edged([[.024,y+.07],[.024,y+.13],[0,y+.13]]),10))}
  tt(L0+.46,.5,-.4);tt(R0+.32,.5,-.42)
  for(const x of [L1-.62,R0+.68,R0+.92]){
    kit.add(F.STEEL,turned(x,-.38,edged([[.06,.5],[.06,.51],[.006,.515],[.006,.75]]),10));kit.add(F.PLASTIC,tubeMesh(Array.from({length:9},(_,i)=>{const a=Math.PI*i/8;return [x+.075*Math.cos(a),.72+.09*Math.sin(a),-.38]}),.008,{n:5}))
    for(const s of [-1,1])kit.own(s?INK.BLACK:INK.BLACK,egg(x+s*.075,.7,-.38,.022,.042,.036,9,5)),kit.own(INK.TAN,egg(x+s*.062,.7,-.38,.018,.036,.03,8,5))
  }
  w.records(kit,r,R0+.05,R0+.45,.5,-.66);w.records(kit,r,R0+.48,R0+.88,.5,-.66);w.records(kit,r,R0+.91,R1-.06,.5,-.66)
  for(const [a,b] of [[L0,L1],[R0,R1]])for(let i=0;i<4;i++){const x=a+.17+i*(b-a-.34)/3;kit.own(choose(r,[INK.NAVY,INK.WINE,INK.MUSTARD,INK.TEAL,INK.CLAY,INK.PLUM]),crate(x-.15,x+.15,1.72,2.02,-.86,-.85,'flr'));kit.own(choose(r,[INK.CREAM,INK.GOLD,INK.PINK,INK.SKY]),turned(0,0,[[.09,0],[0,0]],14).turned(0,Math.PI/2).moved(x+r(-.03,.03),1.87+r(-.03,.03),-.848));kit.add(F.STEEL,crate(x-.002,x+.002,2.02,TOP-.02,-.856,-.852,'flr'))}
}
const kinds=[books,bakery,clothes,grocer,diner,coffee,vases,bar,sounds]
export const goods=n=>{const kit=new Kit();kinds[n](kit,dice(7001+n*97));return kit.parts}

// The room itself, 2.2 m deep, or one metre at a corner, where the windows of
// both streets look into the same space.
export function room(deep){
  const kit=new Kit(),x0=X0+.01,x1=X1-.01,y1=TOP-.005,z0=deep?-2.3:-1.07,z1=-.19,walls=quad([x0,.004,z0],[x1,.004,z0],[x1,y1,z0],[x0,y1,z0],[0,0,1])
  walls.add(quad([x0,.004,z1],[x1,.004,z1],[x1,.004,z0],[x0,.004,z0],[0,1,0]),quad([x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1],[0,-1,0]),
    quad([x0,.004,z1],[x0,.004,z0],[x0,y1,z0],[x0,y1,z1],[1,0,0]),quad([x1,.004,z0],[x1,.004,z1],[x1,y1,z1],[x1,y1,z0],[-1,0,0]))
  kit.special(SPECIAL.ROOM,0,walls)
  return kit
}
// Behind the door: a counter with a till, a rail of clothes, stools, or a
// table, and lamps on cords.
export function fittings(kind){
  const r=dice(911+kind*31),kit=new Kit()
  if(kind===0){
    kit.add(F.WOOD,crate(.35,2.5,.01,.98,-2.05,-1.55));for(let i=0;i<8;i++)kit.add(F.GAP,crate(.35+i*.27,.354+i*.27,.06,.92,-1.55,-1.5488,'f'))
    kit.add(F.STONE,bx(.31,2.54,.98,1.02,-2.1,-1.5,.008));kit.add(F.PLASTIC,bx(.55,.88,1.02,1.12,-1.95,-1.68,.02));w.screen(kit,.72,1.1,-1.78,.3,.22,.1)
    for(let i=0;i<6;i++)w.cup(kit,1.2+(i%3)*.09,1.02+(i>2?.06:0),-1.74,INK.WHITE);w.cakeStand(kit,r,1.75,1.02,-1.76);w.flowers(kit,r,2.25,1.02,-1.8,{R:.06,h:.18,n:9})
    for(const x of [-.9,.55,1.95])w.pendant(kit,x,2.42,-1.4,{kind:x>1?'cone':'cone',colour:INK.FOREST})
  }else if(kind===1){
    kit.add(F.DARK_STEEL,tubeMesh([[-1.35,.03,-1.6],[-1.35,1.62,-1.6],[.0,1.62,-1.6],[.0,.03,-1.6]],.014,{n:6}))
    for(let i=0;i<13;i++){const x=-1.27+i*.1,c=choose(r,[INK.NAVY,INK.CREAM,INK.BLACK,INK.CLAY,INK.OLIVE,INK.FELT,INK.WINE]),h=r(.62,.95)
      kit.own(c,body([[1.54-h,.026,.2],[1.54-h*.5,.022,.19],[1.42,.02,.205],[1.5,.016,.15],[1.55,.008,.04]],8,5).moved(x,0,-1.6),r(.85,1.15));kit.add(F.STEEL,crate(x-.002,x+.002,1.54,1.63,-1.602,-1.598,'flr'))}
    kit.add(F.STONE,bx(1.0,2.2,.01,.82,-2.0,-1.45,.01));for(let i=0;i<4;i++)w.pack(kit,r,1.16+i*.28,.82,-1.72,.22,r(.06,.14),.26);w.handbag(kit,2.0,.96,-1.72,INK.PLUM,.2,.8)
    for(const x of [-.7,.6,1.7])w.pendant(kit,x,2.5,-1.5,{kind:'globe'})
  }else if(kind===2){
    kit.add(F.WOOD,crate(.2,2.52,.01,1.04,-2.15,-1.75)).add(F.CHROME,crate(.18,2.54,1.0,1.03,-1.75,-1.745,'f')).add(F.STONE,bx(.16,2.55,1.04,1.08,-2.2,-1.68,.008))
    for(let i=0;i<4;i++)w.glassStool(kit,.5+i*.55,.01,-1.4,.76,INK.WINE)
    for(let i=0;i<9;i++)w.bottle(kit,r,.4+i*.1,1.08,-1.95,{});for(let i=0;i<4;i++)w.wineGlass(kit,1.45+i*.12,1.08,-1.84);w.cakeStand(kit,r,2.2,1.08,-1.92)
    for(const x of [-.8,.55,1.9])w.pendant(kit,x,2.4,-1.45,{kind:'globe'})
  }else{
    kit.add(F.WOOD,bx(-.9,1.6,.74,.79,-2.0,-1.35,.01));for(const x of [-.82,1.52])for(const z of [-1.93,-1.42])kit.add(F.WOOD,crate(x-.035,x+.035,.01,.74,z-.035,z+.035,'flr'))
    for(let i=0;i<8;i++)w.bookPile(kit,r,-.72+i*.31,.79,-1.55-(i%2)*.25,2+Math.floor(r()*4));w.flowers(kit,r,.32,.79,-1.8,{R:.07,h:.2,n:12})
    for(const [x0,x1] of [[1.75,2.55]]){for(let k=0;k<5;k++){w.shelfBoard(kit,x0,x1,.42+k*.4,-2.25,-1.95);w.spines(kit,r,x0+.03,x1-.03,.42+k*.4,-1.98,.3)}kit.add(F.WOOD,crate(x0-.03,x0,.01,2.4,-2.28,-1.93),crate(x1,x1+.03,.01,2.4,-2.28,-1.93))}
    for(const x of [-.7,.55,1.5])w.pendant(kit,x,2.42,-1.5,{colour:INK.BLACK})
  }
  return kit
}
export const roomOf=kind=>[...room(true).parts,...fittings(kind).parts]
