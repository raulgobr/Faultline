import {Goods,G,F,TAU,METAL,numbers,behind,book,binder,can,packet,gable,bag,bottle,folded,loaf,croissant,carton,vessel} from './furniture-goods.mjs'
import {foliage} from './furniture-plants.mjs'

// Shelves full of things. The boards are where room-shelves.js paints them from
// afar. The middle of the case is the origin in x and z, its front +z.
const EDGE=.024,SIDE=.022
const between=(rnd,a,b)=>a+(b-a)*rnd()

// Books stand, lean and lie, with a gap now and then.
function books(m,rnd,x0,x1,high,front,number){
  let x=x0
  while(x<x1-.02){
    const chance=rnd()
    if(chance<.035&&x1-x>.2){
      // A few lie on their side, the largest below.
      let y=0,wide=between(rnd,.2,.24)
      for(let i=0;i<4;i++){
        const t=between(rnd,.018,.036)
        m.put(x+.006+wide,y+t/2,front-.012-rnd()*.01,[0,0,TAU/4],()=>book(m,number.n++%32,0,0,t,wide,.15,0))
        y+=t
        wide*=.95
      }
      x+=.255
      continue
    }
    if(chance<.075){x+=between(rnd,.03,.09);continue}
    const w=between(rnd,.012,.046),h=Math.min(high-.02,between(rnd,.185,.285)),d=between(rnd,.13,.2)
    if(x+w>x1)break
    const lean=chance>.955&&x1-x>.12?-.2:0
    book(m,number.n++%32,x+w/2,front-between(rnd,0,.022),w,h,d,lean?[0,0,lean]:(rnd()-.5)*.03)
    x+=w+.0012+(lean?h*.21:0)
  }
}
function files(m,rnd,x0,x1,high,front,number){
  let x=x0
  while(x<x1-.05){
    const chance=rnd()
    if(chance<.06){x+=between(rnd,.05,.14);continue}
    if(chance<.14&&x1-x>.27){
      // A box for magazines or a stack of trays.
      for(let i=0;i<3;i++)m.thing(number.n++%32,.03,()=>m.put(0,i*.055,0,0,()=>m.board(G.CHINA,x+.125,.006,front-.15,.24,.006,.3,.002).box(G.PAGES,x+.125,.022,front-.15,.21,.024,.28,'y')))
      x+=.265
      continue
    }
    const w=chance<.3?.052:.077
    if(x+w>x1)break
    binder(m,number.n++%32,x+w/2,front-between(rnd,0,.014),w-.002,Math.min(.318,high-.02),.27)
    x+=w
  }
}
// Three facings of one product beside each other, two deep.
function grocery(m,rnd,x0,x1,high,front,number){
  let x=x0
  while(x<x1-.09){
    const kind=rnd(),n=number.n++%32,many=2+Math.floor(rnd()*3)
    if(kind<.28){
      const r=between(rnd,.032,.043),h=between(rnd,.075,.118),up=Math.max(1,Math.floor((high-.02)/h))
      for(let i=0;i<many&&x+r*2<x1;i++,x+=r*2+.004)for(let k=0;k<Math.min(3,up);k++)
        if(k<up-1||rnd()<.8){m.put(0,k*(h+.001),0,0,()=>can(m,n,x+r,front-r,r,h,12));if(!k)behind(m,G.CAN,n,x+r,front-r*3.1,r,h)}
    }else if(kind<.6){
      const w=between(rnd,.09,.19),h=Math.min(high-.02,between(rnd,.16,.3)),d=between(rnd,.045,.075)
      for(let i=0;i<Math.min(3,many)&&x+w<x1;i++,x+=w+.004)for(let k=0;k<3;k++)if(k||rnd()<.88)packet(m,n,x+w/2,front-k*(d+.003),w,h,d,(rnd()-.5)*.05)
    }else if(kind<.72){
      const w=between(rnd,.13,.18)
      for(let i=0;i<Math.min(3,many)&&x+w<x1;i++,x+=w+.006){bag(m,n,x+w/2,front,w,Math.min(high-.02,w*1.45));bag(m,n,x+w/2+.004,front-.06,w,Math.min(high-.02,w*1.42))}
    }else if(kind<.88){
      for(let i=0;i<many&&x+.074<x1;i++,x+=.077){bottle(m,'jar',n,x+.037,front-.037,1,10);if(high>.24)m.put(0,.106,0,0,()=>bottle(m,'jar',n,x+.037,front-.04,1,10))}
    }else for(let i=0;i<many&&x+.074<x1;i++,x+=.082){bottle(m,'spirit',n,x+.04,front-.042,1,10);behind(m,G.BOTTLE,n,x+.04,front-.13,.041,.25,.014)}
    x+=between(rnd,.004,.03)
  }
}
function chilled(m,rnd,x0,x1,high,front,number){
  let x=x0
  while(x<x1-.08){
    const kind=rnd(),n=number.n++%32,many=2+Math.floor(rnd()*3)
    for(let i=0;i<many&&x+.075<x1;i++)if(kind<.4){gable(m,n,x+.036,front,.07,Math.min(high-.02,.235));packet(m,n,x+.036,front-.08,.07,Math.min(high-.03,.19),.07);x+=.074}
      else if(kind<.72){for(let k=0;k<2;k++)k?behind(m,G.BOTTLE,n,x+.032,front-.103,.033,.22,.014):bottle(m,'beer',n,x+.032,front-.033,1.1,9);x+=.069}
      else{for(let k=0;k<3;k++)m.put(0,k*.072,0,0,()=>can(m,n,x+.04,front-.042,.038,.068,10));x+=.081}
    x+=.008
  }
}
function wine(m,rnd,x0,x1,high,front,number){
  const kinds=['wine','spirit','wine','beer']
  let x=x0
  while(x<x1-.08){
    const kind=kinds[Math.floor(rnd()*4)],n=number.n++%32,many=1+Math.floor(rnd()*4),step=kind==='beer'?.068:.087
    for(let i=0;i<many&&x+step<x1;i++,x+=step){
      const size=Math.min(1.08,(high-.025)/(kind==='wine'?.303:.263))
      bottle(m,kind,n,x+step/2,front-.042,size,10)
      if(rnd()<.7)behind(m,G.BOTTLE,n,x+step/2+.006,front-.13,.036*size,(kind==='wine'?.3:.25)*size,.015)
    }
    x+=between(rnd,.004,.03)
  }
}
function garments(m,rnd,x0,x1,high,front,number){
  const n=Math.max(1,Math.round((x1-x0)/.29)),step=(x1-x0)/n
  for(let i=0;i<n;i++){
    const x=x0+(i+.5)*step,tone=number.n++%32,layers=Math.floor(between(rnd,3,Math.min(9,high/.036)))
    if(rnd()<.08)continue
    for(let k=0,y=0;k<layers;k++){
      const t=between(rnd,.026,.038)
      m.put(0,y,0,0,()=>folded(m,k%4===3?(tone+5)%32:tone,x+(rnd()-.5)*.012,front-rnd()*.012,step*between(rnd,.82,.9),t,.29,(rnd()-.5)*.05))
      y+=t
    }
  }
}
function records(m,rnd,x0,x1,high,front,number){
  const n=Math.max(1,Math.floor((x1-x0)/.33)),step=(x1-x0)/n,h=Math.min(.315,high-.02)
  for(let i=0;i<n;i++){
    const x=x0+(i+.5)*step
    for(let k=0;k<7;k++)m.put(x+(rnd()-.5)*.012,0,front-.035-k*.016,[-.1-rnd()*.03,(rnd()-.5)*.03,0],()=>
      m.thing(number.n++%32,h,()=>m.box(G.SLEEVE,0,h/2,0,.312,h,.0042,k?'yz':'y')))
  }
}
function bread(m,rnd,x0,x1,high,front,number){
  let x=x0
  while(x<x1-.12){
    const kind=rnd(),n=number.n++%32
    if(kind<.34){loaf(m,n,x+.075,front-.01,.135,Math.min(high-.03,.115),.24,(rnd()-.5)*.2);x+=.15}
    else if(kind<.55&&x1-x>.26){
      // Rolls on a tray.
      m.board(F.DARK_STEEL,x+.125,.005,front-.13,.24,.008,.25,.002)
      for(let i=0;i<9;i++)m.put(0,.009,0,0,()=>loaf(m,(n+i)%32,x+.05+(i%3)*.076,front-.02-(i/3|0)*.078,.07,.047,.07,rnd()*3,7,4))
      x+=.26
    }else if(kind<.75&&x1-x>.26){
      for(let i=0;i<6;i++)croissant(m,(n+i)%32,x+.065+(i%3)*.085-.02,front-.01-(i/3|0)*.115,1.15,.2+rnd()*.3)
      x+=.27
    }else{loaf(m,n,x+.095,front-.02,.18,Math.min(high-.03,.12),.19,rnd()*3);x+=.195}
  }
}
function boxes(m,rnd,x0,x1,high,front,number){
  let x=x0
  while(x<x1-.22){
    const w=Math.min(x1-x,between(rnd,.28,.46)),h=between(rnd,.2,high-.05),d=.36
    if(rnd()<.88){
      carton(m,number.n++%32,x+w/2,front-rnd()*.03,w-.012,h,d,(rnd()-.5)*.06)
      if(high-h>.17&&rnd()<.6)m.put(0,h+.001,0,0,()=>carton(m,number.n++%32,x+w/2,front-.02,w*.8,Math.min(.15,high-h-.03),.3,(rnd()-.5)*.16))
    }
    x+=w
  }
}
const CHINA=[[.03,.05,.062,.05,.03,.034],[.045,.075,.08,.07,.052,.04,.044],[.035,.036,.036,.034,.02,.022],[.05,.085,.1],[.028,.02,.04,.055,.04,.018,.02]]
function decor(m,rnd,x0,x1,high,front,number){
  let x=x0+.02
  while(x<x1-.12){
    const kind=rnd(),n=number.n++%32,h=between(rnd,.45,.86)*(high-.03)
    if(kind<.4){const shape=CHINA[Math.floor(rnd()*CHINA.length)],flat=shape.length<4;vessel(m,rnd()<.25?F.TERRACOTTA:G.CHINA,n,x+.1,front-.12,flat?.08:h,shape);x+=.22}
    else if(kind<.55){
      vessel(m,G.CHINA,n,x+.09,front-.11,.11,[.05,.06,.066,.068])
      m.put(x+.09,.095,front-.11,0,()=>foliage(m,Math.floor(rnd()*99),Math.min(.17,high*.4)))
      x+=.24
    }else if(kind<.72){books(m,rnd,x,x+.17,high,front-.02,number);x+=.2}
    else if(kind<.86){
      // A picture in a frame leans on the back.
      m.put(x+.1,.002,front-.14,[-.16,0,0],()=>m.board(F.WOOD,0,.11,0,.17,.22,.014,.004).box(F.CREAM,0,.11,.0075,.14,.19,.001,'zxXyY').thing(n,.13,()=>m.box(G.SLEEVE,0,.11,.0085,.09,.13,.001,'zxXyY'),.045))
      x+=.22
    }else{
      // A basket with a cloth over its rim.
      m.lathe(F.ROPE,x+.12,0,front-.13,[[0,0],[.085,0],[.1,.05],[.108,.12],[.112,.125],[.108,.13],[.1,.12],[.09,.02],[0,.02]],20)
      m.thing(n,.03,()=>m.put(x+.12,.105,front-.13,.4,()=>m.pillow(G.CLOTH,0,.01,0,.19,.06,.19,.7,14,7)))
      x+=.26
    }
  }
}
const FILL={BOOKS:books,FILES:files,GROCERY:grocery,CHILLED:chilled,BOTTLES:wine,FOLDED:garments,RECORDS:records,BREAD:bread,BOXES:boxes,DECOR:decor}

export function shelf([stock,boards,w,h,d]){
  const m=new Goods(),rnd=numbers(stock.length*977+boards*131+Math.round(w*100)),c=(h-EDGE)/boards,front=d/2,number={n:3},cold=stock==='CHILLED'
  const side=cold?F.GREY:G.UPRIGHT,plank=cold?F.WHITE:G.PAINT
  for(const s of [-1,1])m.board(side,s*(w/2-SIDE/2),h/2,0,SIDE,h,d,.003)
  m.box(cold?F.WHITE:G.LINING,0,h/2,-d/2+.006,w-SIDE*2,h,.008,'zxXyY')
  m.board(side===F.GREY?F.GREY:G.PAINT,0,h-EDGE/2,0,w-SIDE*2,EDGE,d-.004,.003)
  for(let i=0;i<boards;i++){
    const y=i*c
    m.board(plank,0,y+EDGE/2,.002,w-SIDE*2,EDGE,d-.018,.004)
    // A strip for prices in front of the goods, or pegs that hold the board.
    if(stock==='GROCERY'||cold){
      m.box(F.WHITE,0,y+.013,front-.0055,w-SIDE*2,.026,.003,'zxX')
      for(let x=-w/2+.09;x<w/2-.08;x+=.115+.05*rnd())m.thing(number.n%32,.02,()=>m.box(G.LABEL,x,y+.013,front-.0036,.05,.02,.001,'zxXyY'),y+.003)
    }
    m.put(0,y+EDGE,0,0,()=>FILL[stock](m,rnd,-w/2+SIDE+.006,w/2-SIDE-.006,c-EDGE,front-.03,number))
  }
  if(cold){
    // Lit from both sides behind two doors of glass with long handles.
    for(const s of [-1,1])m.box(G.LIGHT,s*(w/2-SIDE-.004),h/2,front-.034,.006,h-.12,.016)
    for(const s of [-1,1]){
      const x=s*w/4,wide=w/2-.006
      for(const t of [-1,1])m.board(F.ALUMINIUM,x+t*(wide/2-.013),h/2+.03,front+.008,.026,h-.1,.024,.004).board(F.ALUMINIUM,x,h/2+.03+t*(h/2-.063),front+.008,wide-.05,.026,.024,.004)
      m.card(G.GLASS,[x-wide/2+.02,.1,front+.01],[x+wide/2-.02,.1,front+.01],[x+wide/2-.02,h-.05,front+.01],[x-wide/2+.02,h-.05,front+.01])
      m.bar(METAL,.008,[[s*.035,h*.36,front+.02],[s*.035,h*.36,front+.05],[s*.035,h*.62,front+.05],[s*.035,h*.62,front+.02]],8)
    }
    m.board(F.DARK_STEEL,0,.045,front-.004,w,.085,.02,.003)
  }
  return m.parts
}
