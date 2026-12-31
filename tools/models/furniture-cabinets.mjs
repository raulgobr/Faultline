import {Goods,G,F,TAU,METAL,numbers,vessel,bottle,packet,can,folded} from './furniture-goods.mjs'
import {CUPBOARDS,UNIT} from '../../src/game/furniture-rich.js'
import {plate,rect} from './kit.mjs'
import {foliage} from './furniture-plants.mjs'

// Cupboards and kitchens. The origin is the middle of the box, front +z.
export function handle(m,x,y,z,long,upright=true){
  const at=t=>upright?[x,y+t*long/2,z]:[x+t*long/2,y,z],out=([a,b,c],d)=>[a,b,c+d]
  m.bar(METAL,.0055,[out(at(-1),.03),out(at(1),.03)],8)
  for(const t of [-.8,.8])m.bar(METAL,.0045,[at(t),out(at(t),.03)],6)
}
// A framed door or the front of a drawer in the plane z.
export function front(m,x,y,w,h,z,{frame=.058,grip=0,glass=false,plain=false}={}){
  const t=.019,g=.0022,W=w-g*2,H=h-g*2
  if(plain||W<.2||H<.17){
    m.board(H>W?G.UPRIGHT:G.PAINT,x,y,z+t/2,W,H,t,.003)
  }else{
    for(const s of [-1,1])m.board(G.UPRIGHT,x+s*(W/2-frame/2),y,z+t/2,frame,H,t,.0025).board(G.PAINT,x,y+s*(H/2-frame/2),z+t/2,W-frame*2,frame,t,.0025)
    // The bead between the frame and the sunk panel.
    if(glass)m.box(G.GLASS,x,y,z+.006,W-frame*2,H-frame*2,.002,'zxXyY')
    else m.box(G.UPRIGHT,x,y,z+.003,W-frame*2,H-frame*2,.007,'zxXyY')
    for(const s of [-1,1])m.box(G.UPRIGHT,x+s*(W/2-frame-.004),y,z+.009,.008,H-frame*2,.007,'zyY').box(G.PAINT,x,y+s*(H/2-frame-.004),z+.009,W-frame*2,.008,.007,'zxX')
  }
  if(grip==='wide')handle(m,x,y+Math.min(0,H/2-.045)+(H<.2?0:H/2-.05),z+t,Math.min(.17,W*.5),false)
  else if(grip)handle(m,x+Math.sign(grip)*(W/2-.03),y+(Math.abs(grip)>1?-1:1)*(H/2-.12),z+t,.128)
}
export function cupboard(name){
  const [doors,w,h,d]=CUPBOARDS[name],m=new Goods(),t=.02,face=d/2-t,foot=h>1.5?.07:h<.6?.06:.075,y0=-h/2+foot
  for(const s of [-1,1])m.board(G.UPRIGHT,s*(w/2-t/2),foot/2,-t/2,t,h-foot,d-t,.002)
  m.box(G.LINING,0,foot/2,-d/2+.004,w-t*2,h-foot,.004,'zxXyY')
  m.board(G.PAINT,0,h/2-.012,.003,w+.012,.024,d+.006,.005).board(G.PAINT,0,y0+t/2,-t/2,w-t*2,t,d-t,.002)
  m.box(F.GAP,0,foot/2,face-.012,w-t*2,h-foot-.04,.002,'zxXyY')
  // A plinth set back, or legs.
  if(h>1.5)m.board(G.PAINT,0,-h/2+foot/2,face-.045,w-.03,foot,.018,.002).box(G.PAINT,0,-h/2+foot/2,0,w-.06,foot,d-.14,'yY')
  else for(const s of [-1,1])for(const q of [-1,1])m.put(s*(w/2-.06),-h/2,q*(d/2-.06),[q*.12,0,s*-.12],()=>m.lathe(G.UPRIGHT,0,0,0,[[0,0],[.011,0],[.012,.003],[.019,foot+.004],[0,foot+.004]],10))
  const H=h-foot-.03,mid=y0+H/2+.004
  if(name==='bedside'){
    for(let i=0;i<2;i++)front(m,0,y0+H*(i+.5)/2+.004,w-.008,H/2,face,{plain:true,grip:'wide'})
    // What lies on it at night: a book, a glass of water and a clock.
    const top=h/2
    m.thing(9,.04,()=>m.put(-.1,top+.014,.05,.35,()=>m.board(G.CHINA,0,0,0,.13,.026,.19,.002).box(G.PAGES,.002,0,0,.128,.021,.186,'')),-.02)
    m.lathe(F.CLEAR,-.13,top,-.1,[[0,.002],[.027,0],[.031,.1],[.029,.1],[.025,.006],[0,.006]],14)
    return m.parts
  }
  const n=doors,W=(w-.008)/n
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*W,side=i%2?-1:1
    if(h>1.5){
      front(m,x,y0+H*.36,W,H*.72,face,{grip:side,frame:.07})
      front(m,x,y0+H*.86,W,H*.28,face,{grip:side*2,frame:.07})
    }else if(name==='lowboard'&&i===1){
      // The middle of the board under the television is open.
      m.board(G.PAINT,x,mid,face-.2,W-.01,.016,.4,.002).pad(F.GLOSS_BLACK,x,mid+.035,face-.14,.36,.05,.22,.006,1).box(F.BLUE,x+.13,mid+.035,face-.029,.006,.004,.002)
      for(let k=0;k<7;k++)m.thing(k+3,.2,()=>m.box(G.BOOK,x-.17+k*.024,mid-.085,face-.12,.021,.13+.012*(k%3),.15,'yz'),mid-.16)
    }else front(m,x,mid,W,H,face,{grip:name==='sideboard4'&&i%3?side:side,frame:.052})
  }
  return m.parts
}

// --- kitchens -------------------------------------------------------------------
// A line of units w metres long: the sink is a fifth left of the middle, the
// hob a quarter right of it. What stands on the worktop belongs to the units.
const TOP=.4225                                  // of the worktop above the middle of the units
export const run=n=>n*UNIT
const spans=n=>{
  const w=run(n),sink=-.2*w,hob=.25*w
  return {w,sink,hob,free:[[-w/2,sink-.3],[sink+.3,hob-.299],[hob+.299,w/2]].filter(([a,b])=>b-a>.05)}
}
export function kitchenBase(n){
  const m=new Goods(),{w,sink,hob,free}=spans(n),h=.78,z=.29-.019
  for(const s of [-1,1])m.board(G.UPRIGHT,s*(w/2-.009),0,-.01,.018,h,.56,.002)
  m.box(F.GAP,0,0,z-.012,w-.03,h-.01,.002,'zxXyY')
  // Under the sink two doors, under the hob an oven.
  for(const s of [-1,1])front(m,sink+s*.15,0,.3,h-.006,z,{grip:-s})
  oven(m,hob,z)
  free.forEach(([a,b],k)=>{
    const many=Math.max(1,Math.round((b-a)/.56)),wide=(b-a)/many
    for(let i=0;i<many;i++){
      const x=a+(i+.5)*wide
      if(wide>.33&&(i+k)%2===0)for(const [y,t] of [[.31,.15],[.09,.27],[-.215,.335]])front(m,x,y,wide,t,z,{grip:'wide',frame:.045})
      else front(m,x,0,wide,h-.006,z,{grip:k===1?-1:1,frame:Math.min(.058,wide*.24)})
    }
  })
  things(m,n)
  return m.parts
}
function oven(m,x,z){
  m.board(F.STEEL,x,.325,z+.01,.594,.115,.022,.004)
  m.pad(F.GLOSS_BLACK,x,-.03,z+.011,.592,.56,.024,.006,1).box(F.WINDOW,x,-.05,z+.0236,.44,.33,.001,'zxXyY')
  m.board(F.STEEL,x,-.352,z+.008,.594,.07,.018,.003)
  m.bar(METAL,.0085,[[x-.24,.205,z+.062],[x+.24,.205,z+.062]],10)
  for(const s of [-1,1])m.bar(METAL,.007,[[x+s*.21,.205,z+.02],[x+s*.21,.205,z+.062]],8)
  for(const [i,s] of [-.22,-.145,.145,.22].entries())m.put(x+s,.325,z+.02,[TAU/4,0,0],()=>m.lathe(F.PLASTIC,0,0,0,[[.021,0],[.021,.004],[.0165,.006],[.015,.022],[.013,.024],[0,.024]],18).box(F.WHITE,0,.0245,-.008,.002,.001,.011,'y')).box(F.WHITE,x+s,.352,z+.0212,.002,.006,.001)
  m.box(F.GLOSS_BLACK,x,.325,z+.0214,.13,.045,.002).box(F.SCREEN,x,.325,z+.0226,.07,.022,.0006)
  // A cloth over the handle.
  const over=(u,v)=>{const a=(v-.5)*2,fall=Math.max(0,Math.abs(a)-.09);return [x-.17+u*.15+.004*Math.sin(a*5),.2145-.31*fall,z+.062+Math.sign(a)*.011*Math.min(1,Math.abs(a)*9)+.004*Math.sin(u*14+a*3)*fall]}
  m.thing(11,.3,()=>m.skin(G.CLOTH,10,14,over,{way:[0,0,1],both:true}),-.1)
}
function things(m,n){
  const {w,sink,hob}=spans(n),y=TOP,back=-.27,rnd=numbers(n*7)
  m.put(0,y,0,0,()=>{
    const right=hob+.36,left=sink-.42
    if(w/2-right>.12){
      // Kettle, a jar with spoons and bottles of oil beside the hob.
      const x=Math.min(right+.09,w/2-.1)
      kettle(m,x,-.02)
      jar(m,x-.03,back+.09,rnd)
    }else jar(m,Math.min(hob+.33,w/2-.06),back+.08,rnd)
    bottle(m,'spirit',4,hob-.36,back+.07,.9,12)
    bottle(m,'wine',9,hob-.43,back+.06,.92,12)
    if(w/2+left>.16){
      const x=Math.max(left,-w/2+.17)
      toaster(m,x,back+.13)
    }
    // Between sink and hob, as far as there is room: plates in a rack, boards
    // for cutting against the wall and a bowl of fruit.
    const from=sink+.3,room=hob-.5-from
    if(room>.32)rack(m,from+.17,back)
    if(room>.6)board(m,from+.48,back)
    if(room>.12)fruit(m,from+Math.min(.5,room*.6),.07,rnd)
  })
  // Sockets on the tiles.
  for(const x of [sink+.38,hob+.42])if(Math.abs(x)<w/2-.08)m.board(F.WHITE,x,y+.19,-.282,.146,.082,.008,.003).box(F.GAP,x-.036,y+.19,-.2776,.034,.034,.001).box(F.GAP,x+.036,y+.19,-.2776,.034,.034,.001)
}
function kettle(m,x,z){
  m.lathe(F.STEEL,x,0,z,[[0,.02],[.082,.02],[.086,.03],[.083,.1],[.066,.175],[.05,.2],[.048,.203],[.03,.212],[0,.214]],24)
  m.drum(F.PLASTIC,x,0,z,.084,.02,20).ball(F.PLASTIC,x,.224,z,.011,8)
  m.bar(F.PLASTIC,.009,[[x+.05,.2,z],[x+.1,.205,z],[x+.122,.17,z],[x+.112,.09,z],[x+.083,.06,z]],8,{flat:1.5})
  m.bar(F.STEEL,[.02,.015,.009],[[x-.066,.12,z],[x-.1,.16,z],[x-.118,.188,z]],10)
}
function jar(m,x,z,rnd){
  vessel(m,G.CHINA,6,x,z,.15,[.045,.052,.053,.05,.052],18)
  for(let i=0;i<6;i++)m.put(x,.03,z,[.25*Math.cos(i*2.1),i,.25*Math.sin(i*2.1)],()=>m.bar(i%2?F.WOOD:F.STEEL,.0042,[[0,0,0],[0,.22,0]],6).pillow(i%2?F.WOOD:F.STEEL,0,.235+.02*rnd(),0,.042,.07,.012,.8,10,6))
}
function toaster(m,x,z){
  m.pad(F.STEEL,x,.1,z,.29,.17,.17,.03,3).pad(F.PLASTIC,x,.012,z,.28,.022,.16,.008,1)
  for(const s of [-1,1])m.box(F.GAP,x,.1855,z+s*.034,.2,.001,.026,'y')
  m.board(F.PLASTIC,x+.15,.13,z,.022,.014,.03,.004).drum(F.PLASTIC,x+.143,.045,z,.014,.012,12)
  m.cord(F.RUBBER,.003,[[x-.13,.02,z-.05],[x-.17,.004,z-.08],[x-.12,.05,z-.115],[x-.1,.16,z-.125]],5,4)
}
function rack(m,x,z){
  const w=.3,a=z+.015,b=z+.13
  for(const q of [a,b])m.bar(METAL,.003,[[x-w/2,.03,q],[x+w/2,.03,q]],5).bar(METAL,.003,[[x-w/2,.085,q],[x+w/2,.085,q]],5)
  for(let i=0;i<9;i++){
    const u=x-w/2+.012+i*.034
    m.bar(METAL,.0022,[[u,.085,a],[u,.03,a],[u,.03,b],[u,.085,b]],4)
    if(i<6)m.put(u+.016,.035,(a+b)/2,[0,0,-.16],()=>m.put(0,.105,0,[0,0,TAU/4],()=>m.lathe(G.CHINA,0,0,0,[[0,.004],[.06,.005],[.075,.012],[.103,.019],[.104,.016],[.078,.006],[.06,0],[0,0]],22)))
  }
}
function board(m,x,z){
  m.put(x,.004,z+.028,[-.1,0,0],()=>m.add(F.WOOD,plate(rect(.26,.38,.03,4,0,.19),{z0:0,z1:.018,bevel:.004,back:true})))
  m.put(x+.09,.004,z+.052,[-.13,0,0],()=>m.add(F.SAND,plate(rect(.17,.25,.05,4,0,.125),{z0:0,z1:.014,bevel:.004,back:true})))
}
function fruit(m,x,z,rnd){
  vessel(m,G.CHINA,14,x,z,.075,[.05,.085,.115,.13],28)
  const kinds=[F.ORANGE,F.RED,F.GREEN,F.YELLOW]
  for(let i=0;i<9;i++){const a=i*2.4,q=i<6?.066:.02;m.pillow(kinds[i%4],x+Math.sin(a)*q,.065+(i<6?0:.042)+.006*rnd(),z+Math.cos(a)*q,.072,.068,.072,.95,14,9)}
}
export function kitchenTop(n){
  // The worktop with an opening for the bowl and a rounded front edge.
  const m=new Goods(),{w,sink}=spans(n),W=w+.01,D=.64,hole=rect(.47,.36,.07,4,sink,-.01)
  const slab=plate(rect(W,D,.004,1),{z0:0,z1:.035,bevel:.006,holes:[hole],back:true})
  m.put(0,-.0175,0,[-TAU/4,0,0],()=>m.add(F.OWN,slab))
  return m.parts
}
export function kitchenWall(n){
  const m=new Goods(),w=run(n),h=.7,d=.34,z=d/2-.019,W=w/n,open=n>3?1:-1
  for(const s of [-1,1])m.board(G.UPRIGHT,s*(w/2-.009),0,-.01,.018,h,d-.02,.002)
  m.board(G.PAINT,0,h/2-.009,-.01,w,.018,d-.02,.002).board(G.PAINT,0,h/2+.016,.008,w+.03,.034,d+.02,.01)
  m.board(G.PAINT,0,-h/2+.009,-.01,w,.018,d-.02,.002).board(G.PAINT,0,-h/2-.012,z-.002,w-.004,.03,.016,.003)
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*W
    if(i!==open){front(m,x,0,W,h-.006,z,{grip:i%2?-2:2});m.box(F.GAP,x,0,z-.004,W-.01,h-.02,.002,'zxXyY');continue}
    // One of them has a door of glass in front of the crockery.
    front(m,x,0,W,h-.006,z,{grip:-2,glass:true})
    m.box(F.CREAM,x,0,-d/2+.01,W-.02,h-.02,.004,'zxXyY')
    for(const s of [-1,1])m.board(G.UPRIGHT,x+s*(W/2-.006),0,0,.012,h-.03,d-.05,.001)
    for(const [k,y] of [-.33,-.1,.12].entries()){
      m.board(F.CREAM,x,y,0,W-.02,.014,d-.07,.002)
      m.put(x,y+.008,0,0,()=>{
        if(k===0)for(let j=0;j<3;j++)for(let q=0;q<6;q++)m.thing(5,.02,()=>m.lathe(G.CHINA,-.17+j*.17,q*.011,.02,[[0,.004],[.045,.003],[.075,.012],[.076,.009],[.05,0],[0,0]],18))
        else if(k===1)for(let j=0;j<6;j++)vessel(m,G.CHINA,j%2?5:21,-.2+j*.08,.05-(j%2)*.05,.088,[.028,.035,.036,.036],14)
        else for(let j=0;j<6;j++)m.lathe(F.CLEAR,-.2+j*.08,0,.03,[[0,.003],[.024,0],[.03,.1],[.028,.1],[.022,.006],[0,.006]],12)
      })
    }
  }
  return m.parts
}
export function fridge(){
  const m=new Goods(),w=.6,h=1.84,z=.32,split=-h/2+h*.36,door=.062
  m.board(F.TINT,0,.02,-door/2-.004,w,h-.04,.64-door-.008,.006)
  for(const [a,b] of [[-h/2+.045,split-.004],[split+.004,h/2-.004]]){
    const y=(a+b)/2,tall=b-a
    m.box(F.RUBBER,0,y,z-door-.004,w-.03,tall-.02,.012,'zZ')
    m.pad(F.TINT,0,y,z-door/2,w-.004,tall,door,.012,2)
    // A long handle on two posts.
    const top=a>-.4?a+.06:b-.06,end=a>-.4?a+.56:b-.42
    m.bar(METAL,.0095,[[-.245,top,z+.045],[-.245,end,z+.045]],10)
    for(const q of [top+(end-top)*.1,top+(end-top)*.9])m.bar(METAL,.0075,[[-.245,q,z-.004],[-.245,q,z+.045]],8)
  }
  m.box(F.GAP,0,-h/2+.03,z-.05,w-.05,.05,.004).board(F.PLASTIC,0,h/2-.004,z-.03,w-.02,.012,.07,.004)
  for(const s of [-1,1])m.drum(F.PLASTIC,s*.25,-h/2,z-.06,.017,.03,10).drum(F.PLASTIC,s*.25,-h/2,-z+.06,.017,.03,10)
  // Notes, a drawing and magnets.
  const note=(x,y,wide,tall,f,pin,turn=0)=>m.put(x,y,z+.0014,[0,0,turn],()=>m.thing(4,tall,()=>m.box(f,0,0,0,wide,tall,.0008,'z'),-tall/2).put(0,tall/2-.014,.0004,[TAU/4,0,0],()=>m.drum(pin,0,0,0,.011,.006,12)))
  note(.05,.42,.148,.21,G.LABEL,F.RED,.04)
  note(.2,.36,.09,.09,F.YELLOW,F.BLUE,-.07)
  note(.17,.51,.1,.14,G.SLEEVE,F.GREEN,.02)
  m.box(F.GLOSS_BLACK,.17,.74,z+.0008,.14,.03,.0016).box(F.SCREEN,.17,.74,z+.0018,.05,.014,.0006)
  // Boxes that found no other place.
  packet(m,8,-.12,.1,.2,.09,.3,.12);vessel(m,F.ROPE,2,.15,-.02,.16,[.1,.12,.125],20)
  return m.parts
}
export function hob(){
  const m=new Goods(),t=.012
  m.pad(F.GLOSS_BLACK,0,0,0,.58,t,.5,.004,1)
  const zones=[[-.145,-.115,.09],[.145,-.115,.075],[-.145,.1,.072],[.145,.1,.105]]
  for(const [x,z,r] of zones)for(const k of [1,.62])m.lathe(F.GREY,x,t/2+.0002,z,[[r*k,0],[r*k-.0022,.0003]],32)
  for(let i=0;i<6;i++)m.box(F.WHITE,-.1+i*.04,t/2+.0004,.222,.012,.0002,.0022,'y')
  // A pot with a lid at the back, a pan in front.
  m.lathe(F.STEEL,-.145,t/2,-.115,[[0,0],[.088,0],[.092,.006],[.092,.118],[.096,.121],[.094,.124],[.09,.124],[.05,.139],[.012,.144],[0,.144]],30)
  m.drum(F.PLASTIC,-.145,.15,-.115,.009,.014,10).ball(F.PLASTIC,-.145,.172,-.115,.014,10)
  for(const s of [-1,1])m.bar(F.STEEL,.0055,[[-.145+s*.09,.1,-.14],[-.145+s*.125,.103,-.135],[-.145+s*.125,.103,-.095],[-.145+s*.09,.1,-.09]],7)
  m.lathe(F.DARK_STEEL,.145,t/2,.1,[[0,0],[.092,0],[.1,.01],[.122,.044],[.126,.046],[.12,.044],[.096,.012],[.09,.006],[0,.006]],32)
  m.bar(F.PLASTIC,[.009,.011,.013,.012],[[.225,.045,.17],[.265,.062,.205],[.33,.075,.262],[.36,.078,.288]],8,{flat:.7})
  return m.parts
}
export function hood(){
  const m=new Goods()
  m.board(F.STEEL,0,.004,0,.6,.062,.46,.004).board(F.STEEL,0,-.004,.232,.6,.05,.016,.006)
  m.board(F.DARK_STEEL,0,-.0295,-.02,.52,.004,.34,.001)
  for(const s of [-1,1])for(let i=0;i<12;i++)m.box(F.ALUMINIUM,s*.13,-.0325,-.17+i*.0265,.24,.003,.016,'Y')
  for(const s of [-1,1])m.put(s*.18,-.0335,.175,[Math.PI,0,0],()=>m.drum(F.LAMP,0,0,0,.026,.003,14))
  for(let i=0;i<4;i++)m.put(-.05+i*.033,-.004,.24,[TAU/4,0,0],()=>m.drum(F.CHROME,0,0,0,.007,.004,10))
  return m.parts
}
